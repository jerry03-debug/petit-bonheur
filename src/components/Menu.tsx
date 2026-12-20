import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { CATEGORIES, SIDES_CATEGORY, formatPrice, getItem, hasFormats, itemsOf, priceOf, type Category, type CategoryId, type MenuItem } from '../data/menu'
import { SIDES_SOLD_SEPARATELY } from '../config'
import { useCart } from '../cart/cart'
import { QuickAdd } from './AddControl'
import { IconBag, IconCheck, IconPlus } from './Icons'
import { useCutout, useMediaQuery } from './useCutout'

/** Plat dont la photo illustre la catégorie (elle suit les photos ajoutées dans l'interface de gestion). */
const VISUALS: Record<string, { dish: string; tint: string }> = {
  braises: { dish: 'carpe-braise', tint: '#f3d9bf' },
  fritures: { dish: 'garba', tint: '#f7dfae' },
  sauces: { dish: 'sauce-gombo', tint: '#dfe6c4' },
  jus: { dish: 'bissap', tint: '#f6cddb' },
  [SIDES_CATEGORY]: { dish: 'alloco', tint: '#f0dcb4' },
}

/** Catégories de la carte, puis les accompagnements (leur propre onglet et leur section). */
const sections = (): Category[] => (itemsOf(SIDES_CATEGORY).length ? [...CATEGORIES, { id: SIDES_CATEGORY, title: 'Accompagnements' }] : CATEGORIES)
const DEFAULT_TINT = '#f3d9bf'

function categoryVisual(category: CategoryId) {
  const v = VISUALS[category]
  const item = (v && getItem(v.dish)?.image ? getItem(v.dish) : undefined) ?? itemsOf(category).find((i) => i.image)
  return { image: item?.image, tint: v?.tint ?? DEFAULT_TINT }
}

export function Menu() {
  const [active, setActive] = useState<CategoryId>('braises')
  const navRef = useRef<HTMLDivElement>(null)
  // Sur téléphone : les plats en cartes photo qui défilent sur le côté.
  const compact = useMediaQuery('(max-width: 760px)')

  // Suivi de la catégorie visible
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id.replace('cat-', '') as CategoryId)
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    sections().forEach((c) => {
      const el = document.getElementById(`cat-${c.id}`)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  // Garde l'onglet actif visible dans la barre (mobile)
  useEffect(() => {
    const nav = navRef.current
    const btn = nav?.querySelector<HTMLElement>(`[data-cat="${active}"]`)
    if (nav && btn) nav.scrollTo({ left: btn.offsetLeft - nav.clientWidth / 2 + btn.offsetWidth / 2, behavior: 'smooth' })
  }, [active])

  return (
    <section id="carte" className="carte">
      <div className="carte__intro wrap">
        <p className="kicker">La carte</p>
        <h2 className="display">
          Choisissez.
          <br />
          <em>On s’occupe du feu.</em>
        </h2>
        <p className="carte__note">
          {compact ? 'Choisissez la portion, puis « Ajouter ».' : 'Touchez un prix : le plat s’ajoute à votre commande.'}
          {SIDES_SOLD_SEPARATELY && ' Les accompagnements se commandent à part.'}
        </p>
      </div>

      <nav className="catnav" aria-label="Catégories de la carte">
        <div className="catnav__inner" ref={navRef}>
          {sections().map((c) => (
            <a key={c.id} href={`#cat-${c.id}`} data-cat={c.id} className={active === c.id ? 'is-active' : ''} aria-current={active === c.id ? 'true' : undefined}>
              {c.title}
            </a>
          ))}
        </div>
      </nav>

      <div className="wrap">
        {sections().map((c, ci) => {
          const v = categoryVisual(c.id)
          return (
            <section key={c.id} id={`cat-${c.id}`} className={`cat${ci % 2 ? ' cat--flip' : ''}`} aria-labelledby={`t-${c.id}`}>
              <div className="cat__visual" style={{ ['--tint' as string]: v.tint }}>
                <div className="cat__sticky">
                  <h3 id={`t-${c.id}`} className={`cat__title${c.title.length > 12 ? ' cat__title--long' : ''}`}>
                    {c.title}
                    {c.subtitle && <em>{c.subtitle}</em>}
                  </h3>
                  {v.image && <CategoryImage src={v.image.src} />}
                </div>
              </div>

              <div className="cat__list">
                {compact ? (
                  <DishDeck items={itemsOf(c.id)} tint={v.tint} label={c.title} />
                ) : (
                  <ul className="dishes">
                    {withThumbs(c.id).map(({ item, thumb }, i) => (
                      <DishRow key={item.id} item={item} index={i} thumb={thumb} />
                    ))}
                  </ul>
                )}
                <Sides ids={c.suggestedSides ?? []} />
              </div>
            </section>
          )
        })}
      </div>
    </section>
  )
}

/** Une même image n'apparaît qu'une fois par catégorie (les illustrations provisoires sont partagées). */
function withThumbs(category: CategoryId) {
  const seen = new Set<string>()
  return itemsOf(category).map((item) => {
    const src = item.image?.src
    const thumb = !!src && !seen.has(src)
    if (src) seen.add(src)
    return { item, thumb }
  })
}

function DishRow({ item, index, thumb }: { item: MenuItem; index: number; thumb: boolean }) {
  return (
    <motion.li
      className="dish"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-8%' }}
      transition={{ duration: 0.6, delay: Math.min(index, 4) * 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="dish__text">
        <h4 className="dish__name">{item.name}</h4>
        {item.details && <p className="dish__details">{item.details}</p>}
        <QuickAdd item={item} />
      </div>
      {thumb && item.image && (
        <div className="dish__thumb" aria-hidden>
          <img src={item.image.src} alt="" loading="lazy" />
        </div>
      )}
    </motion.li>
  )
}

/** Visuel de catégorie : une photo détourée est posée telle quelle, une photo avec fond reçoit des coins arrondis. */
function CategoryImage({ src }: { src: string }) {
  const cutout = useCutout(src)
  return (
    <motion.div
      className={`cat__img${cutout ? '' : ' cat__img--photo'}`}
      initial={{ opacity: 0, scale: 0.9, rotate: -4 }}
      whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
      viewport={{ once: true, margin: '-15%' }}
      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
    >
      <img src={src} alt="" loading="lazy" />
    </motion.div>
  )
}

/* ---------- Téléphone : cartes photo ---------- */

/** Rangée de cartes qui défilent au doigt, avec la position (3 / 8) pour montrer qu'il y a une suite. */
function DishDeck({ items, tint, label }: { items: MenuItem[]; tint: string; label: string }) {
  const track = useRef<HTMLUListElement>(null)
  const [index, setIndex] = useState(0)
  const onScroll = () => {
    const el = track.current
    const first = el?.firstElementChild as HTMLElement | null
    if (!el || !first) return
    const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0')
    setIndex(Math.min(items.length - 1, Math.round(el.scrollLeft / step)))
  }
  return (
    <div className="deck">
      <ul className="deck__track" ref={track} onScroll={onScroll} aria-label={`${label} : ${items.length} plats`}>
        {items.map((item) => (
          <DishCard key={item.id} item={item} tint={tint} />
        ))}
      </ul>
      {items.length > 1 && (
        <div className="deck__meta" aria-hidden>
          <span className="deck__count">
            <b>{index + 1}</b> / {items.length}
          </span>
          <span className="deck__bar">
            <span style={{ width: `${((index + 1) / items.length) * 100}%` }} />
          </span>
          {index < items.length - 1 && <span className="deck__hint">Glissez →</span>}
        </div>
      )}
    </div>
  )
}

/**
 * Carte d'un plat : sa photo en grand. Plusieurs portions : on choisit la portion
 * (la première est présélectionnée), puis un seul bouton « Ajouter » avec le prix choisi.
 */
function DishCard({ item, tint }: { item: MenuItem; tint: string }) {
  const { add, lines } = useCart()
  const formats = hasFormats(item) ? item.formats : null
  const [formatId, setFormatId] = useState(formats?.[0].id)
  const [flash, setFlash] = useState(false)
  const cutout = useCutout(item.image?.src)
  const price = priceOf(item, formatId)
  const inCart = lines.filter((l) => l.itemId === item.id).reduce((n, l) => n + l.qty, 0)

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(false), 1100)
    return () => clearTimeout(t)
  }, [flash])

  const current = formats?.find((f) => f.id === formatId)
  return (
    <li className={`card${cutout ? ' card--cutout' : ''}${item.image ? '' : ' card--plain'}`} style={{ ['--tint' as string]: tint }}>
      {item.image ? <img className="card__img" src={item.image.src} alt="" loading="lazy" /> : <span className="card__mono">{item.name.charAt(0)}</span>}
      {inCart > 0 && (
        <span className="card__badge" aria-label={`${inCart} dans votre commande`}>
          <IconBag width={14} height={14} /> {inCart}
        </span>
      )}
      <div className="card__body">
        <h4 className="card__name">{item.name}</h4>
        {item.details && <p className="card__details">{item.details}</p>}
        {formats && (
          <div className="card__sizes" role="radiogroup" aria-label={`Portion de ${item.name}`}>
            {formats.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={f.id === formatId} onClick={() => setFormatId(f.id)}>
                {f.label ?? formatPrice(f.price)}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className={`card__add${flash ? ' is-flash' : ''}`}
          onClick={() => {
            add(item.id, formatId)
            setFlash(true)
          }}
          aria-label={`Ajouter ${item.name}${current?.label ? `, ${current.label}` : ''}, ${formatPrice(price)}`}
        >
          {flash ? (
            <>
              <IconCheck width={18} height={18} /> Ajouté
            </>
          ) : (
            <>
              <IconPlus width={18} height={18} /> Ajouter · {formatPrice(price)}
            </>
          )}
        </button>
      </div>
    </li>
  )
}

/** Accompagnements listés sur la carte de cette catégorie, comme sur la carte papier. */
function Sides({ ids }: { ids: string[] }) {
  const sides = ids.map((id) => getItem(id)).filter((s): s is MenuItem => !!s)
  if (!sides.length) return null
  return (
    <div className="sides">
      <h4 className="sides__title">Accompagnements</h4>
      <ul>
        {sides.map((s) => (
          <li key={s.id} className="side">
            {s.image && <img className="side__thumb" src={s.image.src} alt="" loading="lazy" />}
            <span className="side__name">{s.name}</span>
            <span className="side__leader" aria-hidden />
            <QuickAdd item={s} />
          </li>
        ))}
      </ul>
    </div>
  )
}
