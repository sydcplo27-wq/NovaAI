# NOVA AI 0.1

Assistant IA de bureau local pour Windows 11. Interface PySide6, moteur Ollama et historique SQLite local.

## Installer

Le dépôt construit automatiquement un installateur Windows via GitHub Actions. Après un build réussi :
1. Ouvrir l'onglet **Actions** du dépôt.
2. Ouvrir le workflow **Build NOVA AI for Windows**.
3. Télécharger l'artefact **NOVA-AI-Windows-Installer**.
4. Lancer `NOVA_AI_Setup.exe`.

L'installateur installe NOVA dans le profil utilisateur, installe Ollama silencieusement, attend son démarrage, puis télécharge Qwen 2.5 3B. La première installation nécessite Internet et plusieurs Go d'espace libre. Les discussions suivantes fonctionnent localement, sans connexion Internet.

## Configuration ciblée

Windows 11 x64. Modèle initial : `qwen2.5:3b`, point de départ raisonnable pour une machine avec RTX 2060 6 Go et 32 Go de RAM. Les performances dépendent de la tâche et des applications ouvertes.

## Données

Historique SQLite : `%APPDATA%\NOVA AI\nova.db`. Les modèles sont gérés par Ollama dans son répertoire utilisateur.

## Limites de la 0.1

Chat local, historique et sélection des modèles installés. Pas encore d'accès autonome aux fichiers, au navigateur ou aux commandes Windows. Le programme n'est prêt à distribuer qu'après validation du build Windows.
