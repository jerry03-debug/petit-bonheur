/** Scènes du carrousel d'accueil : un plat de la carte (sa photo vient de l'interface de gestion), un mot géant, une couleur. */

export interface Deco {
  src: string
  /** Position finale, en % de la scène. */
  x: number
  y: number
  /** Largeur, en vmin. */
  size: number
  rotate: number
  /** 0 = arrière-plan net, 1 = proche, 2 = premier plan flou (profondeur de champ). */
  depth: 0 | 1 | 2
  /** x / y désignent le centre de l'image (par défaut : son coin haut gauche). */
  centered?: boolean
}

export interface HeroSlide {
  /** Plat de la carte : sa photo et son nom (le mot géant) viennent de la carte. */
  itemId: string
  /** Largeur du plat, en vmin. */
  width: number
  bg: string
  ink: string
  /** Ton du fond : règle la couleur des textes et boutons. */
  tone: 'dark' | 'light'
  deco: Deco[]
}

const D = '/img/deco/'

export const HERO_SLIDES: HeroSlide[] = [
  {
    itemId: 'carpe-braise',
    width: 60,
    bg: '#4a2617',
    ink: '#f6c79a',
    tone: 'dark',
    deco: [
      { src: D + 'citron-vert.webp', x: 14, y: 22, size: 13, rotate: -18, depth: 1 },
      { src: D + 'piment-long.webp', x: 82, y: 18, size: 5, rotate: 38, depth: 0 },
      { src: D + 'piment-rond.webp', x: 88, y: 64, size: 9, rotate: 12, depth: 1 },
      { src: D + 'piment-long.webp', x: 8, y: 70, size: 7, rotate: -52, depth: 2 },
      { src: D + 'piment-long.webp', x: 70, y: 84, size: 20, rotate: -8, depth: 2 },
    ],
  },
  {
    itemId: 'garba',
    width: 64,
    bg: '#d48a22',
    ink: '#ffe6b8',
    tone: 'light',
    deco: [
      { src: D + 'citron-vert.webp', x: 84, y: 24, size: 15, rotate: 24, depth: 2 },
      { src: D + 'piment-long.webp', x: 12, y: 26, size: 5, rotate: -30, depth: 0 },
      { src: D + 'piment-long.webp', x: 20, y: 78, size: 7, rotate: 64, depth: 1 },
      { src: D + 'citron-entier.webp', x: 10, y: 52, size: 8, rotate: -40, depth: 0 },
      { src: D + 'piment-long.webp', x: 90, y: 74, size: 6, rotate: -22, depth: 1 },
    ],
  },
  {
    itemId: 'poulet-braise',
    width: 64,
    bg: '#211a15',
    ink: '#ead8c2',
    tone: 'dark',
    deco: [
      { src: D + 'citrons.webp', x: 84, y: 30, size: 16, rotate: 10, depth: 1 },
      { src: D + 'piment-long.webp', x: 14, y: 24, size: 18, rotate: 32, depth: 0 },
      { src: D + 'citron-vert.webp', x: 14, y: 76, size: 12, rotate: -12, depth: 2 },
      { src: D + 'piment-long.webp', x: 76, y: 82, size: 5, rotate: -70, depth: 0 },
    ],
  },
  {
    itemId: 'gambas-braise',
    width: 62,
    bg: '#c9472c',
    ink: '#ffd2bf',
    tone: 'dark',
    deco: [
      { src: D + 'citron-vert.webp', x: 18, y: 26, size: 12, rotate: 16, depth: 1 },
      { src: D + 'piment-rond.webp', x: 86, y: 22, size: 8, rotate: -20, depth: 0 },
      { src: D + 'piment-long.webp', x: 90, y: 70, size: 7, rotate: 28, depth: 2 },
      { src: D + 'piment-long.webp', x: 10, y: 74, size: 6, rotate: -64, depth: 1 },
    ],
  },
  {
    itemId: 'sauce-gombo',
    width: 64,
    bg: '#34481f',
    ink: '#e2edc0',
    tone: 'dark',
    deco: [
      { src: D + 'citrons.webp', x: 16, y: 30, size: 15, rotate: -14, depth: 1 },
      { src: D + 'piment-rond.webp', x: 86, y: 26, size: 8, rotate: 18, depth: 0 },
      { src: D + 'piment-long.webp', x: 82, y: 80, size: 18, rotate: -24, depth: 2 },
      { src: D + 'piment-long.webp', x: 10, y: 80, size: 6, rotate: 40, depth: 0 },
    ],
  },
  {
    itemId: 'bissap',
    width: 40,
    bg: '#6e0f33',
    ink: '#ffbfd6',
    tone: 'dark',
    // Fraîcheur : éclaboussure rouge derrière le verre, glaçons et menthe autour.
    deco: [
      { src: D + 'eclaboussure.webp', x: 50, y: 72, size: 96, rotate: 0, depth: 0, centered: true },
      { src: D + 'gouttes.webp', x: 76, y: 18, size: 20, rotate: 8, depth: 0 },
      { src: D + 'menthe-brin.webp', x: 8, y: 22, size: 20, rotate: -12, depth: 1 },
      { src: D + 'glacon.webp', x: 24, y: 52, size: 11, rotate: -14, depth: 1 },
      { src: D + 'glacon.webp', x: 82, y: 60, size: 13, rotate: 24, depth: 1 },
      { src: D + 'menthe-feuille.webp', x: 84, y: 34, size: 11, rotate: 38, depth: 0 },
      { src: D + 'menthe-feuille.webp', x: 66, y: 80, size: 15, rotate: -150, depth: 2 },
      { src: D + 'glacon.webp', x: 10, y: 74, size: 17, rotate: 40, depth: 2 },
    ],
  },
]
