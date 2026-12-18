import { json, readDoc, storageConfigured, type SiteDoc } from '../server/lib.js'

/**
 * Carte et photos pour le site public. Gardée 5 minutes par le CDN de Vercel : les modifications
 * du propriétaire apparaissent en quelques minutes, et le quota gratuit de lectures n'est jamais atteint.
 */
export async function GET() {
  const empty: SiteDoc = { photos: {} }
  const doc = storageConfigured() ? await readDoc().catch(() => empty) : empty
  return json({ carte: doc.carte ?? null, photos: doc.photos }, 200, {
    'Cache-Control': 'no-cache',
    'Vercel-CDN-Cache-Control': 'max-age=300, stale-while-revalidate=86400',
  })
}
