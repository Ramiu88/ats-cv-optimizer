# Frontend — ATS CV Optimizer

React + Vite + Tailwind CSS + React Router. Export: PDF with `@react-pdf/renderer`,
DOCX with `docx` (both lazy-loaded). Follows `Rapport_PFA_Finale.pdf`.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
npm run lint
```

## Demo mode (no backend)

By default (`VITE_USE_MOCK` unset or `true`) every API call goes to an in-browser
mock (`src/api/mock.js`) that persists to `localStorage`. Demo admin account:
`admin@demo.ma` / `admin123`.

The mock's NLP (`src/lib/nlpLite.js`) follows chapter 3 of the report: skill
weights w_k = f_k/N, coverage score S_comp with threshold θ = 0.6 (eq. 3.3–3.4),
semantic score (eq. 3.5), hybrid score with α = 0.6 (eq. 3.6) and the ATS
readability score L over criteria C1–C6 (eq. 3.7, table 3.3). Its similarities
are lexical (token overlap, crude stemming), not SBERT, so French↔English and real
reformulations are not recognised. C2 (single column) is always 1 because every
editor template is single-column; layout analysis and PDF/DOCX import need the
NLP service. C6's decay outside 300–900 words is not specified by the report:
the mock uses words/300 below and 1 − (words − 900)/900 above.

## Real backend

Set `VITE_USE_MOCK=false` (see `.env.example`). Requests go to `/api/*`, proxied by
Vite to `http://localhost:4000` (the Express API), with `Authorization: Bearer <JWT>`.
The full API contract the backend must implement is in `src/api/index.js`, and
the response shapes are those returned by `src/api/mock.js`.

## Structure

| Path | Role |
| --- | --- |
| `src/api/` | API client (`index.js`), mock backend, seed skills + offer catalog |
| `src/context/AuthContext.jsx` | JWT session |
| `src/cv/` | CV model, plain-text rendering, HTML preview, PDF and DOCX export |
| `src/pages/` | Auth, Dashboard, CvEditor, Readability, History, TargetJobs, TargetJob, Comparison, Recommendations, Admin |
| `src/components/` | Layout, route guards, UI primitives |

Routes: `/connexion`, `/inscription`, `/`, `/cv/:id`, `/cv/:id/lisibilite`, `/cv/:id/historique`, `/postes`,
`/postes/:id`, `/postes/:jobId/comparaison/:cvId`, `/offres?cv=`, `/admin`.
