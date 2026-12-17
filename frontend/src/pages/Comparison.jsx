import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { Alert, Button, Card, Chip, PageHeader, ScoreRing, Spinner, useAsync } from '../components/ui'

export default function Comparison() {
  const { jobId, cvId } = useParams()
  const result = useAsync(() => api.compare(jobId, cvId), [jobId, cvId])
  const job = useAsync(() => api.getTargetJob(jobId), [jobId])

  if (result.loading) return <Spinner label="Analyse du CV en cours…" />
  if (result.error) return <Alert>{result.error.message}</Alert>
  const r = result.data
  const n = job.data?.offerCount
  const alpha = r.scores.alpha ?? 0.6

  return (
    <>
      <PageHeader
        title={`Comparaison — ${job.data?.title ?? ''}`}
        subtitle="Les compétences sont pondérées par leur fréquence dans les offres du poste."
        actions={
          <>
            <Link to={`/cv/${cvId}`}><Button variant="secondary">Modifier le CV</Button></Link>
            <Button onClick={result.reload}>Recalculer</Button>
          </>
        }
      />

      <Card className="mb-6 flex flex-wrap items-center justify-around gap-6">
        <ScoreRing value={r.scores.hybrid} size={130} label="Score hybride" />
        <ScoreRing value={r.scores.rules} label="Règles (couverture)" />
        <ScoreRing value={r.scores.semantic} label="Sémantique" />
        <p className="max-w-xs text-xs text-slate-500">
          S = {alpha} × S<sub>règles</sub> + {Math.round((1 - alpha) * 10) / 10} × S<sub>sém</sub>. Le score par règles mesure la part
          des compétences demandées présentes dans le CV ; le score sémantique, la proximité de sens entre les phrases du CV et celles des offres.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900">Compétences manquantes <span className="text-slate-400">({r.missing.length})</span></h2>
          {r.missing.length ? (
            <ul className="space-y-1.5 text-sm">
              {r.missing.map((m) => (
                <li key={m.skillId} className="flex items-center justify-between">
                  <Chip tone="red">{m.label}</Chip>
                  <span className="text-slate-500">{m.freq}/{n ?? '?'} offres</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">Aucune : toutes les compétences demandées figurent dans votre CV.</p>}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-slate-900">Compétences présentes <span className="text-slate-400">({r.present.length})</span></h2>
          <div className="flex flex-wrap gap-1.5">
            {r.present.map((p) => <Chip key={p.skillId} tone="green">{p.label} · {p.freq}/{n ?? '?'}</Chip>)}
            {!r.present.length && <p className="text-sm text-slate-500">Aucune compétence du poste n’a été trouvée.</p>}
          </div>
        </Card>

        {r.probablyCovered.length > 0 && (
          <Card className="lg:col-span-2">
            <h2 className="mb-1 font-semibold text-slate-900">Probablement couvertes</h2>
            <p className="mb-3 text-sm text-slate-500">Repérées par le matching sémantique : reprenez le terme exact de l’offre dans votre CV.</p>
            <ul className="space-y-2 text-sm">
              {r.probablyCovered.map((p) => (
                <li key={p.skillId}>
                  <Chip tone="amber">{p.label}</Chip>
                  <span className="ml-2 text-slate-600 italic">« {p.segment} »</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-semibold text-slate-900">Recommandations</h2>
          {r.recommendations.length ? (
            <ol className="space-y-2 text-sm">
              {r.recommendations.map((rec, i) => (
                <li key={i} className="flex gap-3">
                  <Chip tone={rec.priority === 'haute' ? 'red' : 'amber'}>{rec.priority}</Chip>
                  <span>{rec.text}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-slate-500">Rien à signaler.</p>}
        </Card>
      </div>
    </>
  )
}
