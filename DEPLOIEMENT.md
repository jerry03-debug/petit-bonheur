# Mise en ligne sur Vercel

Le site est hébergé sur Vercel. Chaque push sur la branche `main` du dépôt GitHub le redéploie.
La carte et les photos modifiées dans `/admin` sont enregistrées dans **Vercel Blob** : elles apparaissent sur le site
en quelques minutes, sans redéploiement.

> Plan gratuit (Hobby) : Vercel le réserve à un usage non commercial. Pour un restaurant, le plan Pro est la règle.

## 1. Relier le dépôt (une fois)

1. Sur vercel.com : **Add New… → Project**, choisir le dépôt GitHub, branche `main`.
2. Vercel détecte Vite. Garder les réglages proposés (build `npm run build`, dossier `dist`).
3. **Deploy**.

## 2. Brancher le stockage de l'admin (une fois)

1. Dans le projet Vercel : onglet **Storage → Create → Blob**.
   Accès : **Public** (les photos sont servies directement par le CDN).
2. **Connect** au projet, pour tous les environnements (Production, Preview, Development),
   en cochant l'option qui ajoute la variable **`BLOB_READ_WRITE_TOKEN`**.

## 3. Mot de passe du propriétaire (une fois)

1. **Settings → Environment Variables** : ajouter `ADMIN_PASSWORD`, 8 caractères minimum, environnement Production.
2. **Deployments → … → Redeploy** pour que les variables soient prises en compte.

L'admin est alors sur `https://<votre-site>/admin`. La session dure 30 jours ; changer `ADMIN_PASSWORD`
(puis redéployer) déconnecte tous les appareils.

## Au quotidien

- Le propriétaire modifie plats, prix et photos sur `/admin` → visible sur le site en 5 minutes au plus.
- Une modification du code (push sur `main`) redéploie le site **sans toucher** à la carte ni aux photos en ligne.
- Pour garder `src/data/carte.json` (la carte de secours livrée avec le site) à jour avant de toucher au code :
  `npm run carte:recuperer -- https://<votre-site>`

## En local

- `npm run admin` : même interface, sans mot de passe ; elle écrit dans `src/data/carte.json` et `src/assets/plats/`.
  Ces photos-là sont livrées avec le site ; une photo ajoutée en ligne les remplace.

## Limites du plan gratuit Vercel Blob

1 Go de stockage, 10 000 lectures et 2 000 écritures par mois : très au-delà des besoins (une photo envoyée = 2 écritures,
un enregistrement de la carte = 1). La carte publique est mise en cache 5 minutes pour économiser les lectures.
