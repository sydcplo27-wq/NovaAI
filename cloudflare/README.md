# NOVA AI — Cloudflare Platform v1

Cette première brique ajoute une interface PWA et une API conversationnelle Cloudflare sans modifier l'application Windows/PySide6 existante.

## Contenu

- `web/` : interface responsive, installable sur iOS/Android/desktop.
- `cloudflare/src/index.js` : API Worker, authentification Bearer, chat Workers AI et historique D1.
- `cloudflare/migrations/0001_initial.sql` : schéma D1.
- `cloudflare/wrangler.toml` : configuration Wrangler.

## Prérequis

- Compte Cloudflare.
- Node.js et npm.
- Wrangler : `npm install -g wrangler`.

## Déploiement

Depuis le dossier `cloudflare` :

1. Connecte Wrangler : `wrangler login`.
2. Crée la base : `wrangler d1 create nova-ai`.
3. Copie le `database_id` renvoyé dans `wrangler.toml`, à la place de `REPLACE_WITH_D1_DATABASE_ID`.
4. Applique le schéma : `wrangler d1 migrations apply nova-ai --remote`.
5. Génère une clé longue et aléatoire, puis configure-la : `wrangler secret put NOVA_API_KEY`.
6. Vérifie la configuration Workers AI dans le tableau de bord Cloudflare.
7. Déploie : `wrangler deploy`.

Le Worker expose `GET /api/health`, `POST /api/chat`, `GET /api/conversations` et `GET /api/conversations/:id`.

## Première connexion

Ouvre l'URL Worker, clique sur ⚙ et colle la valeur de `NOVA_API_KEY`. La clé est conservée en mémoire de session du navigateur et n'est pas inscrite dans le dépôt.

## Sécurité et limites de cette version

- L'API exige un Bearer token sur toutes les routes privées.
- Ne jamais placer la clé dans le code front-end, un fichier versionné ou une variable `VITE_*`.
- La version initiale est mono-propriétaire (`owner_id = primary`) : ne partage pas cette clé avec d'autres personnes.
- L'historique D1 est conservé côté serveur.
- Les modules planning, projets, notifications Push, email, calendrier et actions automatisées sont des étapes suivantes ; les boutons non implémentés sont signalés comme à venir.
- Les réponses IA ne constituent pas une preuve qu'une action externe a été effectuée.
- La clé de session doit être ressaisie après fermeture de la session du navigateur.

## Architecture

L'application Windows existante reste intacte. Une passerelle sécurisée entre Worker et Ollama sera ajoutée ultérieurement ; n'expose jamais directement le port Ollama sur Internet.
