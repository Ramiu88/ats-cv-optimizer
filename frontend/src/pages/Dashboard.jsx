import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { emptyCvContent } from '../cv/model'
import { Alert, Button, Card, Empty, PageHeader, Spinner, pct, scoreColor, useAsync } from '../components/ui'

const fmtDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Dashboard() {
  const navigate = useNavigate()
  const fileRef = useRef(null)
  const [error, setError] = useState('')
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

  const createCv = run(async () => {
    const cv = await api.createCv({ title: 'Nouveau CV', template: 'classic', content: emptyCvContent() })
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

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        subtitle="Vos CV et vos postes cibles."
        actions={
          <>
            <input ref={fileRef} type="file" accept=".pdf,.docx" hidden onChange={importFile} />
            <Button variant="secondary" onClick={() => fileRef.current.click()}>Importer PDF / DOCX</Button>
            <Button onClick={createCv}>+ Nouveau CV</Button>
          </>
        }
      />
      <div className="mb-4"><Alert>{error}</Alert></div>

      <section className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">Mes CV</h2>
          {cvs.loading ? <Spinner /> : cvs.error ? <Alert>{cvs.error.message}</Alert> : !cvs.data.length ? (
            <Empty title="Aucun CV pour l’instant">Créez un CV dans l’éditeur ou importez un fichier existant.</Empty>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {cvs.data.map((cv) => (
                <Card key={cv.id} className="flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/cv/${cv.id}`} className="font-medium text-slate-900 hover:text-brand-600">{cv.title}</Link>
                    <div className="text-right">
                      <div className={`text-lg font-semibold ${scoreColor(cv.lastScore)}`}>{pct(cv.lastScore)}</div>
                      <div className="text-[11px] text-slate-400">dernier score</div>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">Modifié le {fmtDate(cv.updatedAt)}</p>
                  <div className="mt-4 flex flex-wrap gap-1 border-t border-slate-100 pt-3">
                    <Link to={`/cv/${cv.id}`} className="rounded-lg px-2 py-1 text-sm text-brand-600 hover:bg-brand-50">Modifier</Link>
                    <Link to={`/cv/${cv.id}/ats`} className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100">Vue ATS</Link>
                    <Link to={`/offres?cv=${cv.id}`} className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100">Offres</Link>
                    <button onClick={() => duplicate(cv.id)} className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100">Dupliquer</button>
                    <button onClick={() => remove(cv)} className="ml-auto rounded-lg px-2 py-1 text-sm text-red-600 hover:bg-red-50">Supprimer</button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Postes cibles</h2>
            <Link to="/postes" className="text-sm text-brand-600">Tout voir</Link>
          </div>
          {jobs.loading ? <Spinner /> : !jobs.data?.length ? (
            <Empty title="Aucun poste cible">
              <Link to="/postes" className="text-brand-600">Définissez un poste</Link> à partir de plusieurs offres pour voir les compétences demandées.
            </Empty>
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
