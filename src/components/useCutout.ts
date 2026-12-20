import { useEffect, useState } from 'react'

/** Résultat par adresse d'image : chaque photo n'est analysée qu'une fois. */
const known = new Map<string, boolean>()

/**
 * Vrai si la photo est détourée (coins transparents) : elle s'affiche alors en entier,
 * posée sur un fond, au lieu d'être recadrée comme une photo classique.
 */
export function useCutout(src?: string) {
  const [cutout, setCutout] = useState(() => (src ? (known.get(src) ?? false) : false))
  useEffect(() => {
    if (!src) return setCutout(false)
    if (known.has(src)) return setCutout(known.get(src)!)
    setCutout(false)
    let live = true
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 16
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, 16, 16)
        const { data } = ctx.getImageData(0, 0, 16, 16)
        const result = [0, 15, 16 * 15, 16 * 16 - 1].some((i) => data[i * 4 + 3] < 200)
        known.set(src, result)
        if (live) setCutout(result)
      } catch {
        /* image d'un autre domaine sans autorisation : affichée comme une photo */
      }
    }
    img.src = src
    return () => {
      live = false
    }
  }, [src])
  return cutout
}

/** Suit une requête média (ex. « (max-width: 760px) »). */
export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}
