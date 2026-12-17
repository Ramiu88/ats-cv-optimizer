import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Alert, Card, Chip, Empty, PageHeader, Select, Spinner, pct, scoreColor, useAsync } from '../components/ui'

function Results({ cvId }) {
  const recs = useAsync(() => api.getRecommendations(cvId), [cvId])
  if (recs.loading) return <Spinner label="Classement des offres…" />
  if (recs.error) return <Alert>{recs.error.message}</Alert>
  if (!recs.data.length) return <Empty title="Aucune offre suffisamment proche">Le catalogue est vide ou aucune offre ne dépasse le seuil minimal.</Empty>
  return (
    <div className="space-y-3">
      {recs.data.map(({ offer, scores, common, missing, rank }) => (
        <Card key={offer.id}>
          <div className="flex flex-wrap items-start gap-4">
            <span className="grid size-8 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">{rank}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">{offer.title}</p>
              <p className="text-sm text-slate-500">{[offer.company, offer.location].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="text-right">
              <p className={`text-2xl font-semibold ${scoreColor(scores.hybrid)}`}>{pct(scores.hybrid)}</p>
              <p className="text-[11px] text-slate-400">règles {pct(scores.rules)} · sém. {pct(scores.semantic)}</p>
            </div>
          </div>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Compétences communes</p>
              <div className="flex flex-wrap gap-1">{common.length ? common.map((s) => <Chip key={s} tone="green">{s}</Chip>) : <span className="text-slate-400">—</span>}</div>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Compétences manquantes</p>
              <div className="flex flex-wrap gap-1">{missing.length ? missing.map((s) => <Chip key={s} tone="red">{s}</Chip>) : <span className="text-slate-400">—</span>}</div>
            </div>
          </div>
          <details className="mt-3 text-sm text-slate-600">
            <summary className="cursor-pointer text-brand-600">Voir l’offre</summary>
            <p className="mt-2 whitespace-pre-line">{offer.text}</p>
          </details>
        </Card>
      ))}
    </div>
  )
}

export default function Recommendations() {
  const [params, setParams] = useSearchParams()
  const cvs = useAsync(() => api.listCvs(), [])
  if (cvs.loading) return <Spinner />
  if (cvs.error) return <Alert>{cvs.error.message}</Alert>
  const cvId = params.get('cv') || cvs.data[0]?.id

  return (
    <>
      <PageHeader
        title="Offres recommandées"
        subtitle="Les offres du catalogue les plus proches de votre CV, avec l’explication de chaque recommandation."
        actions={cvs.data.length > 0 && (
          <Select value={cvId} onChange={(e) => setParams({ cv: e.target.value })}>
            {cvs.data.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </Select>
        )}
      />
      {cvId ? <Results cvId={cvId} /> : <Empty title="Aucun CV">Créez un CV pour obtenir des recommandations.</Empty>}
    </>
  )
}
