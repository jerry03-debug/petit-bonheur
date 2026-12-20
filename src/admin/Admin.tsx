import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { bundledPhoto, zonesOf, type RawCarte, type RawCategory, type RawDish } from '../data/menu'
import { AuthError, api, preparePhoto } from './api'

/* =========================================================
   Modèle d'édition
   ========================================================= */

interface Row {
  label: string
  price: string
}

interface EDish {
  key: string
  id: string
  nom: string
  details: string
  rows: Row[]
  illustration?: string
  masque: boolean
}

interface ECategory {
  id: string
  titre: string
  sousTitre: string
  cuisson?: string
  accompagnements: string[]
  plats: EDish[]
}

interface EZone {
  key: string
  nom: string
  prix: string
  /** Un quartier par ligne (texte libre pendant la saisie). */
  quartiers: string
}

interface EState {
  aide?: string[]
  categories: ECategory[]
  sides: EDish[]
  zones: EZone[]
}

const SIDES_TAB = '__accompagnements'
const ZONES_TAB = '__livraison'

let uid = 0
const nextKey = () => `k${++uid}`

function toEDish(d: RawDish): EDish {
  const prices = Array.isArray(d.prix) ? d.prix : [d.prix]
  return {
    key: nextKey(),
    id: d.id,
    nom: d.nom,
    details: d.details ?? '',
    rows: prices.map((p, i) => ({ price: String(p), label: d.formats?.[i] ?? '' })),
    illustration: d.illustration,
    masque: !!d.masque,
  }
}

function toEState(c: RawCarte): EState {
  return {
    aide: c._aide,
    categories: c.categories.map((cat) => ({
      id: cat.id,
      titre: cat.titre,
      sousTitre: cat.sousTitre ?? '',
      cuisson: cat.cuisson,
      accompagnements: cat.accompagnements ?? [],
      plats: cat.plats.map(toEDish),
    })),
    sides: c.accompagnements.map(toEDish),
    zones: zonesOf(c).map((z) => ({ key: nextKey(), nom: z.nom, prix: String(z.prix), quartiers: z.quartiers.join('\n') })),
  }
}

const splitAreas = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((q) => q.trim())
    .filter(Boolean)

/** Frais de livraison : 0 autorisé (livraison offerte). */
const parseFee = (s: string) => {
  const t = s.replace(/[^\d]/g, '')
  return t === '' ? NaN : Number(t)
}

function zoneProblems(z: EZone, all: EZone[]): string[] {
  const out: string[] = []
  if (!z.nom.trim()) out.push('Nom manquant')
  if (Number.isNaN(parseFee(z.prix))) out.push('Frais à indiquer')
  const mine = splitAreas(z.quartiers)
  if (!mine.length) out.push('Au moins un quartier')
  const others = new Set(all.filter((x) => x.key !== z.key).flatMap((x) => splitAreas(x.quartiers).map((q) => q.toLowerCase())))
  const twice = mine.filter((q, i) => others.has(q.toLowerCase()) || mine.findIndex((m) => m.toLowerCase() === q.toLowerCase()) !== i)
  if (twice.length) out.push(`Déjà listé : ${[...new Set(twice)].join(', ')}`)
  return out
}

const parsePrice = (s: string) => {
  const n = Number(s.replace(/[^\d]/g, ''))
  return Number.isInteger(n) && n > 0 ? n : NaN
}

function toRawDish(d: EDish): RawDish {
  const prices = d.rows.map((r) => parsePrice(r.price))
  const labels = d.rows.map((r) => r.label.trim())
  return {
    id: d.id,
    nom: d.nom.trim(),
    ...(d.details.trim() ? { details: d.details.trim() } : {}),
    prix: prices.length === 1 ? prices[0] : prices,
    ...(prices.length > 1 && labels.some(Boolean) ? { formats: labels } : {}),
    ...(d.illustration ? { illustration: d.illustration } : {}),
    ...(d.masque ? { masque: true } : {}),
  }
}

function toRaw(s: EState): RawCarte {
  return {
    ...(s.aide ? { _aide: s.aide } : {}),
    categories: s.categories.map(
      (c): RawCategory => ({
        id: c.id,
        titre: c.titre.trim(),
        ...(c.sousTitre.trim() ? { sousTitre: c.sousTitre.trim() } : {}),
        ...(c.cuisson ? { cuisson: c.cuisson } : {}),
        ...(c.accompagnements.length ? { accompagnements: c.accompagnements } : {}),
        plats: c.plats.map(toRawDish),
      }),
    ),
    accompagnements: s.sides.map(toRawDish),
    livraison: { zones: s.zones.map((z) => ({ nom: z.nom.trim(), prix: parseFee(z.prix), quartiers: splitAreas(z.quartiers) })) },
  }
}

function problems(d: EDish): string[] {
  const out: string[] = []
  if (!d.nom.trim()) out.push('Nom manquant')
  if (!d.rows.length) out.push('Au moins un prix')
  if (d.rows.some((r) => Number.isNaN(parsePrice(r.price)))) out.push('Prix à corriger')
  return out
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const fmt = (n: number) => `${n.toLocaleString('fr-FR').replace(/\s/g, ' ')} F`

/* =========================================================
   Application
   ========================================================= */

export function Admin() {
  const [auth, setAuth] = useState<'checking' | 'login' | 'ok'>('checking')
  const [local, setLocal] = useState(false)
  const [authError, setAuthError] = useState('')

  const check = useCallback(async () => {
    try {
      const s = await api.session()
      setLocal(!!s.local)
      setAuth('ok')
    } catch (e) {
      setAuthError(e instanceof AuthError ? '' : e instanceof Error ? e.message : String(e))
      setAuth('login')
    }
  }, [])
  useEffect(() => void check(), [check])

  if (auth === 'checking') return <div className="a-empty">Chargement…</div>
  if (auth === 'login') return <Login error={authError} onDone={check} />
  return (
    <Editor
      local={local}
      onLoggedOut={() => {
        setAuthError('')
        setAuth('login')
      }}
    />
  )
}

function Login({ error, onDone }: { error: string; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(error)
  return (
    <form
      className="a-login"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setMsg('')
        try {
          await api.login(password)
          onDone()
        } catch (err) {
          setMsg(err instanceof Error ? err.message : String(err))
          setBusy(false)
        }
      }}
    >
      <b className="a-login__brand">Le Petit Bonheur</b>
      <h1>Gestion de la carte</h1>
      <label htmlFor="pw">Mot de passe</label>
      <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      {msg && <p className="a-error">{msg}</p>}
      <button type="submit" className="a-btn a-btn--primary" disabled={!password || busy}>
        {busy ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  )
}

function Editor({ local, onLoggedOut }: { local: boolean; onLoggedOut: () => void }) {
  const [state, setState] = useState<EState | null>(null)
  const [saved, setSaved] = useState('')
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [tab, setTab] = useState<string>('')
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const deleted = useRef<Set<string>>(new Set())

  const notify = useCallback((kind: 'ok' | 'err', text: string) => setToast({ kind, text }), [])
  /** Erreur d'une action : session expirée → écran de connexion (les modifications en cours sont signalées). */
  const onError = useCallback(
    (e: unknown) => {
      if (e instanceof AuthError) {
        alert('Votre session a expiré. Reconnectez-vous : les modifications non enregistrées de cette page seront perdues.')
        onLoggedOut()
        return
      }
      notify('err', e instanceof Error ? e.message : String(e))
    },
    [notify, onLoggedOut],
  )
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.kind === 'ok' ? 3200 : 6000)
    return () => clearTimeout(t)
  }, [toast])

  const load = useCallback(async () => {
    try {
      const [carte, ph] = await Promise.all([api.loadCarte(), api.loadPhotos()])
      const s = toEState(carte)
      setState(s)
      setSaved(JSON.stringify(toRaw(s)))
      setPhotos(ph)
      setTab((t) => t || s.categories[0]?.id || SIDES_TAB)
      deleted.current.clear()
      setShowErrors(false)
    } catch (e) {
      if (e instanceof AuthError) return onLoggedOut()
      setLoadError(e instanceof Error ? e.message : String(e))
    }
  }, [onLoggedOut])

  useEffect(() => void load(), [load])

  const raw = useMemo(() => (state ? JSON.stringify(toRaw(state)) : ''), [state])
  const dirty = !!state && raw !== saved

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const allIds = useMemo(() => new Set(state ? [...state.categories.flatMap((c) => c.plats), ...state.sides].map((d) => d.id) : []), [state])
  const invalidCount = useMemo(
    () => (state ? [...state.categories.flatMap((c) => c.plats), ...state.sides].filter((d) => problems(d).length).length : 0),
    [state],
  )
  const invalidZones = useMemo(() => (state ? state.zones.filter((z) => zoneProblems(z, state.zones).length).length : 0), [state])

  const save = async () => {
    if (!state) return
    if (invalidCount) {
      setShowErrors(true)
      notify('err', invalidCount > 1 ? `${invalidCount} plats sont à corriger avant d’enregistrer.` : 'Un plat est à corriger avant d’enregistrer.')
      return
    }
    if (invalidZones) {
      setShowErrors(true)
      setTab(ZONES_TAB)
      notify('err', 'Une zone de livraison est à corriger avant d’enregistrer.')
      return
    }
    setSaving(true)
    try {
      const carte = toRaw(state)
      await api.saveCarte(carte)
      for (const id of deleted.current) if (!allIds.has(id) && photos[id]) await api.deletePhoto(id)
      deleted.current.clear()
      setSaved(JSON.stringify(carte))
      setPhotos(await api.loadPhotos())
      setShowErrors(false)
      notify('ok', 'Carte enregistrée. Le site est à jour.')
    } catch (e) {
      onError(e)
    } finally {
      setSaving(false)
    }
  }

  // ⌘S / Ctrl+S
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        if (dirty && !saving) void save()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  if (loadError) {
    return (
      <div className="a-empty">
        <h1>Impossible d’ouvrir la carte</h1>
        <p>{loadError}</p>
        <button type="button" className="a-btn" onClick={() => location.reload()}>
          Réessayer
        </button>
      </div>
    )
  }
  if (!state) return <div className="a-empty">Chargement de la carte…</div>

  /* ---------- Mises à jour ---------- */

  const isSides = tab === SIDES_TAB
  const category = state.categories.find((c) => c.id === tab)
  const dishes = isSides ? state.sides : (category?.plats ?? [])

  const setDishes = (fn: (list: EDish[]) => EDish[]) =>
    setState((s) =>
      !s ? s : isSides ? { ...s, sides: fn(s.sides) } : { ...s, categories: s.categories.map((c) => (c.id === tab ? { ...c, plats: fn(c.plats) } : c)) },
    )
  const patchCategory = (patch: Partial<ECategory>) =>
    setState((s) => (s ? { ...s, categories: s.categories.map((c) => (c.id === tab ? { ...c, ...patch } : c)) } : s))
  const updateDish = (key: string, patch: Partial<EDish>) => setDishes((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)))
  const moveDish = (key: string, step: -1 | 1) =>
    setDishes((list) => {
      const i = list.findIndex((d) => d.key === key)
      const j = i + step
      if (j < 0 || j >= list.length) return list
      const next = [...list]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const removeDish = (d: EDish) => {
    if (!confirm(`Supprimer « ${d.nom || 'ce plat'} » de la carte ?`)) return
    deleted.current.add(d.id)
    setDishes((list) => list.filter((x) => x.key !== d.key))
    if (isSides) setState((s) => (s ? { ...s, categories: s.categories.map((c) => ({ ...c, accompagnements: c.accompagnements.filter((id) => id !== d.id) })) } : s))
  }
  const addDish = (nom: string) => {
    const suffix = category?.cuisson === 'braisé' ? '-braise' : category?.cuisson === 'frit' ? '-frit' : ''
    let base = slug(nom) || 'plat'
    if (suffix && !base.endsWith(suffix)) base += suffix
    let id = base
    for (let n = 2; allIds.has(id); n++) id = `${base}-${n}`
    setDishes((list) => [...list, { key: nextKey(), id, nom, details: '', rows: [{ label: '', price: '' }], masque: false }])
  }

  const onPhoto = async (id: string, file: File | null) => {
    if (!file) return
    try {
      const blob = await preparePhoto(file)
      await api.uploadPhoto(id, blob)
      setPhotos(await api.loadPhotos())
      notify('ok', 'Photo enregistrée.')
    } catch (e) {
      onError(e)
    }
  }
  const onRemovePhoto = async (id: string) => {
    if (!confirm('Retirer cette photo ?')) return
    try {
      await api.deletePhoto(id)
      setPhotos(await api.loadPhotos())
    } catch (e) {
      onError(e)
    }
  }

  const tabs = [
    ...state.categories.map((c) => ({ id: c.id, title: c.titre || 'Sans titre', list: c.plats })),
    { id: SIDES_TAB, title: 'Accompagnements', list: state.sides },
  ]
  const isZones = tab === ZONES_TAB
  const setZones = (fn: (list: EZone[]) => EZone[]) => setState((s) => (s ? { ...s, zones: fn(s.zones) } : s))
  const areaCount = state.zones.reduce((n, z) => n + splitAreas(z.quartiers).length, 0)

  return (
    <div className="a-app">
      <header className="a-top">
        <div className="a-brand">
          <b>Le Petit Bonheur</b>
          <span>Gestion de la carte</span>
        </div>
        <div className="a-top__actions">
          <span className={`a-status${dirty ? ' is-dirty' : ''}`} role="status">
            {dirty ? 'Modifications non enregistrées' : 'Tout est enregistré'}
          </span>
          {dirty && (
            <button type="button" className="a-btn a-btn--ghost" onClick={() => confirm('Annuler toutes les modifications non enregistrées ?') && void load()}>
              Annuler
            </button>
          )}
          <button type="button" className="a-btn a-btn--primary" onClick={save} disabled={!dirty || saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <a className="a-btn a-btn--ghost" href="/" target="_blank" rel="noopener">
            Voir le site ↗
          </a>
          {!local && (
            <button
              type="button"
              className="a-btn a-btn--ghost"
              onClick={async () => {
                if (dirty && !confirm('Des modifications ne sont pas enregistrées. Se déconnecter quand même ?')) return
                await api.logout().catch(() => {})
                onLoggedOut()
              }}
            >
              Se déconnecter
            </button>
          )}
        </div>
      </header>

      <div className="a-layout">
        <nav className="a-tabs" aria-label="Catégories">
          {tabs.map((t) => {
            const withPhoto = t.list.filter((d) => photos[d.id] ?? bundledPhoto(d.id)).length
            return (
              <button key={t.id} type="button" className={t.id === tab ? 'is-active' : ''} onClick={() => setTab(t.id)}>
                <span>{t.title}</span>
                <small>
                  {t.list.length} plat{t.list.length > 1 ? 's' : ''} · {withPhoto} photo{withPhoto > 1 ? 's' : ''}
                </small>
              </button>
            )
          })}
          <button type="button" className={`a-tabs__zones${isZones ? ' is-active' : ''}`} onClick={() => setTab(ZONES_TAB)}>
            <span>Livraison</span>
            <small>
              {state.zones.length} zone{state.zones.length > 1 ? 's' : ''} · {areaCount} quartier{areaCount > 1 ? 's' : ''}
            </small>
          </button>
        </nav>

        <main className="a-main">
          {category && (
            <section className="a-cat">
              <div className="a-field">
                <label htmlFor="cat-title">Titre de la catégorie</label>
                <input id="cat-title" value={category.titre} onChange={(e) => patchCategory({ titre: e.target.value })} />
              </div>
              <div className="a-field">
                <label htmlFor="cat-sub">Sous-titre (facultatif)</label>
                <input id="cat-sub" value={category.sousTitre} placeholder="ex. au feu de charbon" onChange={(e) => patchCategory({ sousTitre: e.target.value })} />
              </div>
              <fieldset className="a-sides">
                  <legend>Accompagnements de cette catégorie</legend>
                  <p className="a-hint">Affichés sous les plats et proposés au client après chaque ajout.</p>
                  <div className="a-checks">
                    {state.sides.map((s) => {
                      const on = category.accompagnements.includes(s.id)
                      return (
                        <label key={s.id} className={`a-check${on ? ' is-on' : ''}`}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() =>
                              patchCategory({
                                accompagnements: on
                                  ? category.accompagnements.filter((id) => id !== s.id)
                                  : state.sides.map((x) => x.id).filter((id) => id === s.id || category.accompagnements.includes(id)),
                              })
                            }
                          />
                          {s.nom || s.id}
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
            </section>
          )}
          {isSides && (
            <section className="a-cat a-cat--note">
              <p>
                Les accompagnements sont communs à toute la carte. Pour choisir ceux d’une catégorie, ouvrez la catégorie (Braisés, Fritures…).
              </p>
            </section>
          )}

          {isZones ? (
            <ZonesEditor zones={state.zones} showErrors={showErrors} onChange={setZones} />
          ) : (
          <>
          <ol className="a-dishes">
            {dishes.map((d, i) => (
              <DishCard
                key={d.key}
                dish={d}
                photo={photos[d.id] ?? bundledPhoto(d.id)}
                removable={!!photos[d.id]}
                first={i === 0}
                last={i === dishes.length - 1}
                showErrors={showErrors}
                onChange={(patch) => updateDish(d.key, patch)}
                onMove={(step) => moveDish(d.key, step)}
                onRemove={() => removeDish(d)}
                onPhoto={(f) => onPhoto(d.id, f)}
                onRemovePhoto={() => onRemovePhoto(d.id)}
              />
            ))}
          </ol>

          <AddDish label={isSides ? 'Ajouter un accompagnement' : 'Ajouter un plat'} onAdd={addDish} />
          </>
          )}
        </main>
      </div>

      {toast && (
        <div className={`a-toast a-toast--${toast.kind}`} role="alert">
          {toast.text}
        </div>
      )}
    </div>
  )
}

/* =========================================================
   Fiche d'un plat
   ========================================================= */

function DishCard({
  dish,
  photo,
  removable,
  first,
  last,
  showErrors,
  onChange,
  onMove,
  onRemove,
  onPhoto,
  onRemovePhoto,
}: {
  dish: EDish
  photo?: string
  removable: boolean
  first: boolean
  last: boolean
  showErrors: boolean
  onChange: (patch: Partial<EDish>) => void
  onMove: (step: -1 | 1) => void
  onRemove: () => void
  onPhoto: (file: File | null) => Promise<void>
  onRemovePhoto: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const errs = problems(dish)
  const flag = showErrors && errs.length > 0
  const src = photo ?? dish.illustration

  const send = async (file: File | null) => {
    setBusy(true)
    await onPhoto(file)
    setBusy(false)
  }

  const setRow = (i: number, patch: Partial<Row>) => onChange({ rows: dish.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) })

  return (
    <li className={`a-dish${dish.masque ? ' is-hidden' : ''}${flag ? ' has-error' : ''}`}>
      <div
        className={`a-photo${over ? ' is-over' : ''}${!photo && dish.illustration ? ' is-provisional' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void send(e.dataTransfer.files[0] ?? null)
        }}
      >
        {src ? <img src={src} alt="" /> : <span className="a-photo__empty">Glissez une photo ici</span>}
        {photo ? (
          <span className="a-badge a-badge--ok">Photo du plat</span>
        ) : dish.illustration ? (
          <span className="a-badge">Illustration provisoire</span>
        ) : null}
        <div className="a-photo__actions">
          <button type="button" className="a-btn a-btn--small" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? 'Envoi…' : photo ? 'Changer la photo' : 'Ajouter une photo'}
          </button>
          {photo && removable && (
            <button type="button" className="a-btn a-btn--small a-btn--ghost" onClick={onRemovePhoto}>
              Retirer
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void send(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />
      </div>

      <div className="a-dish__body">
        <div className="a-field">
          <label htmlFor={`n-${dish.key}`}>Nom</label>
          <input id={`n-${dish.key}`} className="a-input--name" value={dish.nom} onChange={(e) => onChange({ nom: e.target.value })} />
        </div>
        <div className="a-field">
          <label htmlFor={`d-${dish.key}`}>Composition (facultatif)</label>
          <input id={`d-${dish.key}`} value={dish.details} placeholder="ex. Attiéké & thon frit" onChange={(e) => onChange({ details: e.target.value })} />
        </div>

        <div className="a-prices">
          <span className="a-label">{dish.rows.length > 1 ? 'Prix des portions' : 'Prix'}</span>
          {dish.rows.map((r, i) => (
            <div key={i} className="a-price">
              {dish.rows.length > 1 && (
                <input
                  aria-label={`Nom de la portion ${i + 1} (facultatif)`}
                  className="a-price__label"
                  value={r.label}
                  placeholder="Sans nom"
                  onChange={(e) => setRow(i, { label: e.target.value })}
                />
              )}
              <div className={`a-price__amount${showErrors && Number.isNaN(parsePrice(r.price)) ? ' is-bad' : ''}`}>
                <input
                  aria-label={`Prix ${i + 1}`}
                  inputMode="numeric"
                  value={r.price}
                  placeholder="0"
                  onChange={(e) => setRow(i, { price: e.target.value.replace(/[^\d\s]/g, '') })}
                />
                <span>F</span>
              </div>
              {dish.rows.length > 1 && (
                <button type="button" className="a-icon" aria-label={`Retirer le prix ${i + 1}`} onClick={() => onChange({ rows: dish.rows.filter((_, j) => j !== i) })}>
                  ×
                </button>
              )}
            </div>
          ))}
          <button type="button" className="a-link" onClick={() => onChange({ rows: [...dish.rows, { label: '', price: '' }] })}>
            + Ajouter une portion
          </button>
        </div>

        {flag && <p className="a-error">{errs.join(' · ')}</p>}

        <div className="a-dish__foot">
          <label className="a-switch">
            <input type="checkbox" aria-label="Visible sur le site" checked={!dish.masque} onChange={(e) => onChange({ masque: !e.target.checked })} />
            <span aria-hidden />
            {dish.masque ? 'Masqué' : 'Visible'}
          </label>
          <div className="a-dish__tools">
            <button type="button" className="a-icon" onClick={() => onMove(-1)} disabled={first} aria-label="Monter">
              ↑
            </button>
            <button type="button" className="a-icon" onClick={() => onMove(1)} disabled={last} aria-label="Descendre">
              ↓
            </button>
            <button type="button" className="a-link a-link--danger" onClick={onRemove}>
              Supprimer
            </button>
          </div>
        </div>
        <p className="a-id">
          Référence : {dish.id}
          {!dish.masque && dish.rows.length > 0 && dish.rows.every((r) => !Number.isNaN(parsePrice(r.price))) && (
            <> · sur le site : {dish.rows.map((r) => (r.label.trim() ? `${r.label.trim()} ${fmt(parsePrice(r.price))}` : fmt(parsePrice(r.price)))).join(' / ')}</>
          )}
        </p>
      </div>
    </li>
  )
}

/* =========================================================
   Zones de livraison
   ========================================================= */

function ZonesEditor({ zones, showErrors, onChange }: { zones: EZone[]; showErrors: boolean; onChange: (fn: (list: EZone[]) => EZone[]) => void }) {
  const patch = (key: string, p: Partial<EZone>) => onChange((list) => list.map((z) => (z.key === key ? { ...z, ...p } : z)))
  const move = (key: string, step: -1 | 1) =>
    onChange((list) => {
      const i = list.findIndex((z) => z.key === key)
      const j = i + step
      if (j < 0 || j >= list.length) return list
      const next = [...list]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  return (
    <>
      <section className="a-cat a-cat--note">
        <p>
          Le client choisit son quartier dans sa commande : les frais de sa zone s’ajoutent au total, affichés à part. S’il ne trouve pas son quartier,
          les frais sont « à confirmer » sur WhatsApp.
        </p>
      </section>
      <ol className="a-zones">
        {zones.map((z, i) => {
          const errs = zoneProblems(z, zones)
          const flag = showErrors && errs.length > 0
          const count = splitAreas(z.quartiers).length
          return (
            <li key={z.key} className={`a-zone${flag ? ' has-error' : ''}`}>
              <div className="a-zone__head">
                <div className="a-field">
                  <label htmlFor={`zn-${z.key}`}>Nom de la zone</label>
                  <input id={`zn-${z.key}`} value={z.nom} onChange={(e) => patch(z.key, { nom: e.target.value })} />
                </div>
                <div className="a-field">
                  <label htmlFor={`zp-${z.key}`}>Frais de livraison</label>
                  <div className={`a-price__amount${showErrors && Number.isNaN(parseFee(z.prix)) ? ' is-bad' : ''}`}>
                    <input id={`zp-${z.key}`} inputMode="numeric" value={z.prix} placeholder="0" onChange={(e) => patch(z.key, { prix: e.target.value.replace(/[^\d\s]/g, '') })} />
                    <span>F</span>
                  </div>
                </div>
              </div>
              <div className="a-field">
                <label htmlFor={`zq-${z.key}`}>
                  Quartiers ({count}) · un par ligne
                </label>
                <textarea id={`zq-${z.key}`} rows={Math.min(12, Math.max(3, count + 1))} value={z.quartiers} onChange={(e) => patch(z.key, { quartiers: e.target.value })} />
              </div>
              {flag && <p className="a-error">{errs.join(' · ')}</p>}
              <div className="a-dish__foot">
                <span />
                <div className="a-dish__tools">
                  <button type="button" className="a-icon" onClick={() => move(z.key, -1)} disabled={i === 0} aria-label="Monter">
                    ↑
                  </button>
                  <button type="button" className="a-icon" onClick={() => move(z.key, 1)} disabled={i === zones.length - 1} aria-label="Descendre">
                    ↓
                  </button>
                  <button
                    type="button"
                    className="a-link a-link--danger"
                    onClick={() => confirm(`Supprimer « ${z.nom || 'cette zone'} » et ses quartiers ?`) && onChange((list) => list.filter((x) => x.key !== z.key))}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="a-add">
        <button
          type="button"
          className="a-btn a-btn--primary"
          onClick={() => onChange((list) => [...list, { key: nextKey(), nom: `Zone ${list.length + 1}`, prix: '', quartiers: '' }])}
        >
          Ajouter une zone
        </button>
      </div>
    </>
  )
}

function AddDish({ label, onAdd }: { label: string; onAdd: (nom: string) => void }) {
  const [nom, setNom] = useState('')
  return (
    <form
      className="a-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!nom.trim()) return
        onAdd(nom.trim())
        setNom('')
      }}
    >
      <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom du nouveau plat" aria-label="Nom du nouveau plat" />
      <button type="submit" className="a-btn a-btn--primary" disabled={!nom.trim()}>
        {label}
      </button>
    </form>
  )
}
