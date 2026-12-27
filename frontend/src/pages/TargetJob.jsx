import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { Alert, Bar, Button, Card, Empty, Field, PageHeader, Select, Spinner, useAsync } from '../components/ui'

function groupByCategory(reqs) {
  const groups = new Map()
  for (const r of reqs) groups.set(r.category, [...(groups.get(r.category) || []), r])
  return [...groups.entries()].sort((a, b) => b[1][0].freq - a[1][0].freq)
}

export default function TargetJob() {
  const { id } = useParams()
  const navigate = useNavigate()
  const job = useAsync(() => api.getTargetJob(id), [id])
  const cvs = useAsync(() => api.listCvs(), [])
  const [offer, setOffer] = useState({ title: '', company: '', text: '' })
  const [cvId, setCvId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const act = async (fn) => {
    setError('')
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const addOffer = (e) => {
    e.preventDefault()
    act(async () => {
      job.setData(await api.addOffer(id, offer))
      setOffer({ title: '', company: '', text: '' })
    })
  }
  const removeOffer = (offerId) => act(async () => job.setData(await api.removeOffer(id, offerId)))
  const removeJob = () => {
    if (!window.confirm('Supprimer ce poste cible et ses offres ?')) return
    act(async () => {
      await api.deleteTargetJob(id)
      navigate('/postes')
    })
  }

  if (job.loading && !job.data) return <Spinner />
  if (job.error) return <Alert>{job.error.message}</Alert>
  const { title, offers, requirements } = job.data
  const n = offers.length
  const selectedCv = cvId || cvs.data?.[0]?.id || ''

  return (
    <>
      <PageHeader
        title={title}
        subtitle={`${n} offre${n > 1 ? 's' : ''} analysée${n > 1 ? 's' : ''} · ${requirements.length} compétences repérées`}
        actions={<Button variant="danger" onClick={removeJob}>Supprimer le poste</Button>}
      />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <Card className="mb-6 flex flex-wrap items-end gap-3 bg-brand-50/50">
        <div className="min-w-60 flex-1">
          <p className="font-medium text-slate-900">Comparer un CV à ce poste</p>
          <p className="text-sm text-slate-500">Score hybride (couverture + sémantique), compétences présentes, probablement couvertes et manquantes.</p>
        </div>
        {cvs.data?.length ? (
          <>
            <Select value={selectedCv} onChange={(e) => setCvId(e.target.value)}>
              {cvs.data.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
            <Button disabled={!n} onClick={() => navigate(`/postes/${id}/comparaison/${selectedCv}`)}>Comparer</Button>
          </>
        ) : <span className="text-sm text-slate-500">Créez d’abord un CV.</span>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Compétences demandées</h2>
          {!n ? (
            <Empty title="Aucune offre analysée">Collez le texte de plusieurs offres pour ce poste (5 à 10 idéalement).</Empty>
          ) : !requirements.length ? (
            <Empty title="Aucune compétence reconnue">Les offres ne contiennent aucune compétence du référentiel.</Empty>
          ) : (
            groupByCategory(requirements).map(([cat, reqs]) => (
              <Card key={cat}>
                <h3 className="mb-3 text-sm font-semibold text-slate-700">{cat}</h3>
                <ul className="space-y-2">
                  {reqs.map((r) => (
                    <li key={r.skillId} className="grid grid-cols-[10rem_1fr_6rem] items-center gap-3 text-sm">
                      <span className="truncate font-medium">{r.label}</span>
                      <Bar value={r.weight} />
                      <span className="text-right text-slate-500">{r.freq} offre{r.freq > 1 ? 's' : ''} sur {n}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Offres</h2>
          <Card>
            <form onSubmit={addOffer} className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Intitulé" value={offer.title} onChange={(e) => setOffer({ ...offer, title: e.target.value })} />
                <Field label="Entreprise" value={offer.company} onChange={(e) => setOffer({ ...offer, company: e.target.value })} />
              </div>
              <Field textarea label="Texte de l’offre" rows={6} required value={offer.text} onChange={(e) => setOffer({ ...offer, text: e.target.value })}
                placeholder="Collez ici la description complète de l’offre…" />
              <Button disabled={busy}>{busy ? 'Analyse…' : 'Ajouter et analyser'}</Button>
            </form>
          </Card>
          {offers.map((o) => (
            <Card key={o.id} className="text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900">{o.title}</p>
                  {o.company && <p className="text-slate-500">{o.company}</p>}
                </div>
                <button onClick={() => removeOffer(o.id)} className="rounded px-1.5 text-red-500 hover:bg-red-50" title="Retirer">✕</button>
              </div>
              <p className="mt-2 line-clamp-3 text-slate-600">{o.text}</p>
            </Card>
          ))}
        </div>
      </div>
    </>
  )
}
