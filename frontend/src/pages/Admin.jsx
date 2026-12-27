import { useState } from 'react'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Card, Field, PageHeader, Spinner, useAsync } from '../components/ui'

function useForm(initial) {
  const [values, setValues] = useState(initial)
  const bind = (k) => ({ value: values[k], onChange: (e) => setValues({ ...values, [k]: e.target.value }) })
  return { values, bind, reset: () => setValues(initial) }
}

function SkillsTab() {
  const skills = useAsync(() => api.listSkills(), [])
  const form = useForm({ label: '', category: '', variantsFr: '', variantsEn: '' })
  const [error, setError] = useState('')
  const [q, setQ] = useState('')

  const add = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.createSkill(form.values)
      form.reset()
      skills.reload()
    } catch (err) {
      setError(err.message)
    }
  }
  const remove = async (s) => {
    if (!window.confirm(`Supprimer « ${s.label} » du référentiel ?`)) return
    await api.deleteSkill(s.id).catch((e) => setError(e.message))
    skills.reload()
  }

  const list = (skills.data || []).filter((s) =>
    [s.label, s.category, ...s.variantsFr, ...s.variantsEn].join(' ').toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={add} className="grid items-end gap-3 md:grid-cols-5">
          <Field label="Compétence" required {...form.bind('label')} />
          <Field label="Catégorie" placeholder="Framework" {...form.bind('category')} />
          <Field label="Variantes FR" placeholder="gestion de projet, pilotage" {...form.bind('variantsFr')} />
          <Field label="Variantes EN" placeholder="project management" {...form.bind('variantsEn')} />
          <Button>Ajouter</Button>
        </form>
        {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      </Card>
      <Field placeholder="Rechercher une compétence…" value={q} onChange={(e) => setQ(e.target.value)} />
      {skills.loading ? <Spinner /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr><th className="px-4 py-2">Compétence</th><th className="px-4 py-2">Catégorie</th><th className="px-4 py-2">Variantes FR</th><th className="px-4 py-2">Variantes EN</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2 font-medium">{s.label}</td>
                  <td className="px-4 py-2 text-slate-500">{s.category}</td>
                  <td className="px-4 py-2 text-slate-600">{s.variantsFr.join(', ')}</td>
                  <td className="px-4 py-2 text-slate-600">{s.variantsEn.join(', ')}</td>
                  <td className="px-4 py-2 text-right"><button onClick={() => remove(s)} className="text-red-500 hover:underline">Supprimer</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}

function CatalogTab() {
  const offers = useAsync(() => api.listCatalog(), [])
  const form = useForm({ title: '', company: '', location: '', text: '' })
  const [error, setError] = useState('')

  const add = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.createCatalogOffer(form.values)
      form.reset()
      offers.reload()
    } catch (err) {
      setError(err.message)
    }
  }
  const remove = async (o) => {
    if (!window.confirm(`Retirer « ${o.title} » du catalogue ?`)) return
    await api.deleteCatalogOffer(o.id).catch((e) => setError(e.message))
    offers.reload()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <form onSubmit={add} className="space-y-3">
          <h2 className="font-semibold text-slate-900">Ajouter une offre au catalogue</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label="Intitulé" required {...form.bind('title')} />
            <Field label="Entreprise" {...form.bind('company')} />
            <Field label="Ville" {...form.bind('location')} />
          </div>
          <Field textarea rows={8} label="Texte de l’offre" required {...form.bind('text')} />
          <Button>Ajouter</Button>
          {error && <Alert>{error}</Alert>}
        </form>
      </Card>
      <div className="space-y-2">
        {offers.loading ? <Spinner /> : offers.data?.map((o) => (
          <Card key={o.id} className="flex items-start justify-between gap-3 text-sm">
            <div>
              <p className="font-medium text-slate-900">{o.title}</p>
              <p className="text-slate-500">{[o.company, o.location].filter(Boolean).join(' · ')}</p>
            </div>
            <button onClick={() => remove(o)} className="text-red-500 hover:underline">Retirer</button>
          </Card>
        ))}
      </div>
    </div>
  )
}

function UsersTab() {
  const { user: me } = useAuth()
  const users = useAsync(() => api.listUsers(), [])
  const [error, setError] = useState('')
  const remove = async (u) => {
    if (!window.confirm(`Supprimer le compte de ${u.email} ainsi que ses CV et postes cibles ?`)) return
    setError('')
    try {
      await api.deleteUser(u.id)
      users.reload()
    } catch (e) {
      setError(e.message)
    }
  }
  if (users.loading) return <Spinner />
  if (users.error) return <Alert>{users.error.message}</Alert>
  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr><th className="px-4 py-2">Nom</th><th className="px-4 py-2">E-mail</th><th className="px-4 py-2">Rôle</th><th className="px-4 py-2">CV</th><th className="px-4 py-2">Postes cibles</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.data.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2 font-medium">{u.name}</td>
                <td className="px-4 py-2 text-slate-600">{u.email}</td>
                <td className="px-4 py-2 text-slate-500">{u.role === 'admin' ? 'Administrateur' : 'Candidat'}</td>
                <td className="px-4 py-2 text-slate-500">{u.cvCount}</td>
                <td className="px-4 py-2 text-slate-500">{u.targetJobCount}</td>
                <td className="px-4 py-2 text-right">
                  {u.id !== me?.id && <button onClick={() => remove(u)} className="text-red-500 hover:underline">Supprimer</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

export default function Admin() {
  const [tab, setTab] = useState('skills')
  const tabCls = (t) => `rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`
  return (
    <>
      <PageHeader title="Administration" subtitle="Référentiel de compétences bilingue, catalogue d’offres utilisé pour la recommandation et comptes." />
      <div className="mb-5 inline-flex gap-1 rounded-xl bg-slate-200/70 p-1">
        <button className={tabCls('skills')} onClick={() => setTab('skills')}>Référentiel de compétences</button>
        <button className={tabCls('catalog')} onClick={() => setTab('catalog')}>Catalogue d’offres</button>
        <button className={tabCls('users')} onClick={() => setTab('users')}>Comptes</button>
      </div>
      {tab === 'skills' ? <SkillsTab /> : tab === 'catalog' ? <CatalogTab /> : <UsersTab />}
    </>
  )
}
