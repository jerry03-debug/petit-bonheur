/**
 * Informations du restaurant. Ne rien inventer : tout ce qui n'est pas confirmé
 * reste entre crochets et n'est pas affiché sur le site tant qu'il n'est pas rempli.
 */
export const RESTAURANT = {
  name: 'Le Petit Bonheur',
  kind: 'Restaurant ivoirien',
  services: 'Livraison · À récupérer sur place · Traiteur',
  tagline: 'Le goût du moment',
  address: 'Mermoz, derrière l’école IAM',
  city: 'Dakar, Sénégal',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent('Mermoz école IAM Dakar'),

  /** Numéro provisoire, à remplacer par celui du restaurant. */
  whatsappNumber: '221762850162',
  whatsappDisplay: '+221 76 285 01 62',
  phoneHref: 'tel:+221338597333',
  phoneDisplay: '+221 33 859 73 33',

  /** Horaires d'ouverture : à remplacer. Tant que la valeur commence par « [ », rien n'est affiché. */
  hours: '[HORAIRES À CONFIRMER]',

  /**
   * Logo : déposer le fichier fourni dans /public (ex. /public/logo.png) et indiquer son chemin ici.
   * Tant que la valeur est null, le site affiche le nom en toutes lettres.
   */
  logo: null as string | null,
} as const

/** Les plats sont servis sans accompagnement. [À CONFIRMER] */
export const SIDES_SOLD_SEPARATELY = true

export const isConfigured = (value: string) => !value.trim().startsWith('[')

export const whatsappUrl = (text?: string) =>
  `https://wa.me/${RESTAURANT.whatsappNumber}` + (text ? `?text=${encodeURIComponent(text)}` : '')
