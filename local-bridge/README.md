# NOVA Local Bridge

Ce petit service FastAPI relie le Worker NOVA à Ollama sur le PC qui possède le modèle IA. Il n'expose jamais directement le port Ollama (11434).

## 1. Pré-requis

- Python 3.11 ou plus récent.
- Ollama installé et démarré.
- Le modèle configuré présent dans Ollama, par défaut `qwen2.5:3b`.
- Un tunnel Cloudflare nommé et une application Cloudflare Access en mode **Service Auth**.

## 2. Installation locale (Windows PowerShell)

Depuis le dossier `local-bridge` (le fichier `.env.example` est un aide-mémoire ; il n'est pas chargé automatiquement) :

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:NOVA_BRIDGE_KEY = "COLLER_ICI_UN_SECRET_LONG_ET_ALEATOIRE"
$env:OLLAMA_MODEL = "qwen2.5:3b"
uvicorn main:app --host 127.0.0.1 --port 8765
```

Le service écoute uniquement sur `127.0.0.1`. Ne le lance pas sur `0.0.0.0` et ne crée aucune redirection de port sur ta box.

Test local :

```powershell
Invoke-RestMethod http://127.0.0.1:8765/health -Headers @{"X-NOVA-Bridge-Key"=$env:NOVA_BRIDGE_KEY}
```

## 3. Tunnel Cloudflare protégé

1. Dans Cloudflare Zero Trust, crée un tunnel nommé `nova-ai-ollama`.
2. Installe le connecteur `cloudflared` sur le PC qui exécute Ollama.
3. Ajoute un hostname public dédié, par exemple `nova-ollama.msdigital27.fr`, avec comme service d'origine `http://127.0.0.1:8765`.
4. Dans Access, crée une application correspondant exactement à ce hostname et une politique **Service Auth** autorisant uniquement le service token créé pour NOVA.
5. Ne publie pas le hostname sans cette politique. Ne désactive pas Access pour faciliter les tests.

Le tunnel est une connexion sortante initiée par le PC : aucun port entrant n'est ouvert sur la Livebox. Le service FastAPI reste lié à localhost.

## 4. Secrets du Worker

Dans le dossier `cloudflare`, configure les secrets du Worker (ne les écris jamais dans Git) :

```powershell
npx wrangler secret put NOVA_API_KEY
npx wrangler secret put NOVA_BRIDGE_KEY
npx wrangler secret put OLLAMA_BRIDGE_URL
npx wrangler secret put CF_ACCESS_CLIENT_ID
npx wrangler secret put CF_ACCESS_CLIENT_SECRET
```

Valeurs :
- `NOVA_API_KEY` : clé que tu saisis dans les paramètres de la PWA.
- `NOVA_BRIDGE_KEY` : même secret que `NOVA_BRIDGE_KEY` dans le processus FastAPI.
- `OLLAMA_BRIDGE_URL` : URL HTTPS du tunnel suivie de `/v1/chat`.
- `CF_ACCESS_CLIENT_ID` et `CF_ACCESS_CLIENT_SECRET` : identifiants du service token Cloudflare Access.

Le Worker envoie les trois en-têtes nécessaires au tunnel et au pont local. Le navigateur ne reçoit jamais le secret du pont ni le service token Access.

## 5. Comportement hybride

- Si `OLLAMA_BRIDGE_URL` est configurée, le Worker utilise Ollama en priorité.
- Si le pont local est indisponible, NOVA renvoie une erreur explicite : elle ne bascule pas silencieusement vers un modèle cloud.
- Si aucune URL Ollama n'est configurée, le Worker peut utiliser Workers AI si le binding `AI` est activé.
- Workers AI reste facultatif pour le chat local. Sans lui, l'ajout manuel de souvenirs et la recherche lexicale restent disponibles ; les embeddings et suggestions automatiques de souvenirs ne le sont pas.

