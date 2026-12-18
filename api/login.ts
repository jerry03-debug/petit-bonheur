import { checkPassword, fail, json, passwordConfigured, sessionCookie } from '../server/lib.js'

export async function POST(request: Request) {
  if (!passwordConfigured()) return fail('Mot de passe administrateur non configuré sur le serveur.', 503)
  const { password } = (await request.json().catch(() => ({}))) as { password?: unknown }
  if (typeof password !== 'string' || !(await checkPassword(password))) {
    await new Promise((r) => setTimeout(r, 800)) // ralentit les essais en série
    return fail('Mot de passe incorrect.', 401)
  }
  return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie() })
}
