# NOVA AI — Cloudflare Platform v1.3

Cette branche ajoute une plateforme web/PWA Cloudflare en parallèle de l'application Windows/PySide6 existante.

## Mémoire intelligente et recherche sémantique

- Les souvenirs confirmés sont utilisés uniquement quand ils sont pertinents pour le message courant.
- Workers AI `@cf/baai/bge-m3` produit des embeddings multilingues pour le français et d'autres langues.
- Les vecteurs sont conservés dans D1 au format JSON ; aucun service Vectorize supplémentaire n'est requis pour le volume personnel initial.
- À chaque message, NOVA compare son sens aux souvenirs confirmés, puis injecte les 8 meilleurs résultats pertinents au lieu de charger arbitrairement les 40 plus récents.
- La recherche combine similarité cosinus des embeddings et recouvrement lexical en secours.
- Les anciens souvenirs sans vecteur sont vectorisés progressivement lors des recherches, par lots limités.
- L'écran Mémoire comprend une recherche sémantique permettant de retrouver un souvenir avec une formulation différente.
- Après les échanges, Workers AI peut proposer jusqu'à trois souvenirs durables. Les propositions restent en attente de validation.
- L'utilisateur peut consulter, ajouter, confirmer, rejeter, modifier, archiver et supprimer les souvenirs.

## Mémoire relationnelle

- Le bouton « Analyser mes souvenirs » recherche des liens explicites entre les souvenirs déjà confirmés.
- Les propositions sont enregistrées dans `memory_relations` avec leur souvenir source et leur niveau de confiance.
- Aucun lien n'est injecté dans les réponses de NOVA tant qu'il n'a pas été confirmé manuellement.
- L'utilisateur peut confirmer, rejeter ou supprimer chaque relation. Les relations sont limitées au propriétaire `primary`.
- Il s'agit d'un graphe léger stocké dans D1 (triplets sujet → relation → objet), sans service de graphe externe.

## Routes API

- `GET /api/memories?status=active|pending|archived`
- `GET /api/memories/search?q=...` — recherche sémantique dans les souvenirs confirmés.
- `GET /api/relations?status=active|pending` — liste les liens.
- `POST /api/relations` — analyse les souvenirs confirmés et propose des liens à valider.
- `PATCH /api/relations/:id` avec `{ "status": "active|rejected" }`.
- `DELETE /api/relations/:id`.
- `POST /api/memories` avec `{ "category": "project", "content": "..." }`.
- `PATCH /api/memories/:id` avec `{ "status": "active|rejected|archived" }` ou `{ "content": "..." }`.
- `DELETE /api/memories/:id`.
- `POST /api/chat` renvoie aussi `memorySuggestions`.

## Modèles IA

- Conversation et extraction : `@cf/meta/llama-3.1-8b-instruct`.
- Embeddings multilingues : `@cf/baai/bge-m3`.
- Les deux utilisent le binding Workers AI `AI` déjà défini dans `wrangler.toml`.

## Migrations

Appliquer les migrations dans l'ordre avec Wrangler :

```bash
wrangler d1 migrations apply nova-ai --remote
```

La migration `0002_intelligent_memory.sql` crée la table mémoire ; `0003_memory_embeddings.sql` ajoute les colonnes des vecteurs. Si la migration 0002 n'a pas encore été appliquée, Wrangler les applique dans l'ordre.

## Déploiement

Voir les étapes de configuration de la plateforme v1. Après création de D1 et configuration du secret `NOVA_API_KEY`, appliquer les migrations puis déployer le Worker.

## Sécurité, coûts et limites

- Toutes les routes mémoire exigent la clé Bearer existante.
- La version reste mono-propriétaire (`owner_id = primary`).
- Les souvenirs proposés restent en attente et ne sont pas utilisés avant validation.
- La recherche est limitée aux 250 souvenirs confirmés les plus récemment modifiés ; les embeddings manquants sont générés par lots limités.
- Si le modèle d'embeddings échoue, la recherche utilise le recouvrement lexical ; le chat peut continuer sans mémoire pertinente.
- L'extraction et les embeddings consomment les quotas Workers AI du compte Cloudflare. Le tarif et les quotas dépendent du compte ; le projet n'est pas garanti gratuit en usage illimité.
- L'application Windows reste inchangée.
- Aucun déploiement ni test de production n'est revendiqué.

## Environnement de test local

Un fichier `wrangler.local.toml` fournit une base D1 locale séparée. Il ne remplace pas la configuration de production.

```bash
cd cloudflare
cp .dev.vars.example .dev.vars
# Remplace chaque valeur fictive dans .dev.vars ; ne le commite jamais.
npx wrangler d1 migrations apply nova-ai-local --local --config wrangler.local.toml
npm test
npx wrangler dev --local --config wrangler.local.toml
```

La PWA locale utilise la même origine que le Worker : aucun CORS permissif n'est nécessaire. Les routes privées exigent `Authorization: Bearer <NOVA_API_KEY>`.

## Connexion sécurisée à Ollama

Le Worker peut utiliser Ollama comme moteur principal via `local-bridge/`. Le PC ouvre une connexion sortante avec Cloudflare Tunnel ; aucun port Ollama ou FastAPI n'est ouvert sur Internet. Voir [le guide du pont local](../local-bridge/README.md).

Secrets Worker requis pour le pont : `OLLAMA_BRIDGE_URL`, `NOVA_BRIDGE_KEY`, `CF_ACCESS_CLIENT_ID` et `CF_ACCESS_CLIENT_SECRET`. La clé utilisateur `NOVA_API_KEY` reste distincte. Si le pont Ollama est configuré, aucune bascule silencieuse vers Workers AI n'a lieu.

## Tests automatisés

`npm test` exécute les tests Node intégrés couvrant la santé du Worker, le refus d'accès sans clé, la création manuelle d'un souvenir sans Workers AI et le relais Ollama avec les deux couches d'authentification.
