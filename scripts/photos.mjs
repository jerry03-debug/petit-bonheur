// Liste des photos de plats : lesquelles sont déjà là, lesquelles manquent.
// Usage : npm run photos
import { readFileSync, readdirSync } from 'node:fs'

const carte = JSON.parse(readFileSync(new URL('../src/data/carte.json', import.meta.url), 'utf8'))
const dir = new URL('../src/assets/plats/', import.meta.url)
const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
const have = new Map(files.map((f) => [f.replace(/\.[^.]+$/, '').toLowerCase(), f]))

let missing = 0
const groups = [...carte.categories, { titre: 'Accompagnements', plats: carte.accompagnements }]
for (const cat of groups) {
  console.log(`\n${cat.titre.toUpperCase()}`)
  for (const p of cat.plats) {
    const f = have.get(p.id)
    if (f) console.log(`  ✓ ${p.nom.padEnd(30)} ${f}`)
    else {
      missing++
      console.log(`  · ${p.nom.padEnd(30)} → src/assets/plats/${p.id}.jpg${p.illustration ? '   (illustration provisoire)' : ''}`)
    }
  }
}
const ids = new Set(groups.flatMap((c) => c.plats.map((p) => p.id)))
const orphans = [...have.keys()].filter((id) => !ids.has(id))
if (orphans.length) console.log(`\n⚠ Fichiers sans plat correspondant : ${orphans.map((id) => have.get(id)).join(', ')}`)
console.log(`\n${ids.size - missing}/${ids.size} plats ont leur photo.\n`)
