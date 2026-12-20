import { useEffect, useState } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useRef } from 'react'
import { RESTAURANT, isConfigured, whatsappUrl } from '../config'
import { buildWhatsAppMessage, resolve, useCart, type ResolvedLine } from '../cart/cart'
import { MENU, getItem, hasFormats } from '../data/menu'
import { IconBag, IconPhone, IconPin, IconWhatsApp } from './Icons'

/* ---------- Logo ---------- */

export function Wordmark({ compact = false }: { compact?: boolean }) {
  if (RESTAURANT.logo) return <img className="logo-img" src={RESTAURANT.logo} alt={RESTAURANT.name} />
  return (
    <span className={`wordmark${compact ? ' wordmark--compact' : ''}`}>
      <span className="wordmark__le">Le</span>
      <span className="wordmark__name">Petit Bonheur</span>
    </span>
  )
}

/* ---------- En-tête ---------- */

export function Header() {
  const [solid, setSolid] = useState(false)
  const { count, open } = useCart()
  useEffect(() => {
    const on = () => setSolid(window.scrollY > window.innerHeight * 0.82)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  return (
    <header className={`site-header${solid ? ' is-solid' : ''}`}>
      <a href="#accueil" className="site-header__brand" aria-label={`${RESTAURANT.name}, accueil`}>
        <Wordmark />
      </a>
      <nav className="site-header__nav" aria-label="Navigation principale">
        <a href="#carte">La carte</a>
        <a href="#maison">Chez nous</a>
        <a href="#commander">Commander</a>
        <a href="#venir">Livraison</a>
      </nav>
      <div className="site-header__actions">
        <a className="icon-btn icon-btn--line" href={RESTAURANT.phoneHref} aria-label={`Appeler le ${RESTAURANT.phoneDisplay}`}>
          <IconPhone />
        </a>
        <button type="button" className="pill-btn" onClick={count ? open : () => document.getElementById('carte')?.scrollIntoView({ behavior: 'smooth' })}>
          <IconBag width={18} height={18} />
          <span>{count ? `Ma commande · ${count}` : 'Commander'}</span>
        </button>
      </div>
    </header>
  )
}

/* ---------- Bandeau défilant ---------- */

export function Marquee() {
  const words = ['Braisé au feu de charbon', 'Attiéké', 'Alloco', 'Kedjenou', 'Garba', 'Sauce graine', 'Bissap', 'Foutou', 'Placali']
  const row = [...words, ...words]
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee__track">
        {row.map((w, i) => (
          <span key={i}>
            {w}
            <i>✦</i>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Chez nous ---------- */

/** Plats mis en avant : leurs photos sont celles de la carte (modifiables dans l'interface de gestion). */
const MAISON_DISHES = ['carpe-braise', 'alloco', 'sauce-graine'] as const

/** Vrai si la photo est détourée (coins transparents) : elle s'affiche alors entière, sans cadre. */
function useCutout(src?: string) {
  const [cutout, setCutout] = useState(false)
  useEffect(() => {
    setCutout(false)
    if (!src) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 16
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, 16, 16)
        const { data } = ctx.getImageData(0, 0, 16, 16)
        const corners = [0, 15, 16 * 15, 16 * 16 - 1].map((i) => data[i * 4 + 3])
        setCutout(corners.some((a) => a < 200))
      } catch {
        /* image d'un autre domaine sans autorisation : affichée comme une photo */
      }
    }
    img.src = src
  }, [src])
  return cutout
}

function MaisonPhoto({ id, className, y }: { id: string; className: string; y: MotionValue<string> }) {
  const item = getItem(id)
  const cutout = useCutout(item?.image?.src)
  if (!item?.image) return null
  return (
    <motion.figure className={`photo ${className}${cutout ? ' photo--cutout' : ''}`} style={{ y }}>
      <img src={item.image.src} alt={item.name} loading="lazy" />
      <figcaption>{item.name}</figcaption>
    </motion.figure>
  )
}

export function Maison() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y1 = useTransform(scrollYProgress, [0, 1], ['8%', '-8%'])
  const y2 = useTransform(scrollYProgress, [0, 1], ['-4%', '10%'])
  const big = useTransform(scrollYProgress, [0, 1], ['6%', '-22%'])

  return (
    <section id="maison" className="maison" ref={ref}>
      <motion.p className="maison__giant" style={{ x: big }} aria-hidden>
        Chez nous
      </motion.p>
      <div className="wrap maison__grid">
        <div className="maison__text">
          <p className="kicker">Chez nous</p>
          <h2 className="display display--md">
            Le goût d’Abidjan,
            <br />
            <em>au cœur de Mermoz.</em>
          </h2>
          <p className="lead">
            Restaurant ivoirien et traiteur à Mermoz. Le poisson et le poulet passent sur le feu de charbon, les sauces mijotent, l’alloco sort doré.
          </p>
          <a className="btn btn--dark" href="#carte">
            Voir la carte
          </a>
        </div>
        <MaisonPhoto id={MAISON_DISHES[0]} className="photo--a" y={y1} />
        <MaisonPhoto id={MAISON_DISHES[1]} className="photo--b" y={y2} />
        <MaisonPhoto id={MAISON_DISHES[2]} className="photo--c" y={y1} />
      </div>
    </section>
  )
}

/* ---------- Commander ---------- */

/** Exemple affiché tant que le panier est vide : un plat et un accompagnement de la carte. */
function sampleLines(): ResolvedLine[] {
  const dish = getItem('carpe-braise') ?? MENU[0]
  const side = getItem('attieke')
  return resolve([
    ...(dish ? [{ key: 'a', itemId: dish.id, formatId: hasFormats(dish) ? dish.formats[0].id : undefined, qty: 1 }] : []),
    ...(side ? [{ key: 'b', itemId: side.id, formatId: hasFormats(side) ? side.formats[0].id : undefined, qty: 1 }] : []),
  ])
}

export function HowTo() {
  const { count, open, lines, details } = useCart()
  const preview = count > 0 ? lines : sampleLines()
  const message = buildWhatsAppMessage(preview, count > 0 ? details : { mode: 'livraison', area: 'Mermoz', address: '', name: '', note: '' })

  return (
    <section id="commander" className="howto">
      <div className="wrap howto__grid">
        <div>
          <p className="kicker kicker--light">Commander</p>
          <h2 className="display display--md display--light">
            Votre commande
            <br />
            <em>part sur WhatsApp.</em>
          </h2>
          <p className="howto__lead">
            Choisissez vos plats sur la carte, le message s’écrit tout seul. Le restaurant vous répond pour confirmer le total et le délai.
          </p>
          <div className="howto__cta">
            {count > 0 ? (
              <button type="button" className="btn btn--wa" onClick={open}>
                <IconWhatsApp /> Finaliser ma commande
              </button>
            ) : (
              <a className="btn btn--light" href="#carte">
                Composer ma commande
              </a>
            )}
            <a className="link-light" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
              ou écrire au {RESTAURANT.whatsappDisplay}
            </a>
          </div>
        </div>

        <motion.figure
          className="chat"
          initial={{ opacity: 0, y: 40, rotate: 2 }}
          whileInView={{ opacity: 1, y: 0, rotate: 0 }}
          viewport={{ once: true, margin: '-10%' }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        >
          <figcaption className="chat__head">
            <span className="chat__avatar" aria-hidden>
              <IconWhatsApp width={18} height={18} />
            </span>
            <span>
              <b>{RESTAURANT.name}</b>
              <small>{count > 0 ? 'Votre commande' : 'Exemple de message'}</small>
            </span>
          </figcaption>
          <p className="chat__bubble">{message.replace(/ ([:;!?])/g, '\u00a0$1')}</p>
        </motion.figure>
      </div>
    </section>
  )
}

/* ---------- Livraison, retrait, traiteur ---------- */

const TRAITEUR_TEXT = `Bonjour ${RESTAURANT.name}, je souhaite un devis traiteur.\nÉvénement : \nDate : \nNombre de personnes : \nNom : `

export function Visit() {
  const { count, open } = useCart()
  return (
    <section id="venir" className="visit">
      <div className="wrap visit__grid">
        <div>
          <p className="kicker">Livraison & retrait</p>
          <h2 className="display display--md">
            Livré chez vous,
            <br />
            <em>ou prêt à emporter.</em>
          </h2>
          <p className="lead">
            Pas de service sur place : on vous livre, ou vous passez récupérer votre commande à Mermoz. Pour vos événements, le restaurant fait aussi traiteur.
          </p>
          <div className="visit__ctas">
            {count > 0 ? (
              <button type="button" className="btn btn--wa" onClick={open}>
                <IconWhatsApp /> Finaliser ma commande
              </button>
            ) : (
              <a className="btn btn--wa" href="#carte">
                <IconBag /> Composer ma commande
              </a>
            )}
            <a className="btn btn--ghost" href={whatsappUrl(TRAITEUR_TEXT)} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> Demande traiteur
            </a>
            <a className="btn btn--ghost" href={RESTAURANT.phoneHref}>
              <IconPhone /> {RESTAURANT.phoneDisplay}
            </a>
          </div>
        </div>

        <dl className="infos">
          <div>
            <dt>Retrait sur place</dt>
            <dd>
              <a href={RESTAURANT.mapsUrl} target="_blank" rel="noopener noreferrer" className="infos__map">
                <IconPin /> {RESTAURANT.address}
                <br />
                {RESTAURANT.city}
              </a>
            </dd>
          </div>
          <div>
            <dt>Commandes WhatsApp</dt>
            <dd>
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
                {RESTAURANT.whatsappDisplay}
              </a>
            </dd>
          </div>
          <div>
            <dt>Téléphone</dt>
            <dd>
              <a href={RESTAURANT.phoneHref}>{RESTAURANT.phoneDisplay}</a>
            </dd>
          </div>
          {isConfigured(RESTAURANT.hours) && (
            <div>
              <dt>Horaires</dt>
              <dd>{RESTAURANT.hours}</dd>
            </div>
          )}
        </dl>
      </div>
    </section>
  )
}

/* ---------- Pied de page ---------- */

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <p className="footer__giant" aria-hidden>
          Le goût du moment
        </p>
        <div className="footer__row">
          <Wordmark compact />
          <p>
            {RESTAURANT.kind} · {RESTAURANT.services}
            <br />
            {RESTAURANT.address}, {RESTAURANT.city}
          </p>
          <p>
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
              WhatsApp {RESTAURANT.whatsappDisplay}
            </a>
            <br />
            <a href={RESTAURANT.phoneHref}>Tél. {RESTAURANT.phoneDisplay}</a>
          </p>
        </div>
        <p className="footer__legal">
          © {new Date().getFullYear()} {RESTAURANT.name}
        </p>
      </div>
    </footer>
  )
}
