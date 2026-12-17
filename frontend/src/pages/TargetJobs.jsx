import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { Alert, Button, Card, Empty, Field, PageHeader, Spinner, useAsync } from '../components/ui'

export default function TargetJobs() {
  const navigate = useNavigate()
  const jobs = useAsync(() => api.listTargetJobs(), [])
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  const create = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const job = await api.createTargetJob({ title })
      navigate(`/postes/${job.id}`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <PageHeader title="Postes cibles" subtitle="Regroupez plusieurs offres pour un même poste et découvrez les compétences les plus demandées." />
      <Card className="mb-6">
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <Field className="min-w-64 flex-1" label="Nouveau poste cible" placeholder="Développeur Java junior" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Button>Créer</Button>
        </form>
        {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      </Card>

      {jobs.loading ? <Spinner /> : jobs.error ? <Alert>{jobs.error.message}</Alert> : !jobs.data.length ? (
        <Empty title="Aucun poste cible">Créez-en un ci-dessus, puis collez-y le texte de plusieurs offres.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.data.map((j) => (
            <Link key={j.id} to={`/postes/${j.id}`}>
              <Card className="transition hover:ring-brand-500">
                <p className="font-medium text-slate-900">{j.title}</p>
                <p className="mt-1 text-sm text-slate-500">{j.offerCount} offre{j.offerCount > 1 ? 's' : ''} analysée{j.offerCount > 1 ? 's' : ''}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
