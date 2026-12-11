# Accès clients de l'outil GEO

`clients.json` liste les accès clients. Chaque client a son propre jeton, limité à ses marques :
il peut lancer des études, voir l'historique et exporter en CSV ou PDF ses marques uniquement.
Google Slides et l'historique toutes marques restent réservés au jeton d'équipe (`TEAM_TOKEN`).

Le jeton n'est **jamais** enregistré ici : seule son empreinte SHA-256 l'est.

## Ajouter un client

1. `node scripts/new-client-token.js PREFIXE` (ex. `KKM`)
2. Transmettre le jeton affiché au client par un canal privé.
3. Ajouter une entrée dans `clients.json` avec l'empreinte `tokenSha256` et les marques autorisées
   (écrites comme dans l'outil ; casse, accents et tirets ne comptent pas).
4. Merger : Render redéploie et l'accès est actif.

## Couper ou changer un accès

- Couper : `"disabled": true` sur l'entrée (ou la supprimer), puis merger.
- Jeton perdu ou divulgué : générer un nouveau jeton et remplacer `tokenSha256`.
