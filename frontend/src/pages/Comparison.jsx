// CV ↔ target job comparison (report ch. 3 §4): coverage score with the
// threshold θ, semantic score, hybrid score, and the three skill statuses.
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { Alert, Button, Card, Chip, PageHeader, ScoreRing, Spinner, useAsync } from '../components/ui'

const fmt = (x) => String(Math.round(x * 100) / 100).replace('.', ',')

export default function Comparison() {
  const { jobId, cvId } = useParams()
  const result = useAsync(() => api.compare(jobId, cvId), [jobId, cvId])
  const job = useAsync(() => api.getTargetJob(jobId), [jobId])
  const cv = useAsync(() => api.getCv(cvId), [cvId])

  if (result.loading) return <Spinner label="Analyse du CV en cours…" />
  if (result.error) return <Alert>{result.error.message}</Alert>
  const r = result.data
  const n = r.offerCount ?? job.data?.offerCount
  const { alpha, theta } = r.params

  return (
    <>
      <PageHeader
        title={`Comparaison — ${job.data?.title ?? ''}`}
        subtitle={cv.data ? `CV : ${cv.data.title}. Les compétences sont pondérées par leur fréquence dans les ${n} offres du poste.` : undefined}
        actions={
          <>
            <Link to={`/cv/${cvId}`}><Button variant="secondary">Modifier le CV</Button></Link>
            <Button onClick={result.reload}>Recalculer</Button>
          </>
        }
      />

      <Card className="mb-6 flex flex-wrap items-center justify-around gap-6">
        <ScoreRing value={r.scores.hybrid} size={130} label="Score hybride" />
        <ScoreRing value={r.scores.coverage} label="Couverture des compétences" />
        <ScoreRing value={r.scores.semantic} label="Proximité sémantique" />
        <div className="max-w-xs space-y-1 text-xs text-slate-500">
          <p>S = {fmt(alpha)} × S<sub>comp</sub> + {fmt(1 - alpha)} × S<sub>sém</sub></p>
          <p>
            Couverture : chaque compétence compte pour 1 si elle figure dans le CV, pour sa similarité si elle est
            probablement couverte (≥ θ = {fmt(theta)}), sinon 0 ; pondérée par sa fréquence dans les offres.
          </p>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900">Compétences manquantes <span className="text-slate-400">({r.missing.length})</span></h2>
          {r.missing.length ? (
            <ul className="space-y-1.5 text-sm">
              {r.missing.map((m) => (
                <li key={m.skillId} className="flex items-center justify-between">
                  <Chip tone="red">{m.label}</Chip>
                  <span className="text-slate-500">{m.freq} offre{m.freq > 1 ? 's' : ''} sur {n}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">Aucune : toutes les compétences demandées sont couvertes.</p>}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-slate-900">Compétences présentes <span className="text-slate-400">({r.present.length})</span></h2>
          <div className="flex flex-wrap gap-1.5">
            {r.present.map((p) => <Chip key={p.skillId} tone="green">{p.label} · {p.freq}/{n}</Chip>)}
            {!r.present.length && <p className="text-sm text-slate-500">Aucune compétence du poste n’a été trouvée par les règles.</p>}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-1 font-semibold text-slate-900">Probablement couvertes <span className="text-slate-400">({r.probable.length})</span></h2>
          <p className="mb-3 text-sm text-slate-500">
            Non trouvées telles quelles, mais une phrase de votre CV s’en approche (similarité ≥ {fmt(theta)}) :
            reprenez le terme exact de l’offre.
          </p>
          {r.probable.length ? (
            <ul className="space-y-2 text-sm">
              {r.probable.map((p) => (
                <li key={p.skillId} className="flex flex-wrap items-baseline gap-2">
                  <Chip tone="amber">{p.label} · {fmt(p.similarity)}</Chip>
                  <span className="text-slate-600 italic">« {p.segment} »</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-400">Aucune.</p>}
        </Card>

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
          <p className="mt-4 text-sm text-slate-500">
            Pensez aussi à vérifier la <Link className="text-brand-600" to={`/cv/${cvId}/lisibilite`}>lisibilité ATS</Link> de ce CV.
          </p>
        </Card>
      </div>
    </>
  )
}
