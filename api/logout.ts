import { clearCookie, json } from '../server/lib.js'

export async function POST() {
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() })
}
