// Every candidate action is reachable directly from here (report, ch. 2 §6):
// create / import / edit a CV, create a target job, compare, analyse ATS
// readability, recommended offers, export, history.
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { TEMPLATES, emptyCvContent } from '../cv/model'
import ExportMenu from '../components/ExportMenu'
import { Alert, Button, Card, Empty, Field, PageHeader, Spinner, pct, scoreColor, useAsync } from '../components/ui'

const fmtDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
const action = 'rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100'

function NewCvDialog({ onCancel, onCreate }) {
  const [title, setTitle] = useState('Mon CV')
  const [template, setTemplate] = useState(TEMPLATES[0].id)
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="new-cv-title">
      <Card className="w-full max-w-lg">
        <form onSubmit={(e) => { e.preventDefault(); onCreate({ title, template }) }} className="space-y-4">
          <h2 id="new-cv-title" className="text-lg font-semibold text-slate-900">Créer un CV</h2>
          <Field label="Titre du CV" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
          <fieldset>
            <legend className="mb-2 text-xs font-medium text-slate-600">Modèle — tous sur une seule colonne, lisibles par les ATS</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {TEMPLATES.map((t) => (
                <label key={t.id} className={`cursor-pointer rounded-lg p-3 text-sm ring-1 ${template === t.id ? 'bg-brand-50 ring-2 ring-brand-500' : 'ring-slate-200 hover:bg-slate-50'}`}>
                  <input type="radio" name="template" value={t.id} checked={template === t.id} onChange={() => setTemplate(t.id)} className="sr-only" />
                  <span className="block font-medium text-slate-900">{t.name}</span>
                  <span className="text-xs text-slate-500">{t.description}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onCancel}>Annuler</Button>
            <Button>Créer et ouvrir l’éditeur</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

function CvCard({ cv, jobs, onDuplicate, onDelete, onError }) {
  const navigate = useNavigate()
  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/cv/${cv.id}`} className="font-medium text-slate-900 hover:text-brand-600">{cv.title}</Link>
          <p className="mt-0.5 text-xs text-slate-400">Modifié le {fmtDate(cv.updatedAt)}</p>
        </div>
        <div className="flex gap-4 text-right">
          <div>
            <div className={`text-lg font-semibold ${scoreColor(cv.lastMatchingScore)}`}>{pct(cv.lastMatchingScore)}</div>
            <div className="text-[11px] text-slate-400">matching</div>
          </div>
          <div>
            <div className={`text-lg font-semibold ${scoreColor(cv.lastReadabilityScore == null ? null : cv.lastReadabilityScore / 100)}`}>
              {cv.lastReadabilityScore == null ? '—' : Math.round(cv.lastReadabilityScore)}
            </div>
            <div className="text-[11px] text-slate-400">lisibilité /100</div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
        <Link to={`/cv/${cv.id}`} className="rounded-lg px-2 py-1 text-sm text-brand-600 hover:bg-brand-50">Modifier</Link>
        <Link to={`/cv/${cv.id}/lisibilite`} className={action}>Lisibilité ATS</Link>
        <Link to={`/offres?cv=${cv.id}`} className={action}>Offres</Link>
        <Link to={`/cv/${cv.id}/historique`} className={action}>Historique</Link>
        <ExportMenu getCv={() => api.getCv(cv.id)} onError={onError} buttonClass={action} />
        <button onClick={onDuplicate} className={action}>Dupliquer</button>
        <button onClick={onDelete} className="ml-auto rounded-lg px-2 py-1 text-sm text-red-600 hover:bg-red-50">Supprimer</button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
        Comparer à
        <select
          className="flex-1 rounded-lg bg-white px-2 py-1 text-sm ring-1 ring-slate-300 disabled:opacity-50"
          value=""
          disabled={!jobs?.length}
          onChange={(e) => e.target.value && navigate(`/postes/${e.target.value}/comparaison/${cv.id}`)}
        >
          <option value="">{jobs?.length ? 'choisir un poste cible…' : 'aucun poste cible'}</option>
          {jobs?.map((j) => <option key={j.id} value={j.id} disabled={!j.offerCount}>{j.title}{!j.offerCount ? ' (aucune offre)' : ''}</option>)}
        </select>
      </label>
    </Card>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const fileRef = useRef(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [jobTitle, setJobTitle] = useState('')
  const cvs = useAsync(() => api.listCvs(), [])
  const jobs = useAsync(() => api.listTargetJobs(), [])

  const run = (fn) => async (...args) => {
    setError('')
    try {
      await fn(...args)
    } catch (e) {
      setError(e.message)
    }
  }

  const createCv = run(async ({ title, template }) => {
    const cv = await api.createCv({ title, template, content: emptyCvContent() })
    navigate(`/cv/${cv.id}`)
  })
  const duplicate = run(async (id) => {
    await api.duplicateCv(id)
    cvs.reload()
  })
  const remove = run(async (cv) => {
    if (!window.confirm(`Supprimer « ${cv.title} » ?`)) return
    await api.deleteCv(cv.id)
    cvs.reload()
  })
  const importFile = run(async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const cv = await api.importCv(file)
    navigate(`/cv/${cv.id}`)
  })
  const createJob = run(async (e) => {
    e.preventDefault()
    const job = await api.createTargetJob({ title: jobTitle })
    navigate(`/postes/${job.id}`)
  })

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        subtitle="Vos CV, vos postes cibles et toutes les analyses, accessibles d’ici."
        actions={
          <>
            <input ref={fileRef} type="file" accept=".pdf,.docx" hidden onChange={importFile} />
            <Button variant="secondary" onClick={() => fileRef.current.click()}>Importer PDF / DOCX</Button>
            <Button onClick={() => setCreating(true)}>+ Nouveau CV</Button>
          </>
        }
      />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {creating && <NewCvDialog onCancel={() => setCreating(false)} onCreate={createCv} />}

      <section className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">Mes CV</h2>
          {cvs.loading ? <Spinner /> : cvs.error ? <Alert>{cvs.error.message}</Alert> : !cvs.data.length ? (
            <Empty title="Aucun CV pour l’instant">Créez un CV dans l’éditeur ou importez un fichier existant.</Empty>
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {cvs.data.map((cv) => (
                <CvCard key={cv.id} cv={cv} jobs={jobs.data} onError={setError} onDuplicate={() => duplicate(cv.id)} onDelete={() => remove(cv)} />
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Postes cibles</h2>
            <Link to="/postes" className="text-sm text-brand-600">Tout voir</Link>
          </div>
          <form onSubmit={createJob} className="mb-3 flex gap-2">
            <Field className="flex-1" aria-label="Nouveau poste cible" placeholder="Nouveau poste, ex. Développeur Java junior" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required />
            <Button>Créer</Button>
          </form>
          {jobs.loading ? <Spinner /> : !jobs.data?.length ? (
            <Empty title="Aucun poste cible">Regroupez plusieurs offres pour un même poste afin de voir les compétences les plus demandées.</Empty>
          ) : (
            <Card className="divide-y divide-slate-100 p-0">
              {jobs.data.map((j) => (
                <Link key={j.id} to={`/postes/${j.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50">
                  <span className="font-medium text-slate-800">{j.title}</span>
                  <span className="text-xs text-slate-400">{j.offerCount} offre{j.offerCount > 1 ? 's' : ''}</span>
                </Link>
              ))}
            </Card>
          )}
        </div>
      </section>
    </>
  )
}
