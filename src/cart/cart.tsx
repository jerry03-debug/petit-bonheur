import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import { formatLabel, formatPrice, getItem, hasFormats, priceOf, useMenuVersion, type MenuItem } from '../data/menu'
import { RESTAURANT } from '../config'

export interface CartLine {
  key: string
  itemId: string
  formatId?: string
  qty: number
}

export type OrderMode = 'livraison' | 'emporter'

export interface OrderDetails {
  mode: OrderMode
  address: string
  name: string
  note: string
}

interface State {
  lines: CartLine[]
  details: OrderDetails
}

type Action =
  | { type: 'add'; itemId: string; formatId?: string; qty?: number }
  | { type: 'setQty'; key: string; qty: number }
  | { type: 'setFormat'; key: string; formatId: string }
  | { type: 'remove'; key: string }
  | { type: 'clear' }
  | { type: 'details'; patch: Partial<OrderDetails> }

const STORAGE_KEY = 'lpb-commande-v1'
const lineKey = (itemId: string, formatId?: string) => (formatId ? `${itemId}::${formatId}` : itemId)

const initial: State = { lines: [], details: { mode: 'livraison', address: '', name: '', note: '' } }

/** Ne garde que les lignes dont le plat et le format existent encore dans la carte. */
function sanitize(raw: unknown): State {
  if (!raw || typeof raw !== 'object') return initial
  const r = raw as Partial<State>
  const lines = (Array.isArray(r.lines) ? r.lines : []).filter((l): l is CartLine => {
    const item = l && getItem(l.itemId)
    if (!item || !(l.qty > 0)) return false
    if (hasFormats(item)) return item.formats.some((fm) => fm.id === l.formatId)
    return !l.formatId
  })
  return { lines, details: { ...initial.details, ...(r.details ?? {}) } }
}

function merge(lines: CartLine[], line: CartLine): CartLine[] {
  const existing = lines.find((l) => l.key === line.key)
  if (existing) return lines.map((l) => (l.key === line.key ? { ...l, qty: Math.min(99, l.qty + line.qty) } : l))
  return [...lines, line]
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'add': {
      const item = getItem(action.itemId)
      if (!item) return state
      const formatId = hasFormats(item) ? (action.formatId ?? item.formats[0].id) : undefined
      const line = { key: lineKey(item.id, formatId), itemId: item.id, formatId, qty: action.qty ?? 1 }
      return { ...state, lines: merge(state.lines, line) }
    }
    case 'setQty':
      if (action.qty <= 0) return { ...state, lines: state.lines.filter((l) => l.key !== action.key) }
      return { ...state, lines: state.lines.map((l) => (l.key === action.key ? { ...l, qty: Math.min(99, action.qty) } : l)) }
    case 'setFormat': {
      const line = state.lines.find((l) => l.key === action.key)
      if (!line) return state
      const moved = { ...line, formatId: action.formatId, key: lineKey(line.itemId, action.formatId) }
      const others = state.lines.filter((l) => l.key !== action.key)
      // Si ce format est déjà dans le panier, on fusionne les quantités.
      const index = state.lines.indexOf(line)
      const target = others.find((l) => l.key === moved.key)
      if (target) return { ...state, lines: others.map((l) => (l === target ? { ...l, qty: Math.min(99, l.qty + line.qty) } : l)) }
      const next = [...others]
      next.splice(index, 0, moved)
      return { ...state, lines: next }
    }
    case 'remove':
      return { ...state, lines: state.lines.filter((l) => l.key !== action.key) }
    case 'clear':
      return { ...state, lines: [] }
    case 'details':
      return { ...state, details: { ...state.details, ...action.patch } }
  }
}

/* ---------- Valeurs dérivées ---------- */

export interface ResolvedLine extends CartLine {
  item: MenuItem
  unitPrice: number
  subtotal: number
  formatName?: string
}

export function resolve(lines: CartLine[]): ResolvedLine[] {
  return lines.flatMap((l) => {
    const item = getItem(l.itemId)
    if (!item) return []
    const unitPrice = priceOf(item, l.formatId)
    return [{ ...l, item, unitPrice, subtotal: unitPrice * l.qty, formatName: formatLabel(item, l.formatId) }]
  })
}

/** Message WhatsApp, au format convenu avec le restaurant. */
export function buildWhatsAppMessage(lines: ResolvedLine[], details: OrderDetails): string {
  const total = lines.reduce((sum, l) => sum + l.subtotal, 0)
  const rows = lines.map(
    (l) => `• ${l.qty} × ${l.item.name}${l.formatName ? ` · ${l.formatName}` : ''} (${formatPrice(l.subtotal)})`,
  )
  const out = [`Bonjour ${RESTAURANT.name}, je souhaite commander :`, '', ...rows, '', `Total estimé : ${formatPrice(total)}`]
  out.push(details.mode === 'livraison' ? `Livraison : ${details.address.trim()}` : 'À emporter')
  if (details.name.trim()) out.push(`Nom : ${details.name.trim()}`)
  if (details.note.trim()) out.push(`Note : ${details.note.trim()}`)
  return out.join('\n')
}

/* ---------- Contexte ---------- */

interface CartApi {
  lines: ResolvedLine[]
  details: OrderDetails
  count: number
  total: number
  isOpen: boolean
  open: () => void
  close: () => void
  /** `quiet` : n'affiche pas de nouvelle suggestion (ajout depuis une suggestion). */
  add: (itemId: string, formatId?: string, opts?: { quiet?: boolean }) => void
  setQty: (key: string, qty: number) => void
  setFormat: (key: string, formatId: string) => void
  remove: (key: string) => void
  clear: () => void
  setDetails: (patch: Partial<OrderDetails>) => void
  /** Dernier plat ajouté : sert aux suggestions d'accompagnement et au retour visuel. */
  lastAdded: { itemId: string; formatId?: string; at: number } | null
  dismissLastAdded: () => void
}

const CartContext = createContext<CartApi | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial, () => {
    try {
      return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
    } catch {
      return initial
    }
  })
  const [isOpen, setOpen] = useState(false)
  const [lastAdded, setLastAdded] = useState<CartApi['lastAdded']>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* stockage indisponible (navigation privée) : le panier reste en mémoire */
    }
  }, [state])

  const add = useCallback((itemId: string, formatId?: string, opts?: { quiet?: boolean }) => {
    dispatch({ type: 'add', itemId, formatId })
    if (!opts?.quiet) setLastAdded({ itemId, formatId, at: Date.now() })
  }, [])

  // Fonctions stables : le tiroir s'en sert comme dépendances (focus, touche Échap).
  const actions = useMemo(
    () => ({
      open: () => setOpen(true),
      close: () => setOpen(false),
      setQty: (key: string, qty: number) => dispatch({ type: 'setQty', key, qty }),
      setFormat: (key: string, formatId: string) => dispatch({ type: 'setFormat', key, formatId }),
      remove: (key: string) => dispatch({ type: 'remove', key }),
      clear: () => dispatch({ type: 'clear' }),
      setDetails: (patch: Partial<OrderDetails>) => dispatch({ type: 'details', patch }),
      dismissLastAdded: () => setLastAdded(null),
    }),
    [],
  )

  const menuVersion = useMenuVersion()
  const api = useMemo<CartApi>(() => {
    const lines = resolve(state.lines)
    return {
      ...actions,
      lines,
      details: state.details,
      count: lines.reduce((n, l) => n + l.qty, 0),
      total: lines.reduce((n, l) => n + l.subtotal, 0),
      isOpen,
      add,
      lastAdded,
    }
    // menuVersion : recalcule prix et noms quand la carte en ligne arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, isOpen, add, lastAdded, menuVersion, actions])

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart doit être utilisé dans <CartProvider>')
  return ctx
}
