// ATS readability analysis (report ch. 3 §6): score /100 from six weighted
// criteria, a recommendation per unmet criterion, and the extracted text next
// to the original CV (the "vue ATS").
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import CvPreview from '../cv/CvPreview'
import { Alert, Bar, Button, Card, Chip, PageHeader, ScoreRing, Spinner, useAsync } from '../components/ui'

export default function Readability() {
  const { id } = useParams()
  const cv = useAsync(() => api.getCv(id), [id])
  const analysis = useAsync(() => api.analyzeReadability(id), [id])

  if (cv.loading || analysis.loading) return <Spinner label="Analyse de la lisibilité…" />
  if (cv.error || analysis.error) return <Alert>{(cv.error || analysis.error).message}</Alert>
  const { score, criteria, recommendations, extractedText, skills } = analysis.data

  return (
    <>
      <PageHeader
        title={`Lisibilité ATS — ${cv.data.title}`}
        subtitle="Dans quelle mesure un logiciel de suivi des candidatures peut lire correctement votre CV."
        actions={
          <>
            <Link to={`/cv/${id}`}><Button variant="secondary">Modifier le CV</Button></Link>
            <Button onClick={analysis.reload}>Relancer l’analyse</Button>
          </>
        }
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center gap-3">
          <ScoreRing value={score / 100} size={140} label="Score de lisibilité /100" />
          <p className="text-center text-xs text-slate-500">
            L = 100 × Σ v<sub>j</sub> c<sub>j</sub>. Estimation : chaque ATS du marché utilise ses propres outils d’extraction.
          </p>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-semibold text-slate-900">Détail des critères</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr><th className="pb-2 font-medium">Critère</th><th className="pb-2 font-medium">Mesure</th><th className="w-32 pb-2 font-medium">Note</th><th className="pb-2 text-right font-medium">Poids</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {criteria.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 pr-3 font-medium whitespace-nowrap">{c.id}. {c.label}</td>
                  <td className="py-2 pr-3 text-slate-500">{c.detail}</td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <Bar value={c.score} className={c.score < 1 ? '[&>div]:bg-amber-500' : '[&>div]:bg-emerald-500'} />
                      <span className="w-9 text-right tabular-nums">{c.score.toFixed(2)}</span>
                    </div>
                  </td>
                  <td className="py-2 text-right text-slate-500 tabular-nums">{c.weight.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card className="mb-6">
        <h2 className="mb-3 font-semibold text-slate-900">Recommandations</h2>
        {recommendations.length ? (
          <ol className="space-y-2 text-sm">
            {recommendations.map((r) => (
              <li key={r.criterion} className="flex gap-3"><Chip tone="amber">{r.criterion}</Chip><span>{r.text}</span></li>
            ))}
          </ol>
        ) : <p className="text-sm text-slate-500">Tous les critères sont satisfaits.</p>}
        {skills?.length > 0 && (
          <p className="mt-4 text-sm text-slate-600"><span className="font-medium">Compétences reconnues :</span> {skills.join(', ')}</p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">CV original</h2>
          <div className="max-h-[80vh] overflow-auto rounded-xl bg-slate-200 p-4">
            <CvPreview content={cv.data.content} template={cv.data.template} />
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">Texte extrait (vue ATS)</h2>
          <pre className="max-h-[80vh] overflow-auto rounded-xl bg-slate-900 p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-slate-100">
            {extractedText || '(aucun texte extrait : un ATS ne verrait rien de ce CV)'}
          </pre>
        </div>
      </div>
    </>
  )
}
