import { isAdmin, json, passwordConfigured } from '../server/lib.js'

export async function GET(request: Request) {
  if (!passwordConfigured()) return json({ ok: false, erreur: 'Mot de passe administrateur non configuré sur le serveur.' }, 503)
  return (await isAdmin(request)) ? json({ ok: true }) : json({ ok: false }, 401)
}
