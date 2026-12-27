// History of a CV's analyses: matching (with α and θ used) and readability.
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { Alert, Button, Card, Chip, Empty, PageHeader, Spinner, pct, scoreColor, useAsync } from '../components/ui'

const fmt = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

export default function History() {
  const { id } = useParams()
  const cv = useAsync(() => api.getCv(id), [id])
  const history = useAsync(() => api.getHistory(id), [id])

  if (cv.loading || history.loading) return <Spinner />
  if (cv.error || history.error) return <Alert>{(cv.error || history.error).message}</Alert>

  return (
    <>
      <PageHeader
        title={`Historique — ${cv.data.title}`}
        subtitle="Toutes les analyses de ce CV, de la plus récente à la plus ancienne."
        actions={<Link to={`/cv/${id}`}><Button variant="secondary">Modifier le CV</Button></Link>}
      />
      {!history.data.length ? (
        <Empty title="Aucune analyse pour l’instant">
          Lancez une <Link className="text-brand-600" to={`/cv/${id}/lisibilite`}>analyse de lisibilité</Link> ou comparez ce CV à un poste cible.
        </Empty>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2">Date</th><th className="px-4 py-2">Analyse</th><th className="px-4 py-2">Score</th>
                <th className="px-4 py-2">Détail</th><th className="px-4 py-2">Paramètres</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.data.map((h) => (
                <tr key={h.id ?? h.at}>
                  <td className="px-4 py-2 whitespace-nowrap text-slate-500">{fmt(h.at)}</td>
                  {h.type === 'readability' ? (
                    <>
                      <td className="px-4 py-2"><Chip tone="amber">Lisibilité ATS</Chip></td>
                      <td className={`px-4 py-2 font-semibold ${scoreColor(h.score / 100)}`}>{Math.round(h.score)}/100</td>
                      <td className="px-4 py-2 text-slate-500">{h.criteria?.map((c) => `${c.id} ${c.score.toFixed(2)}`).join(' · ')}</td>
                      <td className="px-4 py-2 text-slate-400">—</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2">
                        <Chip tone="green">Matching</Chip>{' '}
                        <Link className="text-brand-600" to={`/postes/${h.jobId}`}>{h.jobTitle}</Link>
                      </td>
                      <td className={`px-4 py-2 font-semibold ${scoreColor(h.scores?.hybrid)}`}>{pct(h.scores?.hybrid)}</td>
                      <td className="px-4 py-2 text-slate-500">couverture {pct(h.scores?.coverage)} · sémantique {pct(h.scores?.semantic)}</td>
                      <td className="px-4 py-2 text-slate-500">α = {h.params?.alpha} · θ = {h.params?.theta}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}
