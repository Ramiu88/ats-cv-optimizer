import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import CvPreview from '../cv/CvPreview'
import { Alert, Button, Card, Chip, PageHeader, Spinner, useAsync } from '../components/ui'

export default function AtsView() {
  const { id } = useParams()
  const cv = useAsync(() => api.getCv(id), [id])
  const ats = useAsync(() => api.getAtsView(id), [id])

  if (cv.loading || ats.loading) return <Spinner />
  if (cv.error || ats.error) return <Alert>{(cv.error || ats.error).message}</Alert>
  const { extractedText, checks, skills } = ats.data
  const passed = checks.filter((c) => c.ok).length

  return (
    <>
      <PageHeader
        title={`Vue ATS — ${cv.data.title}`}
        subtitle="À gauche, votre CV tel que vous le voyez ; à droite, le texte qu’un logiciel de recrutement en extrait."
        actions={<Link to={`/cv/${id}`}><Button variant="secondary">Modifier le CV</Button></Link>}
      />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="font-semibold text-slate-900">Lisibilité : {passed}/{checks.length} vérifications réussies</p>
          <ul className="flex flex-wrap gap-1.5">
            {checks.map((c) => (
              <li key={c.label} title={c.ok ? '' : c.fix}><Chip tone={c.ok ? 'green' : 'red'}>{c.ok ? '✓' : '✕'} {c.label}</Chip></li>
            ))}
          </ul>
        </div>
        {skills.length > 0 && (
          <p className="mt-3 text-sm text-slate-600">
            <span className="font-medium">Compétences reconnues :</span> {skills.join(', ')}
          </p>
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
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">Texte extrait par l’ATS</h2>
          <pre className="max-h-[80vh] overflow-auto rounded-xl bg-slate-900 p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-slate-100">
            {extractedText || '(aucun texte extrait : un ATS ne verrait rien de ce CV)'}
          </pre>
        </div>
      </div>
    </>
  )
}
