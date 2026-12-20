import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { HERO_SLIDES, type Deco } from '../data/hero'
import { RESTAURANT } from '../config'
import { getItem } from '../data/menu'
import { IconArrowLeft, IconArrowRight, IconBag } from './Icons'

const N = HERO_SLIDES.length
const TRACK = [...HERO_SLIDES, ...HERO_SLIDES]

/** Les noms longs sont réduits pour rester lisibles d'un bord à l'autre. */
const wordSize = (name: string) => `${Math.min(1, 7 / Math.max(name.length, 1))}em`
const EASE = [0.76, 0, 0.24, 1] as const
const DURATION = 1.15
/** Pause entre deux balayages (3 s), plus la durée du balayage lui-même. */
const AUTOPLAY_MS = 3000 + DURATION * 1000

export function Hero() {
  const reduce = useReducedMotion()
  const [pos, setPos] = useState(0) // index dans la piste doublée (boucle infinie)
  const [dir, setDir] = useState<1 | -1>(1)
  const [paused, setPaused] = useState(false)
  const busy = useRef(false)
  const active = pos % N
  const slide = HERO_SLIDES[active]
  const image = getItem(slide.itemId)?.image?.src
  const names = TRACK.map((s) => getItem(s.itemId)?.name ?? '')
  const namesKey = names.join('|')

  /* ---------- Piste des mots géants ---------- */
  const viewport = useRef<HTMLDivElement>(null)
  const words = useRef<(HTMLSpanElement | null)[]>([])
  const x = useMotionValue(0)

  const targetFor = useCallback((p: number) => {
    const el = words.current[p]
    const vp = viewport.current
    if (!el || !vp) return 0
    return vp.clientWidth / 2 - (el.offsetLeft + el.offsetWidth / 2)
  }, [])

  useLayoutEffect(() => {
    const sync = () => x.set(targetFor(pos))
    sync()
    window.addEventListener('resize', sync)
    document.fonts?.ready.then(sync)
    return () => window.removeEventListener('resize', sync)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Un nom modifié dans la carte change la largeur des mots : on recentre.
  useLayoutEffect(() => {
    if (!busy.current) x.set(targetFor(pos))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [namesKey])

  const go = useCallback(
    (step: 1 | -1) => {
      if (busy.current) return
      busy.current = true
      let from = pos
      if (step < 0 && pos === 0) {
        from = N
        x.set(targetFor(from))
      }
      const to = from + step
      setDir(step)
      setPos(to)
      const done = () => {
        if (to >= N) {
          x.set(targetFor(to - N))
          setPos(to - N)
        }
        busy.current = false
      }
      if (reduce) {
        x.set(targetFor(to))
        done()
      } else {
        animate(x, targetFor(to), { duration: DURATION, ease: EASE }).then(done)
      }
    },
    [pos, reduce, targetFor, x],
  )

  /* ---------- Lecture automatique ---------- */
  useEffect(() => {
    if (paused || reduce) return
    const t = setTimeout(() => {
      if (document.visibilityState === 'visible') go(1)
    }, AUTOPLAY_MS)
    return () => clearTimeout(t)
  }, [pos, paused, reduce, go])

  /* ---------- Clavier ---------- */
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1)
    if (e.key === 'ArrowLeft') go(-1)
  }

  /* ---------- Parallaxe au pointeur ---------- */
  const mx = useSpring(0, { stiffness: 60, damping: 18 })
  const my = useSpring(0, { stiffness: 60, damping: 18 })
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 2)
    my.set(((e.clientY - r.top) / r.height - 0.5) * 2)
  }
  const dishX = useTransform(mx, (v) => v * -10)
  const dishY = useTransform(my, (v) => v * -8)

  /* ---------- Balayage tactile ---------- */
  const touchStart = useRef<number | null>(null)

  const tone = slide.tone
  useEffect(() => {
    document.documentElement.dataset.heroTone = tone
  }, [tone])

  return (
    <section
      id="accueil"
      className={`hero hero--${tone}`}
      aria-roledescription="carrousel"
      aria-label="Nos plats à la une"
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
      onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStart.current === null) return
        const dx = e.changedTouches[0].clientX - touchStart.current
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        touchStart.current = null
      }}
      style={{ ['--ink' as string]: slide.ink }}
    >
      <h1 className="sr-only">
        {RESTAURANT.name}, {RESTAURANT.kind.toLowerCase()} à Mermoz, Dakar. {RESTAURANT.tagline}.
      </h1>

      {/* Fond coloré + lumière de studio */}
      <motion.div
        className="hero__bg"
        initial={false}
        animate={{ backgroundColor: slide.bg }}
        transition={{ duration: reduce ? 0 : DURATION, ease: EASE }}
      />
      <div className="hero__light" aria-hidden />
      <div className="hero__grain" aria-hidden />

      {/* Mots géants, derrière le plat */}
      <div className="hero__words" ref={viewport} aria-hidden>
        <motion.div className="hero__track" style={{ x }}>
          {TRACK.map((s, i) => (
            <span key={i} ref={(el) => void (words.current[i] = el)} className="hero__word" style={{ color: s.ink, fontSize: wordSize(names[i]) }}>
              {names[i]}
            </span>
          ))}
        </motion.div>
      </div>

      {/* Ingrédients éparpillés + plat */}
      <div className="hero__stage" aria-hidden>
        <AnimatePresence initial={false} custom={dir}>
          <motion.div key={pos % N} className="hero__scene" custom={dir}>
            {slide.deco
              .filter((d) => d.depth === 0)
              .map((d, i) => (
                <DecoPiece key={`b${i}`} deco={d} index={i} mx={mx} my={my} reduce={!!reduce} />
              ))}

            <motion.div className="hero__dish-wrap" style={{ x: dishX, y: dishY }}>
              <motion.div
                className="hero__dish"
                style={{ ['--w' as string]: `${slide.width}vmin` }}
                custom={dir}
                variants={dishVariants}
                initial={reduce ? 'still' : 'enter'}
                animate="center"
                exit={reduce ? 'stillOut' : 'exit'}
              >
                <div className="hero__shadow" />
                {image && <img src={image} alt="" draggable={false} fetchPriority={pos === 0 ? 'high' : 'auto'} />}
              </motion.div>
            </motion.div>

            {slide.deco
              .filter((d) => d.depth === 1)
              .map((d, i) => (
                <DecoPiece key={`m${i}`} deco={d} index={i + 2} mx={mx} my={my} reduce={!!reduce} />
              ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Contours des mots, devant le plat : le texte « passe derrière » */}
      <div className="hero__words hero__words--outline" aria-hidden>
        <motion.div className="hero__track" style={{ x }}>
          {TRACK.map((s, i) => (
            <span key={i} className="hero__word" style={{ WebkitTextStrokeColor: s.ink, fontSize: wordSize(names[i]) }}>
              {names[i]}
            </span>
          ))}
        </motion.div>
      </div>

      {/* Premier plan flou */}
      <div className="hero__stage hero__stage--front" aria-hidden>
        <AnimatePresence initial={false}>
          <motion.div key={pos % N} className="hero__scene">
            {slide.deco
              .filter((d) => d.depth === 2)
              .map((d, i) => (
                <DecoPiece key={`f${i}`} deco={d} index={i + 4} mx={mx} my={my} reduce={!!reduce} />
              ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Interface */}
      <div className="hero__top">
        <p>
          {RESTAURANT.kind} · {RESTAURANT.services}
          <br />
          <span>Mermoz, Dakar</span>
        </p>
        <p className="hero__tagline">« {RESTAURANT.tagline} »</p>
      </div>

      <div className="hero__ui">
        <a href="#carte" className="hero__cta">
          <span className="hero__cta-icon" aria-hidden>
            <IconBag width={20} height={20} />
          </span>
          Commander
        </a>
        <div className="hero__nav" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
          <span className="hero__count">
            <b>{String(active + 1).padStart(2, '0')}</b> / {String(N).padStart(2, '0')}
          </span>
          <div className="hero__progress" aria-hidden>
            <motion.span
              key={`${pos}-${paused}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: paused || reduce ? 0 : 1 }}
              transition={{ duration: AUTOPLAY_MS / 1000, ease: 'linear' }}
            />
          </div>
          <button type="button" className="round-btn" onClick={() => go(-1)} aria-label="Plat précédent">
            <IconArrowLeft />
          </button>
          <button type="button" className="round-btn round-btn--solid" onClick={() => go(1)} aria-label="Plat suivant">
            <IconArrowRight />
          </button>
        </div>
      </div>

    </section>
  )
}

/* ---------- Plat : entrée / sortie ---------- */

const dishVariants = {
  enter: (d: number) => ({ x: `${d * 60}vw`, y: '6vh', rotate: d * 28, scale: 0.72, opacity: 0 }),
  center: {
    x: 0,
    y: 0,
    rotate: 0,
    scale: 1,
    opacity: 1,
    transition: { duration: DURATION, ease: [0.16, 1, 0.3, 1] as const, delay: 0.08 },
  },
  exit: (d: number) => ({
    x: `${d * -60}vw`,
    y: '-4vh',
    rotate: d * -24,
    scale: 0.78,
    opacity: 0,
    transition: { duration: DURATION * 0.9, ease: EASE },
  }),
  still: { opacity: 0 },
  stillOut: { opacity: 0, transition: { duration: 0.3 } },
}

/* ---------- Ingrédient éparpillé ---------- */

function DecoPiece({ deco, index, mx, my, reduce }: { deco: Deco; index: number; mx: MotionValue<number>; my: MotionValue<number>; reduce: boolean }) {
  const strength = [10, 22, 42][deco.depth]
  const px = useTransform(mx, (v) => v * strength)
  const py = useTransform(my, (v) => v * strength)
  // Éclatement depuis le centre de la scène vers la position finale.
  const fromX = `${(50 - deco.x) * 0.9}vw`
  const fromY = `${(52 - deco.y) * 0.9}vh`
  const blur = deco.depth === 2 ? 'blur(5px)' : deco.depth === 0 ? 'blur(0.6px)' : 'none'

  return (
    <motion.div
      className={`deco deco--d${deco.depth}${deco.centered ? ' deco--centered' : ''}`}
      style={{ left: `${deco.x}%`, top: `${deco.y}%`, width: `${deco.size}vmin`, x: px, y: py }}
    >
      <span className="deco__float" style={{ animationDelay: `${index * -0.9}s`, animationDuration: `${5 + (index % 3)}s` }}>
      <motion.img
        src={deco.src}
        alt=""
        draggable={false}
        style={{ filter: blur }}
        initial={reduce ? { opacity: 0 } : { x: fromX, y: fromY, scale: 0.2, rotate: deco.rotate - 120, opacity: 0 }}
        animate={{
          x: 0,
          y: 0,
          scale: 1,
          rotate: deco.rotate,
          opacity: 1,
          transition: { duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.25 + index * 0.05 },
        }}
        exit={
          reduce
            ? { opacity: 0 }
            : { x: `${(deco.x - 50) * 0.6}vw`, y: `${(deco.y - 50) * 0.6 - 8}vh`, rotate: deco.rotate + 90, scale: 0.6, opacity: 0, transition: { duration: 0.8, ease: EASE } }
        }
      />
      </span>
    </motion.div>
  )
}
