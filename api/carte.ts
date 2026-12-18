import { validateCarte } from '../shared/carte.js'
import { fail, guard, json, readDoc, writeDoc } from '../server/lib.js'

/** Carte à jour pour l'admin ; null tant que rien n'a été enregistré en ligne. */
export async function GET(request: Request) {
  const denied = await guard(request)
  if (denied) return denied
  return json((await readDoc()).carte ?? null)
}

/** Enregistrement par le propriétaire. */
export async function PUT(request: Request) {
  const denied = await guard(request)
  if (denied) return denied
  const text = await request.text()
  if (text.length > 1_000_000) return fail('Carte trop volumineuse.')
  let carte: unknown
  try {
    carte = JSON.parse(text)
    validateCarte(carte)
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Carte invalide.')
  }
  const doc = await readDoc()
  await writeDoc({ ...doc, carte })
  return json({ ok: true })
}
