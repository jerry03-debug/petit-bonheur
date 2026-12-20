import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AREAS, formatPrice, getArea, useMenuVersion } from '../data/menu'
import { OTHER_AREA } from '../cart/cart'

/** Recherche sans accents ni majuscules : « sacre coeur » trouve « Sacré-Cœur ». */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

interface Props {
  value: string
  onChange: (area: string) => void
  invalid?: boolean
  labelledBy?: string
}

/** Liste des quartiers desservis, avec recherche et frais de livraison de chaque zone. */
export const AreaPicker = forwardRef<HTMLInputElement, Props>(function AreaPicker({ value, onChange, invalid, labelledBy }, ref) {
  useMenuVersion()
  const id = useId()
  const listId = `${id}-list`
  const selected = value === OTHER_AREA ? 'Autre quartier' : (getArea(value)?.name ?? '')
  const [query, setQuery] = useState<string | null>(null) // null : affiche le choix en cours
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const options = useMemo(() => {
    const q = norm(query ?? '')
    const hits = q ? AREAS.filter((a) => norm(`${a.name} ${a.zone}`).includes(q)) : AREAS
    // Les quartiers qui commencent par la recherche d'abord.
    const sorted = q ? [...hits].sort((a, b) => Number(!norm(a.name).startsWith(q)) - Number(!norm(b.name).startsWith(q))) : hits
    return [...sorted.map((a) => ({ value: a.name, label: a.name, zone: a.zone, fee: a.fee as number | null })), { value: OTHER_AREA, label: 'Mon quartier n’est pas dans la liste', zone: '', fee: null }]
  }, [query])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const pick = (v: string) => {
    onChange(v)
    setQuery(null)
    setOpen(false)
  }

  return (
    <div className={`picker${open ? ' is-open' : ''}`}>
      <input
        ref={ref}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-invalid={invalid}
        aria-labelledby={labelledBy}
        value={query ?? selected}
        placeholder="Choisir votre quartier (Mermoz, Ouakam…)"
        autoComplete="off"
        onFocus={(e) => {
          setOpen(true)
          e.target.select()
        }}
        onBlur={() => {
          setOpen(false)
          setQuery(null)
        }}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setActive((i) => Math.min(options.length - 1, i + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(0, i - 1))
          } else if (e.key === 'Enter' && open) {
            e.preventDefault()
            pick(options[active].value)
          } else if (e.key === 'Escape' && open) {
            // Ferme la liste sans fermer le tiroir.
            e.stopPropagation()
            e.nativeEvent.stopImmediatePropagation()
            setOpen(false)
            setQuery(null)
          }
        }}
      />
      {open && (
        <ul className="picker__list" id={listId} role="listbox" ref={listRef} aria-label="Quartiers desservis">
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-${i}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              className={`picker__opt${o.value === OTHER_AREA ? ' picker__opt--other' : ''}${o.value === value ? ' is-current' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(o.value)}
            >
              <span>
                {o.label}
                {o.zone && <small>{o.zone}</small>}
              </span>
              <b>{o.fee === null ? 'à confirmer' : formatPrice(o.fee)}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})
