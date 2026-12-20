import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { OTHER_AREA, PICKUP_LABEL, buildWhatsAppMessage, missingForDelivery, useCart, type ResolvedLine } from '../cart/cart'
import { AreaPicker } from './AreaPicker'
import { ORDER_ANCHOR, goToOrder } from './order'
import { CATEGORIES, formatPrice, getItem, hasFormats, type MenuItem } from '../data/menu'
import { RESTAURANT, whatsappUrl } from '../config'
import { FormatChips } from './AddControl'
import { IconArrowDown, IconArrowRight, IconBag, IconClose, IconMinus, IconPin, IconPlus, IconTrash, IconWhatsApp } from './Icons'

/* ---------- Bouton flottant ---------- */

export function CartButton() {
  const { count, total, open, isOpen, lastAdded } = useCart()
  return (
    <AnimatePresence>
      {count > 0 && !isOpen && (
        <motion.button
          type="button"
          className="cart-fab"
          onClick={open}
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          aria-label={`Ma commande : ${count} article${count > 1 ? 's' : ''}, ${formatPrice(total)}`}
        >
          {lastAdded && <span key={`ping-${lastAdded.at}`} className="cart-fab__ping" aria-hidden />}
          <motion.span key={`icon-${lastAdded?.at ?? 0}`} className="cart-fab__icon" initial={{ scale: 1.5, rotate: -12 }} animate={{ scale: 1, rotate: 0 }}>
            <IconBag />
          </motion.span>
          <span className="cart-fab__label">
            Ma commande<span className="cart-fab__dot">·</span>
            <span className="cart-fab__count">{count}</span>
            <span className="cart-fab__dot">·</span>
            <b>{formatPrice(total)}</b>
          </span>
          <span className="cart-fab__go">
            Finaliser <IconArrowRight width={16} height={16} />
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

/* ---------- Contact WhatsApp (une question, sans commander) ---------- */

const CONTACT_TEXT = `Bonjour ${RESTAURANT.name}, `

/**
 * Pastille WhatsApp en bas à droite, toujours affichée (sauf sous le tiroir de commande).
 * Elle se place au-dessus du bouton « Ma commande » quand il est là ; dans le hero,
 * les flèches et le bouton Commander lui laissent la place.
 */
export function ContactButton() {
  const { count, isOpen } = useCart()
  return (
    <AnimatePresence>
      {!isOpen && (
        <motion.a
          className={`wa-fab${count > 0 ? ' is-raised' : ''}`}
          href={whatsappUrl(CONTACT_TEXT)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Une question ? Écrire au restaurant sur WhatsApp (${RESTAURANT.whatsappDisplay})`}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        >
          <IconWhatsApp width={28} height={28} />
          <span className="wa-fab__tip" aria-hidden>
            Une question ?
          </span>
        </motion.a>
      )}
    </AnimatePresence>
  )
}

/* ---------- Suggestion d'accompagnement ---------- */

export function SideSuggestion() {
  const { lastAdded, dismissLastAdded, add, isOpen } = useCart()
  const item = lastAdded ? getItem(lastAdded.itemId) : undefined
  const category = item && CATEGORIES.find((c) => c.id === item.category)
  const sides = (category?.suggestedSides ?? []).map((id) => getItem(id)).filter((s): s is MenuItem => !!s)
  const visible = !!item && sides.length > 0 && !isOpen
  const [picked, setPicked] = useState<string[]>([])

  useEffect(() => {
    setPicked([])
    if (!lastAdded) return
    const t = setTimeout(dismissLastAdded, 9000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAdded?.at])

  // Les accompagnements à plusieurs formats (riz) sont proposés format par format.
  type Option = { key: string; id: string; formatId?: string; label: string; price: number }
  const options = sides.flatMap((s): Option[] =>
    hasFormats(s)
      ? s.formats.map((fm) => ({ key: `${s.id}::${fm.id}`, id: s.id, formatId: fm.id, label: fm.label ? `${s.name} · ${fm.label}` : s.name, price: fm.price }))
      : [{ key: s.id, id: s.id, formatId: undefined, label: s.name, price: s.price }],
  )

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key={lastAdded!.at}
          className="suggest"
          role="status"
          initial={{ y: 40, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 30, opacity: 0, transition: { duration: 0.2 } }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        >
          <div className="suggest__head">
            <p>
              <b>{item!.name}</b> ajouté. <span>Avec quoi ?</span>
            </p>
            <button type="button" className="icon-btn" onClick={dismissLastAdded} aria-label="Fermer la suggestion">
              <IconClose />
            </button>
          </div>
          <div className="suggest__chips">
            {options.map((o) => {
              const done = picked.includes(o.key)
              return (
                <button
                  key={o.key}
                  type="button"
                  className={`chip chip--side${done ? ' is-done' : ''}`}
                  onClick={() => {
                    add(o.id, o.formatId, { quiet: true })
                    setPicked((p) => [...p, o.key])
                  }}
                >
                  <span className="chip__label">{done ? '✓ ' : '+ '}{o.label}</span>
                  <span className="chip__price">{formatPrice(o.price)}</span>
                </button>
              )
            })}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

/* ---------- Tiroir ---------- */

export function CartDrawer() {
  const cart = useCart()
  const { isOpen, close, lines, details, setDetails, total, count, delivery, grandTotal } = cart
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const areaRef = useRef<HTMLInputElement>(null)
  const addressRef = useRef<HTMLInputElement>(null)
  const [hiddenBelow, setHiddenBelow] = useState(0)
  const [showMissing, setShowMissing] = useState(false)
  const [isDesktop, setDesktop] = useState(() => matchMedia('(min-width: 860px)').matches)

  useEffect(() => {
    const mq = matchMedia('(min-width: 860px)')
    const on = () => setDesktop(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  /* Lignes cachées sous le pli de la liste */
  const measure = useCallback(() => {
    const el = list.current
    if (!el) return
    const limit = el.scrollTop + el.clientHeight - 8
    let n = 0
    el.querySelectorAll<HTMLElement>(':scope > li').forEach((li) => {
      if (li.offsetTop + li.offsetHeight / 2 > limit) n++
    })
    setHiddenBelow(n)
  }, [])

  useLayoutEffect(() => {
    if (!isOpen) return
    measure()
    const el = list.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isOpen, lines.length, measure])

  /* Échap, verrou du défilement, focus */
  useEffect(() => {
    if (!isOpen) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'Tab' && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('button, a[href], input, textarea, [tabindex]:not([tabindex="-1"])')
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    document.documentElement.classList.add('is-locked')
    setTimeout(() => panel.current?.querySelector<HTMLElement>('.drawer__close')?.focus(), 50)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.classList.remove('is-locked')
      prev?.focus?.()
    }
  }, [isOpen, close])

  const message = buildWhatsAppMessage(lines, details)
  const missing = missingForDelivery(details)

  const onSend = (e: React.MouseEvent) => {
    if (lines.length === 0) {
      e.preventDefault()
      return
    }
    if (missing) {
      e.preventDefault()
      setShowMissing(true)
      ;(missing === 'area' ? areaRef : addressRef).current?.focus()
    }
  }

  const sheet = isDesktop
    ? { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } }
    : { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="drawer-root">
          <motion.div className="drawer__scrim" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            ref={panel}
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            {...sheet}
            transition={{ type: 'spring', stiffness: 340, damping: 36 }}
          >
            {/* En-tête fixe */}
            <header className="drawer__head">
              {!isDesktop && <span className="drawer__grip" aria-hidden />}
              <div>
                <h2 id="drawer-title">Ma commande</h2>
                <p>
                  {count} article{count > 1 ? 's' : ''}
                </p>
              </div>
              <button type="button" className="icon-btn drawer__close" onClick={close} aria-label="Fermer ma commande">
                <IconClose />
              </button>
            </header>

            {/* Seule la liste défile */}
            <div className="drawer__body">
              {lines.length === 0 ? (
                <div className="drawer__empty">
                  <p>Votre commande est vide.</p>
                  <a
                    href={`#${ORDER_ANCHOR}`}
                    className="btn btn--ghost"
                    onClick={(e) => {
                      e.preventDefault()
                      close()
                      // Le défilement est verrouillé tant que le tiroir est ouvert.
                      setTimeout(goToOrder, 60)
                    }}
                  >
                    Choisir des plats
                  </a>
                </div>
              ) : (
                <ul className="drawer__list" ref={list} onScroll={measure}>
                  <AnimatePresence initial={false}>
                    {lines.map((line) => (
                      <CartRow key={line.key} line={line} />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
              <div className={`drawer__fade${hiddenBelow > 0 ? ' is-on' : ''}`} aria-hidden />
              <AnimatePresence>
                {hiddenBelow > 0 && (
                  <motion.button
                    type="button"
                    className="drawer__more"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    onClick={() => list.current?.scrollBy({ top: list.current.clientHeight * 0.8, behavior: 'smooth' })}
                  >
                    <IconArrowDown width={14} height={14} /> {hiddenBelow} autre{hiddenBelow > 1 ? 's' : ''} article{hiddenBelow > 1 ? 's' : ''}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* Pied fixe : détails + total + envoi */}
            <footer className="drawer__foot">
              <div className="seg" role="radiogroup" aria-label="Type de commande">
                {(['livraison', 'emporter'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={details.mode === m}
                    onClick={() => {
                      setDetails({ mode: m })
                      setShowMissing(false)
                    }}
                  >
                    {m === 'livraison' ? 'Livraison' : PICKUP_LABEL}
                  </button>
                ))}
                <span className={`seg__thumb${details.mode === 'emporter' ? ' is-right' : ''}`} aria-hidden />
              </div>

              {details.mode === 'livraison' ? (
                <div className="fields">
                  {/* Pas de <label> autour : un clic sur une option redonnerait le focus au champ et rouvrirait la liste. */}
                  <div className={`field${showMissing && missing === 'area' ? ' has-error' : ''}`}>
                    <span id="area-label">Quartier de livraison</span>
                    <AreaPicker
                      ref={areaRef}
                      labelledBy="area-label"
                      value={details.area}
                      onChange={(area) => setDetails({ area })}
                      invalid={showMissing && missing === 'area'}
                    />
                  </div>
                  <label className={`field${showMissing && missing === 'address' ? ' has-error' : ''}`}>
                    <span>{details.area === OTHER_AREA ? 'Adresse de livraison (quartier, rue, repère)' : 'Adresse de livraison'}</span>
                    <input
                      ref={addressRef}
                      value={details.address}
                      onChange={(e) => setDetails({ address: e.target.value })}
                      placeholder={details.area === OTHER_AREA ? 'Votre quartier, rue, repère' : 'Rue, villa, repère (ex. près de la pharmacie)'}
                      autoComplete="street-address"
                      aria-invalid={showMissing && missing === 'address'}
                    />
                  </label>
                </div>
              ) : (
                <p className="pickup">
                  <IconPin width={18} height={18} />
                  <span>
                    À récupérer au restaurant : <b>{RESTAURANT.address}</b>
                  </span>
                </p>
              )}

              <div className="sum">
                {details.mode === 'livraison' && (
                  <>
                    <div className="sum__row">
                      <span>Commande</span>
                      <span>{formatPrice(total)}</span>
                    </div>
                    <div className="sum__row">
                      <span>
                        Livraison
                        {delivery.area && <small> · {delivery.area.name}, {delivery.area.zone}</small>}
                      </span>
                      <span className={delivery.fee === null ? 'sum__pending' : undefined}>
                        {delivery.fee !== null ? formatPrice(delivery.fee) : delivery.other ? 'à confirmer' : 'choisir le quartier'}
                      </span>
                    </div>
                  </>
                )}
                <div className="drawer__total">
                  <span>{details.mode === 'livraison' && delivery.fee === null ? 'Total hors livraison' : 'Total estimé'}</span>
                  <motion.b key={grandTotal} initial={{ y: -6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }}>
                    {formatPrice(grandTotal)}
                  </motion.b>
                </div>
              </div>

              <a
                className={`btn btn--wa btn--block${lines.length === 0 ? ' is-disabled' : ''}`}
                href={lines.length ? whatsappUrl(message) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onSend}
                aria-disabled={lines.length === 0}
              >
                <IconWhatsApp /> Envoyer ma commande sur WhatsApp
              </a>
              <p className="drawer__legal">Prix et frais de livraison indicatifs : le restaurant confirme sur WhatsApp. Pas de paiement en ligne.</p>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

function CartRow({ line }: { line: ResolvedLine }) {
  const { setQty, setFormat, remove } = useCart()
  const { item } = line
  return (
    <motion.li
      layout
      className="line"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
    >
      <div className="line__inner">
        <Thumb item={item} />
        <div className="line__main">
          <div className="line__top">
            <p className="line__name">
              {item.name}
            </p>
            <button type="button" className="icon-btn icon-btn--sm" onClick={() => remove(line.key)} aria-label={`Supprimer ${item.name}`}>
              <IconTrash width={16} height={16} />
            </button>
          </div>
          {hasFormats(item) && <FormatChips item={item} value={line.formatId} onChange={(id) => setFormat(line.key, id)} size="sm" />}
          <div className="line__bottom">
            <div className="stepper" aria-label={`Quantité de ${item.name}`}>
              <button type="button" onClick={() => setQty(line.key, line.qty - 1)} aria-label="Retirer un">
                <IconMinus width={16} height={16} />
              </button>
              <output aria-live="polite">{line.qty}</output>
              <button type="button" onClick={() => setQty(line.key, line.qty + 1)} aria-label="Ajouter un">
                <IconPlus width={16} height={16} />
              </button>
            </div>
            <b className="line__price">{formatPrice(line.subtotal)}</b>
          </div>
        </div>
      </div>
    </motion.li>
  )
}

const MONO: Record<string, string> = { braises: '#4a2617', fritures: '#d48a22', sauces: '#34481f', accompagnements: '#a8742a', jus: '#6e0f33' }

export function Thumb({ item }: { item: MenuItem }) {
  if (item.image) {
    return (
      <span className={`thumb${item.image.kind === 'photo' ? ' thumb--photo' : ''}`}>
        <img src={item.image.src} alt="" loading="lazy" />
      </span>
    )
  }
  return (
    <span className="thumb thumb--mono" style={{ background: MONO[item.category] }} aria-hidden>
      {item.name.charAt(0)}
    </span>
  )
}
