import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { formatPrice, hasFormats, priceOf, type MenuItem } from '../data/menu'
import { useCart } from '../cart/cart'
import { IconCheck, IconPlus } from './Icons'

/** Puces de format (Petit / Moyen / Grand…) avec prix. */
export function FormatChips({
  item,
  value,
  onChange,
  size = 'md',
}: {
  item: MenuItem
  value?: string
  onChange: (id: string) => void
  size?: 'sm' | 'md'
}) {
  if (!hasFormats(item)) return null
  return (
    <div className={`chips chips--${size}`} role="radiogroup" aria-label={`Format pour ${item.name}`}>
      {item.formats.map((fm) => (
        <button
          key={fm.id}
          type="button"
          role="radio"
          aria-checked={value === fm.id}
          className="chip"
          onClick={() => onChange(fm.id)}
        >
          {fm.label && <span className="chip__label">{fm.label}</span>}
          <span className="chip__price">{formatPrice(fm.price)}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * Un bouton par format, avec son prix : un tap ajoute directement à la commande.
 * La pastille indique combien de ce format est déjà dans la commande.
 */
export function QuickAdd({ item }: { item: MenuItem }) {
  const { add, lines } = useCart()
  const [flash, setFlash] = useState<string | null>(null)

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 900)
    return () => clearTimeout(t)
  }, [flash])

  const options = hasFormats(item)
    ? item.formats.map((fm) => ({ formatId: fm.id as string | undefined, label: fm.label, price: fm.price }))
    : [{ formatId: undefined, label: undefined, price: priceOf(item) }]

  return (
    <div className="buy-row">
      {options.map((o) => {
        const key = o.formatId ?? '_'
        const qty = lines.find((l) => l.itemId === item.id && l.formatId === o.formatId)?.qty ?? 0
        const on = flash === key
        return (
          <button
            key={key}
            type="button"
            className={`buy${on ? ' is-flash' : ''}${qty ? ' is-in' : ''}`}
            onClick={() => {
              add(item.id, o.formatId)
              setFlash(key)
            }}
            aria-label={`Ajouter ${item.name}${o.label ? `, ${o.label}` : ''}, ${formatPrice(o.price)}${qty ? ` (déjà ${qty} dans la commande)` : ''}`}
          >
            {o.label && <span className="buy__label">{o.label}</span>}
            <span className="buy__price">{formatPrice(o.price)}</span>
            <span className="buy__icon" aria-hidden>
              <AnimatePresence mode="popLayout" initial={false}>
                {on ? (
                  <motion.span key="ok" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
                    <IconCheck />
                  </motion.span>
                ) : (
                  <motion.span key="add" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
                    <IconPlus />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            {qty > 0 && (
              <motion.span key={qty} className="buy__qty" aria-hidden initial={{ scale: 0.5 }} animate={{ scale: 1 }}>
                {qty}
              </motion.span>
            )}
          </button>
        )
      })}
    </div>
  )
}
