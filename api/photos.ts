import { guard, json, readDoc } from '../server/lib.js'

/** id du plat → adresse de sa photo, à jour, pour l'admin. */
export async function GET(request: Request) {
  const denied = await guard(request)
  if (denied) return denied
  return json((await readDoc()).photos)
}
