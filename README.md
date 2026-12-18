# Le Petit Bonheur · site vitrine

Restaurant ivoirien à Mermoz, Dakar. Livraison ou à emporter (pas de service sur place). Site vitrine + commande WhatsApp (sans paiement ni compte).

```bash
npm install
npm run dev      # développement
npm run admin    # interface de gestion de la carte → http://localhost:5173/admin
npm run build    # production → dist/
npm run photos   # quelles photos de plats sont là, lesquelles manquent
# mise en ligne : Vercel, à chaque push sur main (voir DEPLOIEMENT.md)
```

## Modifier le contenu

| Quoi | Où |
| --- | --- |
| Plats, prix, photos, accompagnements | interface `npm run admin` (écrit dans `src/data/carte.json`, seule source) |
| Cartes officielles d'origine | `docs/cartes/` (référence, non publiées) |
| Adresse, téléphones, horaires, logo | `src/config.ts` |
| Scènes du carrousel d'accueil | `src/data/hero.ts` |
| Sources des décors du carrousel (CC0 / domaine public, rien à afficher) | `src/data/credits.json` |

- **Horaires** : remplacer `[HORAIRES À CONFIRMER]` dans `src/config.ts` ; ils s'affichent alors automatiquement.
- **Logo** : déposer le fichier dans `public/` et renseigner `logo: '/logo.png'` dans `src/config.ts`.

## Interface de gestion (`npm run admin`)

- En local, sans mot de passe, elle écrit directement dans le projet.
- Par catégorie : nom, composition, prix (une ligne par portion, nom de portion facultatif), photo, visible ou masqué, ordre.
- Accompagnements : catalogue commun ; chaque catégorie coche ceux de sa carte (affichés sous ses plats et proposés au client).
- Photo : glisser-déposer ou bouton. Redimensionnée (1600 px, WebP) et enregistrée dans `src/assets/plats/<référence>.webp`.
  Elle remplace l'illustration provisoire sur la carte et dans le panier.
- « Enregistrer » (ou ⌘S) écrit `src/data/carte.json` ; le site en développement se met à jour aussitôt.
- En ligne, la même interface est sur `/admin`, protégée par mot de passe ; elle enregistre dans Vercel Blob
  (fonctions `api/`, code serveur `server/lib.ts`). Le site affiche les changements en quelques minutes. Voir `DEPLOIEMENT.md`.
- Les marges transparentes des photos détourées sont retirées automatiquement à l'envoi.

Le carrousel d'accueil, la carte et « Chez nous » utilisent les photos des plats : changer une photo dans l'admin
les met à jour partout. Choix des plats du carrousel : `src/data/hero.ts`.

## Autres images

- `public/img/plats/` : illustrations provisoires (utilisées seulement pour un plat sans photo).
- `public/img/deco/` : ingrédients détourés éparpillés dans le carrousel (CC0 / domaine public).
- `public/img/maison/` : photos du restaurant (extraites de ses vidéos).

Détourer une nouvelle photo (macOS, Vision, hors ligne) :

```bash
swiftc -O scripts/cutout.swift -o /tmp/cutout
/tmp/cutout photo.jpg sortie.png          # sujet entier
/tmp/cutout piments.jpg piment.png split  # un fichier par élément
```

Pour un rendu « studio » : photo du plat vue de dessus ou de trois quarts, sur fond uni clair, lumière douce.
