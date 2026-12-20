/**
 * Règles communes à la carte, partagées par le serveur local (npm run admin)
 * et par le serveur en ligne (Vercel, dossier api/).
 */

/** Référence d'un plat : minuscules, chiffres, tirets (sert au panier et aux photos). */
export const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Formats de photo acceptés et taille maximale après préparation dans le navigateur. */
export const PHOTO_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/avif': 'avif' }
export const MAX_PHOTO_BYTES = 1_900_000

/** Vérifie la carte avant de l'enregistrer. Lève une erreur lisible par le propriétaire. */
export function validateCarte(carte: unknown): void {
  const c = carte as { categories?: unknown; accompagnements?: unknown }
  if (!c || !Array.isArray(c.categories) || !Array.isArray(c.accompagnements)) throw new Error('Carte mal formée.')
  const ids = new Set<string>()
  const check = (d: Dish) => {
    if (typeof d.id !== 'string' || !ID.test(d.id)) throw new Error(`Identifiant invalide : ${String(d.id)}`)
    if (ids.has(d.id)) throw new Error(`Identifiant en double : ${d.id}`)
    ids.add(d.id)
    if (typeof d.nom !== 'string' || !d.nom.trim()) throw new Error(`Un plat n’a pas de nom (${d.id}).`)
    const prix = Array.isArray(d.prix) ? d.prix : [d.prix]
    if (!prix.length || !prix.every((p) => Number.isInteger(p) && (p as number) > 0)) throw new Error(`Prix invalide pour « ${d.nom} ».`)
    if (d.formats !== undefined && (!Array.isArray(d.formats) || d.formats.length !== prix.length)) {
      throw new Error(`Les noms de portions de « ${d.nom} » ne correspondent pas aux prix.`)
    }
  }
  for (const cat of c.categories as { id: unknown; titre: unknown; plats: unknown }[]) {
    if (typeof cat.id !== 'string' || typeof cat.titre !== 'string' || !Array.isArray(cat.plats)) throw new Error('Catégorie mal formée.')
    ;(cat.plats as Dish[]).forEach(check)
  }
  ;(c.accompagnements as Dish[]).forEach(check)
  validateLivraison((carte as { livraison?: unknown }).livraison)
}

/** Zones de livraison (facultatives) : un nom, des frais en FCFA (0 = gratuit), au moins un quartier. */
function validateLivraison(livraison: unknown): void {
  if (livraison === undefined) return
  const zones = (livraison as { zones?: unknown })?.zones
  if (!Array.isArray(zones)) throw new Error('Zones de livraison mal formées.')
  const seen = new Map<string, string>()
  for (const z of zones as { nom?: unknown; prix?: unknown; quartiers?: unknown }[]) {
    if (typeof z?.nom !== 'string' || !z.nom.trim()) throw new Error('Une zone de livraison n’a pas de nom.')
    if (!Number.isInteger(z.prix) || (z.prix as number) < 0) throw new Error(`Frais de livraison invalides pour « ${z.nom} ».`)
    if (!Array.isArray(z.quartiers) || !z.quartiers.length || !z.quartiers.every((q) => typeof q === 'string' && q.trim())) {
      throw new Error(`Ajoutez au moins un quartier à « ${z.nom} ».`)
    }
    for (const q of z.quartiers as string[]) {
      const key = q.trim().toLowerCase()
      if (seen.has(key)) throw new Error(`« ${q} » figure dans deux zones (${seen.get(key)} et ${z.nom}).`)
      seen.set(key, z.nom)
    }
  }
}

interface Dish {
  id: unknown
  nom: unknown
  prix: unknown
  formats?: unknown
}

/** Écriture lisible de carte.json : un plat par ligne. */
export function formatCarte(value: unknown, indent = 0): string {
  const pad = '  '.repeat(indent)
  const inner = '  '.repeat(indent + 1)
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v !== 'object' || v === null)) {
      const flat = scalars(value)
      return flat.length < 100 ? flat : `[\n${value.map((v) => inner + JSON.stringify(v)).join(',\n')}\n${pad}]`
    }
    if (value.every(isDish)) return `[\n${value.map((v) => inner + inline(v)).join(',\n')}\n${pad}]`
    return `[\n${value.map((v) => inner + formatCarte(v, indent + 1)).join(',\n')}\n${pad}]`
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined)
    return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${formatCarte(v, indent + 1)}`).join(',\n')}\n${pad}}`
  }
  return JSON.stringify(value)
}

const isDish = (v: unknown) => !!v && typeof v === 'object' && 'nom' in v && 'prix' in v

function inline(v: object) {
  return `{ ${Object.entries(v)
    .filter(([, x]) => x !== undefined)
    .map(([k, x]) => `${JSON.stringify(k)}: ${Array.isArray(x) ? scalars(x) : JSON.stringify(x)}`)
    .join(', ')} }`
}

const scalars = (arr: unknown[]) => `[${arr.map((x) => JSON.stringify(x)).join(', ')}]`
