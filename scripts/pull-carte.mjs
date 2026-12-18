// Récupère la carte en ligne (celle modifiée par le propriétaire) dans src/data/carte.json,
// pour que la carte livrée avec le site reste à jour avant un nouveau déploiement.
// Usage : npm run carte:recuperer -- https://votre-site.vercel.app
import { writeFileSync } from 'node:fs'

const site = (process.argv[2] ?? '').replace(/\/$/, '')
if (!/^https?:\/\//.test(site)) {
  console.error('Indiquez l’adresse du site, ex. : npm run carte:recuperer -- https://votre-site.vercel.app')
  process.exit(1)
}
const res = await fetch(`${site}/api/menu`, { cache: 'no-store' })
if (!res.ok) throw new Error(`Réponse ${res.status}`)
const { carte } = await res.json()
if (!carte) {
  console.log('Rien n’a encore été enregistré en ligne : src/data/carte.json est déjà à jour.')
  process.exit(0)
}
if (!Array.isArray(carte.categories) || !Array.isArray(carte.accompagnements)) throw new Error('Carte inattendue.')
writeFileSync(new URL('../src/data/carte.json', import.meta.url), JSON.stringify(carte, null, 2) + '\n')
console.log('src/data/carte.json mis à jour depuis', site)
console.log('Note : les photos ajoutées en ligne restent en ligne (Vercel Blob) ; elles ne sont pas copiées dans le projet.')
