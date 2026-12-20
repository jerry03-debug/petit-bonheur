/**
 * Lecture de la carte. Les plats et les prix se modifient dans `carte.json`, pas ici.
 * Ce fichier transforme la carte en données typées pour le site, le panier et le message WhatsApp.
 */
import { useSyncExternalStore } from 'react'
import carte from './carte.json'

/** Identifiant de catégorie, tel que dans carte.json (braises, fritures, sauces, jus…). Les accompagnements ont « accompagnements ». */
export type CategoryId = string

export type Cooking = 'braisé' | 'frit'

export interface Format {
  id: string
  /** Nom de la portion, seulement s'il figure sur la carte ou a été saisi. Sinon seul le prix s'affiche. */
  label?: string
  price: number
}

interface BaseItem {
  /** Identifiant unique, distinct pour un même produit braisé ou frit (ex. carpe-braise / carpe-frit). */
  id: string
  /** Nom affiché partout (site, panier, message WhatsApp). Inclut le mode de cuisson. */
  name: string
  category: CategoryId
  cooking?: Cooking
  details?: string
  image?: ImageRef
}

export interface SinglePriceItem extends BaseItem {
  price: number
  formats?: never
}

export interface MultiFormatItem extends BaseItem {
  price?: never
  formats: Format[]
}

export type MenuItem = SinglePriceItem | MultiFormatItem

export interface ImageRef {
  src: string
  /** « photo » : photo ajoutée pour ce plat. « illustration » : image provisoire, partagée entre plusieurs plats. */
  kind: 'photo' | 'illustration'
}

export interface Category {
  id: CategoryId
  title: string
  subtitle?: string
  /** Accompagnements listés sur la carte de cette catégorie, proposés en un clic après l'ajout d'un plat. */
  suggestedSides?: string[]
}

/* ---------- Format du fichier carte.json (partagé avec l'interface de gestion) ---------- */

export interface RawDish {
  id: string
  nom: string
  details?: string
  prix: number | number[]
  formats?: string[]
  illustration?: string
  masque?: boolean
}

export interface RawCategory {
  id: string
  titre: string
  sousTitre?: string
  cuisson?: string
  accompagnements?: string[]
  plats: RawDish[]
}

export interface RawZone {
  nom: string
  /** Frais de livraison en FCFA. */
  prix: number
  quartiers: string[]
}

export interface RawCarte {
  _aide?: string[]
  categories: RawCategory[]
  accompagnements: RawDish[]
  livraison?: { zones: RawZone[] }
}

export const SIDES_CATEGORY = 'accompagnements'

/* ---------- Photos déposées dans src/assets/plats/<id>.<ext> ---------- */

const photoFiles = import.meta.glob('../assets/plats/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const PHOTOS = new Map(
  Object.entries(photoFiles).map(([path, url]) => [path.split('/').pop()!.replace(/\.[^.]+$/, '').toLowerCase(), url]),
)

/** Photo livrée avec le site pour ce plat (déposée dans src/assets/plats), s'il y en a une. */
export const bundledPhoto = (id: string) => PHOTOS.get(id)

/** Photos enregistrées en ligne (id → adresse), prioritaires sur celles livrées avec le site. */
let REMOTE_PHOTOS: Record<string, string> = {}

function imageOf(dish: RawDish): ImageRef | undefined {
  const photo = REMOTE_PHOTOS[dish.id] ?? PHOTOS.get(dish.id)
  if (photo) return { src: photo, kind: 'photo' }
  if (dish.illustration) return { src: dish.illustration, kind: 'illustration' }
  return undefined
}

/* ---------- Conversion ---------- */

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function toItem(dish: RawDish, category: CategoryId, cooking?: string): MenuItem {
  const base: BaseItem = {
    id: dish.id,
    name: dish.nom,
    category,
    ...(cooking ? { cooking: cooking as Cooking } : {}),
    ...(dish.details?.trim() ? { details: dish.details.trim() } : {}),
    image: imageOf(dish),
  }
  const prices = Array.isArray(dish.prix) ? dish.prix : [dish.prix]
  if (prices.length === 1) return { ...base, price: prices[0] }

  const seen = new Set<string>()
  return {
    ...base,
    formats: prices.map((price, i) => {
      const label = dish.formats?.[i]?.trim() || undefined
      let id = label ? slug(label) : String(price)
      if (seen.has(id)) id = `${id}-${i + 1}`
      seen.add(id)
      return { id, price, ...(label ? { label } : {}) }
    }),
  }
}

const visible = (d: RawDish) => !d.masque

/*
 * Données de la carte. Ce sont des liaisons « vivantes » : après le chargement de la carte en ligne
 * (loadLatestMenu), elles sont remplacées et les composants qui appellent useMenuVersion se redessinent.
 */
const BUNDLED = carte as RawCarte
let RAW = BUNDLED
/** Accompagnements (catalogue commun, chaque catégorie choisit les siens). */
export let SIDES: MenuItem[] = []
export let CATEGORIES: Category[] = []
export let MENU: MenuItem[] = []
let byId = new Map<string, MenuItem>()

export interface DeliveryArea {
  /** Quartier tel qu'écrit dans la grille des zones. */
  name: string
  zone: string
  fee: number
}
/** Quartiers desservis, avec leur zone et leurs frais, dans l'ordre de la grille. */
export let AREAS: DeliveryArea[] = []

/** Grille de livraison livrée avec le site, si la carte enregistrée en ligne n'en a pas encore. */
export const zonesOf = (c: RawCarte) => c.livraison?.zones ?? BUNDLED.livraison?.zones ?? []

function build() {
  AREAS = zonesOf(RAW).flatMap((z) => z.quartiers.map((q) => ({ name: q.trim(), zone: z.nom.trim(), fee: z.prix })))
  SIDES = RAW.accompagnements.filter(visible).map((d) => toItem(d, SIDES_CATEGORY))
  const sideIds = new Set(SIDES.map((s) => s.id))
  CATEGORIES = RAW.categories.map((c) => ({
    id: c.id,
    title: c.titre,
    ...(c.sousTitre?.trim() ? { subtitle: c.sousTitre.trim() } : {}),
    suggestedSides: (c.accompagnements ?? []).filter((id) => sideIds.has(id)),
  }))
  MENU = [...RAW.categories.flatMap((c) => c.plats.filter(visible).map((d) => toItem(d, c.id, c.cuisson))), ...SIDES]
  byId = new Map(MENU.map((item) => [item.id, item]))
}

/* ---------- Carte en ligne ---------- */

const CACHE_KEY = 'lpb-carte-v1'
let version = 0
const listeners = new Set<() => void>()

const isCarte = (c: unknown): c is RawCarte =>
  !!c && Array.isArray((c as RawCarte).categories) && Array.isArray((c as RawCarte).accompagnements)

function apply(next: RawCarte, photos: Record<string, string>) {
  RAW = next
  REMOTE_PHOTOS = photos
  build()
  version++
  listeners.forEach((l) => l())
}

/** Redessine le composant quand la carte en ligne arrive. */
export function useMenuVersion() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => version,
  )
}

/**
 * Charge la carte et les photos enregistrées par le propriétaire (API /api/menu).
 * Sans serveur (aperçu statique) ou en cas d'erreur, la carte livrée avec le site reste affichée.
 */
export async function loadLatestMenu() {
  try {
    const res = await fetch('/api/menu')
    if (!res.ok) return
    const data = (await res.json()) as { carte?: unknown; photos?: unknown }
    const c = isCarte(data.carte) ? data.carte : BUNDLED
    const photos = data.photos && typeof data.photos === 'object' ? (data.photos as Record<string, string>) : {}
    const fresh = JSON.stringify({ c, photos })
    if (fresh === lastApplied) return
    lastApplied = fresh
    apply(c, photos)
    try {
      localStorage.setItem(CACHE_KEY, fresh)
    } catch {
      /* stockage indisponible */
    }
  } catch {
    /* hors ligne ou pas d'API : on garde la carte livrée */
  }
}

let lastApplied = ''

// Dernière carte connue : affichée tout de suite aux visites suivantes, avant même la réponse du serveur.
try {
  const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
  if (cached && isCarte(cached.c)) {
    lastApplied = JSON.stringify(cached)
    RAW = cached.c
    REMOTE_PHOTOS = cached.photos ?? {}
  }
} catch {
  /* cache illisible : ignoré */
}
build()

/* ---------- Contrôles (en développement) ---------- */

if (import.meta.env.DEV) {
  const ids = new Set<string>()
  for (const item of MENU) {
    if (ids.has(item.id)) console.error(`carte.json : identifiant en double « ${item.id} »`)
    ids.add(item.id)
  }
  const all = new Set([...RAW.categories.flatMap((c) => c.plats), ...RAW.accompagnements].map((d) => d.id))
  const orphans = [...PHOTOS.keys()].filter((id) => !all.has(id))
  if (orphans.length) console.warn(`Photos sans plat correspondant dans src/assets/plats : ${orphans.join(', ')}`)
}

/* ---------- Accès ---------- */

export const getItem = (id: string) => byId.get(id)

/** Quartier de livraison par son nom (casse ignorée). */
export const getArea = (name: string) => {
  const key = name.trim().toLowerCase()
  return key ? AREAS.find((a) => a.name.toLowerCase() === key) : undefined
}

export const itemsOf = (category: CategoryId) => MENU.filter((item) => item.category === category)

export const hasFormats = (item: MenuItem): item is MultiFormatItem => Array.isArray(item.formats)

/** Prix d'un plat pour un format donné (ou prix unique). */
export function priceOf(item: MenuItem, formatId?: string): number {
  if (!hasFormats(item)) return item.price
  return (item.formats.find((fm) => fm.id === formatId) ?? item.formats[0]).price
}

/** Ce qui désigne la portion dans le panier et le message : son nom s'il existe, sinon son prix. */
export function formatLabel(item: MenuItem, formatId?: string): string | undefined {
  if (!hasFormats(item)) return undefined
  const fm = item.formats.find((f) => f.id === formatId)
  return fm ? (fm.label ?? formatPrice(fm.price)) : undefined
}

/** Prix le plus bas : pour « dès 5 000 F ». */
export const minPrice = (item: MenuItem) => (hasFormats(item) ? Math.min(...item.formats.map((fm) => fm.price)) : item.price)

const NBSP = ' '

/** 8000 → « 8 000 F » avec espaces insécables. */
export function formatPrice(amount: number): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
  return `${digits}${NBSP}F`
}
