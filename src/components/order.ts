/**
 * « Commander » : amène le visiteur directement sur les plats (le guide en 3 étapes
 * et le premier bouton « Ajouter » visibles), puis signale à la carte de montrer quoi toucher.
 */

/** Ancre du guide en 3 étapes, juste au-dessus des onglets de la carte. */
export const ORDER_ANCHOR = 'commande-etapes'
/** Événement écouté par la carte pour mettre en évidence le premier bouton « Ajouter ». */
export const ORDER_EVENT = 'lpb:commander'

/** Hauteur réservée en bas de l'écran aux boutons flottants. */
const FLOATING_ZONE = 86

export function goToOrder(e?: { preventDefault: () => void }) {
  e?.preventDefault()
  const guide = document.getElementById(ORDER_ANCHOR)
  if (!guide) return
  const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 72
  let y = guide.getBoundingClientRect().top + window.scrollY - header - 12
  // Sur un petit écran, on descend un peu plus pour que le premier bouton « Ajouter » soit à l'écran,
  // au-dessus de la bande du bas où flottent les boutons « Ma commande » et WhatsApp.
  const add = document.querySelector('[data-first-add]')
  if (add) y = Math.max(y, add.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + FLOATING_ZONE)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' })
  window.dispatchEvent(new Event(ORDER_EVENT))
}
