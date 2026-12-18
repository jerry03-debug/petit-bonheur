import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { CATEGORIES, getItem, itemsOf, type CategoryId, type MenuItem } from '../data/menu'
import { SIDES_SOLD_SEPARATELY } from '../config'
import { QuickAdd } from './AddControl'

/** Plat dont la photo illustre la catégorie (elle suit les photos ajoutées dans l'interface de gestion). */
const VISUALS: Record<string, { dish: string; tint: string }> = {
  braises: { dish: 'carpe-braise', tint: '#f3d9bf' },
  fritures: { dish: 'garba', tint: '#f7dfae' },
  sauces: { dish: 'sauce-gombo', tint: '#dfe6c4' },
  jus: { dish: 'bissap', tint: '#f6cddb' },
}
const DEFAULT_TINT = '#f3d9bf'

function categoryVisual(category: CategoryId) {
  const v = VISUALS[category]
  const item = (v && getItem(v.dish)?.image ? getItem(v.dish) : undefined) ?? itemsOf(category).find((i) => i.image)
  return { image: item?.image, tint: v?.tint ?? DEFAULT_TINT }
}

export function Menu() {
  const [active, setActive] = useState<CategoryId>('braises')
  const navRef = useRef<HTMLDivElement>(null)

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
    CATEGORIES.forEach((c) => {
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
          Touchez un prix : le plat s’ajoute à votre commande.
          {SIDES_SOLD_SEPARATELY && ' Les accompagnements se commandent à part.'}
        </p>
      </div>

      <nav className="catnav" aria-label="Catégories de la carte">
        <div className="catnav__inner" ref={navRef}>
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#cat-${c.id}`} data-cat={c.id} className={active === c.id ? 'is-active' : ''} aria-current={active === c.id ? 'true' : undefined}>
              {c.title}
            </a>
          ))}
        </div>
      </nav>

      <div className="wrap">
        {CATEGORIES.map((c, ci) => {
          const v = categoryVisual(c.id)
          return (
            <section key={c.id} id={`cat-${c.id}`} className={`cat${ci % 2 ? ' cat--flip' : ''}`} aria-labelledby={`t-${c.id}`}>
              <div className="cat__visual" style={{ ['--tint' as string]: v.tint }}>
                <div className="cat__sticky">
                  <h3 id={`t-${c.id}`} className="cat__title">
                    {c.title}
                    {c.subtitle && <em>{c.subtitle}</em>}
                  </h3>
                  {v.image && (
                    <motion.div
                      className="cat__img"
                      initial={{ opacity: 0, scale: 0.9, rotate: -4 }}
                      whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
                      viewport={{ once: true, margin: '-15%' }}
                      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <img src={v.image.src} alt="" loading="lazy" />
                    </motion.div>
                  )}
                </div>
              </div>

              <div className="cat__list">
                <ul className="dishes">
                  {withThumbs(c.id).map(({ item, thumb }, i) => (
                    <DishRow key={item.id} item={item} index={i} thumb={thumb} />
                  ))}
                </ul>
                <Sides ids={c.suggestedSides ?? []} />
              </div>
            </section>
          )
        })}
        <p className="carte__photos">Photos non contractuelles : la présentation peut varier.</p>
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
