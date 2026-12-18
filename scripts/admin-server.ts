/**
 * Version locale de l'API de gestion (uniquement avec `npm run dev` / `npm run admin`).
 * Mêmes adresses que la version en ligne (api/, Vercel), mais elle écrit
 * dans le projet : src/data/carte.json et src/assets/plats/. Pas de mot de passe en local.
 */
import { readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { ID, MAX_PHOTO_BYTES, PHOTO_TYPES, formatCarte, validateCarte } from '../shared/carte'

let CARTE = ''
let PHOTOS = ''
const IMAGE_EXT = /\.(jpe?g|png|webp|avif)$/i

export function adminServer(): Plugin {
  return {
    name: 'petit-bonheur-admin',
    apply: 'serve',
    configureServer(server) {
      CARTE = resolve(server.config.root, 'src/data/carte.json')
      PHOTOS = resolve(server.config.root, 'src/assets/plats')
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (url.pathname === '/admin' || url.pathname === '/admin/') {
          req.url = '/admin.html'
          return next()
        }
        if (!url.pathname.startsWith('/api/')) return next()
        try {
          await handle(url, req, res)
        } catch (e) {
          send(res, 400, { erreur: e instanceof Error ? e.message : String(e) })
        }
      })
    },
  }
}

async function localPhotos() {
  const out: Record<string, string> = {}
  for (const f of (await readdir(PHOTOS)).filter((f) => IMAGE_EXT.test(f))) {
    const { mtimeMs } = await stat(join(PHOTOS, f))
    out[f.replace(IMAGE_EXT, '').toLowerCase()] = `/src/assets/plats/${f}?v=${Math.round(mtimeMs)}`
  }
  return out
}

async function handle(url: URL, req: IncomingMessage, res: ServerResponse) {
  const route = `${req.method} ${url.pathname}`

  if (route === 'GET /api/session') return send(res, 200, { ok: true, local: true })
  if (route === 'POST /api/login' || route === 'POST /api/logout') return send(res, 200, { ok: true })

  if (route === 'GET /api/carte') return send(res, 200, JSON.parse(await readFile(CARTE, 'utf8')))

  if (route === 'PUT /api/carte') {
    const carte = JSON.parse((await body(req, 1_000_000)).toString('utf8'))
    validateCarte(carte)
    const tmp = `${CARTE}.tmp`
    await writeFile(tmp, formatCarte(carte) + '\n', 'utf8')
    await rename(tmp, CARTE)
    return send(res, 200, { ok: true })
  }

  if (route === 'GET /api/photos') return send(res, 200, await localPhotos())

  if (route === 'GET /api/menu') return send(res, 200, { carte: JSON.parse(await readFile(CARTE, 'utf8')), photos: await localPhotos() })

  const photo = url.pathname.match(/^\/api\/photo\/([^/]+)$/)
  if (photo) {
    const id = decodeURIComponent(photo[1])
    if (!ID.test(id)) throw new Error('Identifiant de plat invalide.')
    if (req.method === 'POST') {
      const ext = PHOTO_TYPES[(req.headers['content-type'] ?? '').split(';')[0]]
      if (!ext) throw new Error('Format d’image non pris en charge (JPEG, PNG, WebP ou AVIF).')
      const data = await body(req, MAX_PHOTO_BYTES)
      await removePhotos(id)
      await writeFile(join(PHOTOS, `${id}.${ext}`), data)
      return send(res, 200, { ok: true })
    }
    if (req.method === 'DELETE') {
      await removePhotos(id)
      return send(res, 200, { ok: true })
    }
  }

  send(res, 404, { erreur: 'Inconnu' })
}

async function removePhotos(id: string) {
  for (const f of await readdir(PHOTOS)) {
    if (IMAGE_EXT.test(f) && f.replace(IMAGE_EXT, '').toLowerCase() === id) await unlink(join(PHOTOS, f))
  }
}

function body(req: IncomingMessage, max: number): Promise<Buffer> {
  return new Promise((ok, ko) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > max) {
        ko(new Error('Fichier trop lourd.'))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => ok(Buffer.concat(chunks)))
    req.on('error', ko)
  })
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}
