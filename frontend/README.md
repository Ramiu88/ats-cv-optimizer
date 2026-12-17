# Frontend — ATS CV Optimizer

React + Vite + Tailwind CSS + React Router, PDF export with `@react-pdf/renderer`.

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

The mock's NLP (`src/lib/nlpLite.js`) follows the report's formulas (weighted rule
coverage, max-over-segments similarity, hybrid score with α = 0.6) but its
"semantic" part is a lexical bag-of-words cosine, not SBERT. "Probably covered"
skills and PDF/DOCX import therefore only work with the real NLP service.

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
| `src/cv/` | CV model, plain-text rendering, HTML preview, PDF document |
| `src/pages/` | Auth, Dashboard, CvEditor, AtsView, TargetJobs, TargetJob, Comparison, Recommendations, Admin |
| `src/components/` | Layout, route guards, UI primitives |

Routes: `/connexion`, `/inscription`, `/`, `/cv/:id`, `/cv/:id/ats`, `/postes`,
`/postes/:id`, `/postes/:jobId/comparaison/:cvId`, `/offres?cv=`, `/admin`.
