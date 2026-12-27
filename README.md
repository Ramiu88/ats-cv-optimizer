# ATS CV Optimizer

Plateforme web d’optimisation de CV pour les logiciels de suivi des candidatures
(PFA EMSI Tanger — voir `Rapport_PFA_Finale.pdf`).

| Dossier | Rôle | Stack |
|---|---|---|
| `frontend/` | Application React (tableau de bord, éditeur, analyses) | React, Vite, Tailwind |
| `backend/` | API applicative : authentification JWT, données, orchestration | Node.js, Express, Mongoose |
| `nlp-service/` | Moteur NLP : indexation, matching hybride, lisibilité ATS, recommandation | Python, FastAPI, spaCy, sentence-transformers |

## Démarrage avec Docker (quatre conteneurs)

```bash
cp .env.example .env    # renseigner JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up --build
```

Application sur http://localhost:8080. Seul le frontend est exposé ; l’API et le
service NLP ne sont joignables que sur le réseau interne de Docker.

## Développement local

1. MongoDB sur `localhost:27017` (ou `docker run -p 27017:27017 mongo:8`).
2. Service NLP — voir `nlp-service/README.md` (port 8000).
3. API — voir `backend/README.md` (port 4000).
4. Frontend : `cd frontend && npm install && VITE_USE_MOCK=false npm run dev`.

Sans backend, le frontend fonctionne seul avec son API simulée (`VITE_USE_MOCK=true`, par défaut).
