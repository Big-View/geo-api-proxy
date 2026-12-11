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

## Limite quotidienne

Chaque utilisateur (chaque client, et le jeton d'équipe) a un nombre d'analyses par jour :
1 analyse = 1 question posée à 1 canal (une étude de 10 prompts sur 5 canaux = 50 analyses).

- Clients : 150 par jour par défaut (`CLIENT_DAILY_LIMIT` sur Render), ou `"dailyLimit": 300` sur l'entrée du client.
- Jeton d'équipe : 1000 par jour par défaut (`TEAM_DAILY_LIMIT`, 0 = illimité).
- Remise à zéro à minuit (heure de Paris). L'outil prévient avant de lancer une étude trop grosse.

## Alertes

L'équipe est prévenue quand un fournisseur IA bloque l'outil (quota ou crédit épuisé, clé refusée)
et quand un utilisateur atteint sa limite du jour. Même alerte renvoyée au plus toutes les 6 h.

- E-mail via Brevo : `BREVO_API_KEY`, `ALERT_EMAIL` (défaut florent.buil@big-view.fr), `ALERT_FROM` (expéditeur validé dans Brevo).
- Ou webhook (Slack, Google Chat, Make…) : `ALERT_WEBHOOK_URL`.
