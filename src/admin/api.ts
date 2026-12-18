/**
 * Accès aux données de l'interface de gestion, via l'API /api/… :
 * - en local (npm run admin) : scripts/admin-server.ts, qui écrit dans le projet, sans mot de passe ;
 * - en ligne (Vercel) : api/, stockage Vercel Blob, accès par mot de passe.
 */
import { MAX_PHOTO_BYTES } from '../../shared/carte'
import bundled from '../data/carte.json'
import type { RawCarte } from '../data/menu'

export class AuthError extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) throw new AuthError((data as { erreur?: string }).erreur ?? 'Connexion requise.')
  if (!res.ok) throw new Error((data as { erreur?: string }).erreur ?? `Erreur ${res.status}`)
  return data as T
}

export const api = {
  /** Session : { ok, local } ; lève AuthError si la connexion est requise. */
  session: () => call<{ ok: boolean; local?: boolean }>('/api/session'),
  login: (password: string) =>
    call('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }),
  logout: () => call('/api/logout', { method: 'POST' }),
  /** Tant que rien n'a été enregistré en ligne, on part de la carte livrée avec le site. */
  loadCarte: async () => (await call<RawCarte | null>('/api/carte')) ?? (bundled as RawCarte),
  saveCarte: (carte: RawCarte) =>
    call('/api/carte', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(carte) }),
  /** id du plat → adresse de sa photo */
  loadPhotos: () => call<Record<string, string>>('/api/photos'),
  uploadPhoto: (id: string, blob: Blob) =>
    call(`/api/photo/${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob }),
  deletePhoto: (id: string) => call(`/api/photo/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

/**
 * Prépare une photo avant envoi : WebP (garde la transparence des plats détourés), 1600 px maximum,
 * réduite davantage si besoin pour tenir sous la limite. Une photo de téléphone de 8 Mo passe à quelques centaines de Ko.
 */
/** Zone utile d'une photo détourée : les marges entièrement transparentes sont retirées. */
function opaqueBox(bitmap: ImageBitmap) {
  const full = { x: 0, y: 0, w: bitmap.width, h: bitmap.height }
  const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })
  if (!ctx) return full
  ctx.drawImage(bitmap, 0, 0)
  const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
  let top = bitmap.height, left = bitmap.width, right = -1, bottom = -1
  for (let y = 0; y < bitmap.height; y++) {
    for (let x = 0; x < bitmap.width; x++) {
      if (data[(y * bitmap.width + x) * 4 + 3] > 8) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        bottom = y
      }
    }
  }
  if (right < 0) return full
  const pad = 2
  const x = Math.max(0, left - pad)
  const y = Math.max(0, top - pad)
  return { x, y, w: Math.min(bitmap.width, right + pad + 1) - x, h: Math.min(bitmap.height, bottom + pad + 1) - y }
}

export async function preparePhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Ce navigateur ne lit pas ce format de photo. Enregistrez-la en JPEG ou PNG, puis réessayez.')
  }
  try {
    const box = opaqueBox(bitmap)
    for (const [size, quality] of [
      [1600, 0.86],
      [1600, 0.75],
      [1280, 0.75],
      [1024, 0.7],
    ] as const) {
      const scale = Math.min(1, size / Math.max(box.w, box.h))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(box.w * scale)
      canvas.height = Math.round(box.h * scale)
      canvas.getContext('2d')!.drawImage(bitmap, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', quality))
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob
    }
  } finally {
    bitmap.close()
  }
  throw new Error('Photo trop lourde, même réduite. Essayez une autre photo.')
}
