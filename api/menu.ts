import { MENU_CACHE_TAG, json, readDoc, storageConfigured, type SiteDoc } from '../server/lib.js'

/**
 * Carte et photos pour le site public. Gardée par le CDN de Vercel (le quota gratuit de lectures
 * n'est jamais atteint) ; chaque enregistrement dans l'interface de gestion vide ce cache, via l'étiquette.
 */
export async function GET() {
  const empty: SiteDoc = { photos: {} }
  const doc = storageConfigured() ? await readDoc().catch(() => empty) : empty
  return json({ carte: doc.carte ?? null, photos: doc.photos }, 200, {
    'Cache-Control': 'no-cache',
    'Vercel-CDN-Cache-Control': 'max-age=300, stale-while-revalidate=86400',
    'Vercel-Cache-Tag': MENU_CACHE_TAG,
  })
}
