import { ID, MAX_PHOTO_BYTES, PHOTO_TYPES } from '../../shared/carte.js'
import { deletePhoto, fail, guard, json, savePhoto } from '../../server/lib.js'

const idOf = (request: Request) => {
  const id = decodeURIComponent(new URL(request.url).pathname.split('/').pop() ?? '')
  return ID.test(id) ? id : null
}

export async function POST(request: Request) {
  const denied = await guard(request)
  if (denied) return denied
  const id = idOf(request)
  if (!id) return fail('Identifiant de plat invalide.')
  const type = (request.headers.get('Content-Type') ?? '').split(';')[0]
  const ext = PHOTO_TYPES[type]
  if (!ext) return fail('Format d’image non pris en charge (JPEG, PNG, WebP ou AVIF).')
  const data = await request.arrayBuffer()
  if (!data.byteLength) return fail('Photo vide.')
  if (data.byteLength > MAX_PHOTO_BYTES) return fail('Photo trop lourde, même après réduction.')
  await savePhoto(id, type, ext, data)
  return json({ ok: true })
}

export async function DELETE(request: Request) {
  const denied = await guard(request)
  if (denied) return denied
  const id = idOf(request)
  if (!id) return fail('Identifiant de plat invalide.')
  await deletePhoto(id)
  return json({ ok: true })
}
