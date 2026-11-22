# NOVA AI — Cloudflare Platform v1.1

Cette branche ajoute une mémoire personnelle persistante à la PWA NOVA AI, sans modifier l'application Windows/PySide6.

## Mémoire intelligente

- Les souvenirs confirmés sont injectés dans le contexte IA des conversations suivantes.
- Après chaque échange, Workers AI peut proposer jusqu'à trois souvenirs durables.
- Les propositions restent en attente : elles ne sont jamais utilisées avant validation explicite.
- Les catégories sont préférences, informations personnelles non sensibles, projets, objectifs, routines et autres.
- Les routes privées permettent de consulter, ajouter, valider, rejeter, modifier, archiver et supprimer les souvenirs.
- L'extraction ignore les informations sensibles, les tiers, les faits temporaires et les éléments incertains. Cette protection repose sur le modèle et ne remplace pas une revue humaine.

## Routes API

- `GET /api/memories?status=active|pending|archived`
- `POST /api/memories` avec `{ "category": "project", "content": "..." }` pour ajouter un souvenir confirmé manuellement.
- `PATCH /api/memories/:id` avec `{ "status": "active|rejected|archived" }` ou `{ "content": "..." }`.
- `DELETE /api/memories/:id` pour supprimer définitivement un souvenir.
- `POST /api/chat` renvoie aussi `memorySuggestions`.

## Migration

Appliquer la migration après avoir configuré D1 :

```bash
wrangler d1 migrations apply nova-ai --remote
```

Le dossier migrations contient maintenant `0002_intelligent_memory.sql`.

## Déploiement

Voir les étapes du README de la plateforme v1. Une fois la base D1 déjà créée, appliquer les migrations puis redéployer le Worker.

## Sécurité et limites

- Toutes les routes mémoire exigent la clé Bearer existante.
- La version reste mono-propriétaire (`owner_id = primary`).
- Ne place jamais la clé API dans le dépôt ou dans le code front-end.
- Les souvenirs proposés doivent être validés avant d'être utilisés par l'assistant.
- L'application Windows reste inchangée.
- Aucun déploiement ni test de production n'est revendiqué par ce commit.
