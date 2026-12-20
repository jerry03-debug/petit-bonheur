/**
 * Outils du serveur en ligne (fonctions Vercel + stockage Vercel Blob).
 * Un seul fichier `site/menu.json` contient la carte et l'adresse de chaque photo ;
 * chaque photo est un fichier à part, à une adresse unique (mise en cache longue par le CDN).
 * Les imports se terminent par .js : c'est le nom du fichier une fois compilé par Vercel.
 */
import { del, get, put } from '@vercel/blob'
import { dangerouslyDeleteByTag } from '@vercel/functions'

/* ---------- Réponses ---------- */

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  })

export const fail = (message: string, status = 400) => json({ erreur: message }, status)

/* ---------- Données ---------- */

export interface SiteDoc {
  /** Carte enregistrée par le propriétaire ; absente tant que rien n'a été enregistré (le site garde sa carte livrée). */
  carte?: unknown
  /** id du plat → adresse de sa photo */
  photos: Record<string, string>
}

const DOC = 'site/menu.json'

export function storageConfigured() {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
}

/** Lecture toujours à jour (sans le cache du CDN). */
export async function readDoc(): Promise<SiteDoc> {
  const res = await get(DOC, { access: 'public', useCache: false })
  if (!res || res.statusCode !== 200) return { photos: {} }
  const doc = JSON.parse(await new Response(res.stream).text()) as Partial<SiteDoc>
  return { ...(doc.carte ? { carte: doc.carte } : {}), photos: doc.photos ?? {} }
}

/** Étiquette de la réponse publique /api/menu dans le cache du CDN de Vercel. */
export const MENU_CACHE_TAG = 'menu'

export async function writeDoc(doc: SiteDoc) {
  await put(DOC, JSON.stringify(doc), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  })
  // La carte en cache est retirée tout de suite : la visite suivante lit la nouvelle version.
  try {
    await dangerouslyDeleteByTag(MENU_CACHE_TAG)
  } catch {
    /* au pire, le cache expire seul après 5 minutes */
  }
}

export async function savePhoto(id: string, type: string, ext: string, data: ArrayBuffer) {
  const blob = await put(`photos/${id}-${Date.now()}.${ext}`, data, { access: 'public', addRandomSuffix: true, contentType: type })
  const doc = await readDoc()
  const old = doc.photos[id]
  doc.photos[id] = blob.url
  await writeDoc(doc)
  if (old) await del(old).catch(() => {})
}

export async function deletePhoto(id: string) {
  const doc = await readDoc()
  const old = doc.photos[id]
  if (!old) return
  delete doc.photos[id]
  await writeDoc(doc)
  await del(old).catch(() => {})
}

/* ---------- Session du propriétaire ---------- */

const COOKIE = 'lpb_admin'
const SESSION_DAYS = 30
const enc = new TextEncoder()
const password = () => process.env.ADMIN_PASSWORD ?? ''

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(message)))
}

/** Comparaison en temps constant (évite de deviner un secret caractère par caractère). */
export async function sameSecret(a: string, b: string) {
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))])
  const u = new Uint8Array(x)
  const v = new Uint8Array(y)
  let diff = 0
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i]
  return diff === 0
}

export const passwordConfigured = () => password().length >= 8

export const checkPassword = (attempt: string) => sameSecret(attempt, password())

/** Cookie de session signé avec le mot de passe : changer le mot de passe déconnecte tout le monde. */
export async function sessionCookie() {
  const exp = Date.now() + SESSION_DAYS * 86400_000
  const value = `${exp}.${await sign(password(), `admin.${exp}`)}`
  return `${COOKIE}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`
}

export const clearCookie = () => `${COOKIE}=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0`

export async function isAdmin(request: Request) {
  if (!passwordConfigured()) return false
  const raw = (request.headers.get('Cookie') ?? '')
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1)
  if (!raw) return false
  const [exp, sig] = raw.split('.')
  if (!exp || !sig || !(Number(exp) > Date.now())) return false
  return sameSecret(sig, await sign(password(), `admin.${exp}`))
}

/** Pour l'admin : propriétaire connecté, requête venant du site lui-même, stockage branché. */
export async function guard(request: Request): Promise<Response | null> {
  const origin = request.headers.get('Origin')
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host
  if (origin && new URL(origin).host !== host) return fail('Origine refusée.', 403)
  if (!(await isAdmin(request))) return fail('Session expirée : reconnectez-vous.', 401)
  if (!storageConfigured()) return fail('Stockage Vercel Blob non relié au projet.', 503)
  return null
}
