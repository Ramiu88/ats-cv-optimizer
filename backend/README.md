# API applicative (Express + MongoDB)

Authentification (bcrypt + JWT), CV, postes cibles, analyses, administration.
Les calculs NLP sont délégués au service Python (`NLP_URL`).

```bash
npm install
cp .env.example .env
npm run dev          # MongoDB sur MONGO_URL
npm run dev:memory   # sans MongoDB installé : base en mémoire, perdue à l’arrêt
npm test             # tests de bout en bout (MongoDB en mémoire, moteur intégré)
```

Au premier démarrage, la base vide reçoit le référentiel de compétences, le
catalogue d’offres et un administrateur (`ADMIN_EMAIL` / `ADMIN_PASSWORD` ;
hors production, par défaut `admin@demo.ma` / `admin123`).

## Moteur NLP

- `NLP_URL` défini : le service Python calcule tout (Sentence-BERT, spaCy, import PDF/DOCX).
- `NLP_URL` vide : moteur intégré `src/nlp/lite-engine.js` (mêmes formules, similarité
  lexicale, pas d’import). Pratique pour développer le frontend sans Python.

L’index d’un document (texte, segments, compétences, plongements, mise en page)
est calculé une fois et enregistré avec lui ; il n’est recalculé que si le texte,
le référentiel de compétences ou le moteur change. Après une modification du
référentiel, l’API demande au service NLP de le recharger (`/recharger-referentiel`).

## Routes (`/api`)

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Inscription, connexion → `{ token, user }` |
| GET / DELETE | `/auth/me` | Profil, suppression du compte |
| GET / POST | `/cvs` | Liste, création |
| POST | `/cvs/import` | Import PDF/DOCX (multipart `file`, 5 Mo max) |
| GET / PUT / DELETE | `/cvs/:id` | Lecture, mise à jour, suppression |
| POST | `/cvs/:id/duplicate` | Duplication |
| POST | `/cvs/:id/readability` | Score de lisibilité ATS (enregistré) |
| GET | `/cvs/:id/history` | Historique des analyses |
| GET | `/cvs/:id/recommendations` | Offres recommandées |
| GET / POST | `/target-jobs` | Postes cibles |
| GET / DELETE | `/target-jobs/:id` | Poste, offres et exigences (f_k, w_k) |
| POST / DELETE | `/target-jobs/:id/offers[/:offerId]` | Ajout / retrait d’une offre |
| POST | `/target-jobs/:id/compare` | Matching hybride `{ cvId }` (enregistré) |
| GET / POST / DELETE | `/admin/skills`, `/admin/offers`, `/admin/users` | Administration (rôle admin) |
| GET | `/health` | État de l’API et du service NLP |

Les erreurs ont la forme `{ message }`.
