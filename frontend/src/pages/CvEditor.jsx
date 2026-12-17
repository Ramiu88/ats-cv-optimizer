import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import CvPreview from '../cv/CvPreview'
import { TEMPLATES, blankItem } from '../cv/model'
import { Alert, Button, Card, Field, Select, Spinner } from '../components/ui'

const SAVE_DELAY = 800

function Section({ title, children, onAdd, addLabel }) {
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {onAdd && <Button variant="ghost" className="text-brand-600" onClick={onAdd}>+ {addLabel}</Button>}
      </div>
      {children}
    </Card>
  )
}

function ItemBox({ onRemove, onUp, children }) {
  return (
    <div className="relative rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
      <div className="absolute top-2 right-2 flex gap-1 text-xs">
        {onUp && <button onClick={onUp} title="Monter" className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-200">↑</button>}
        <button onClick={onRemove} title="Supprimer" className="rounded px-1.5 py-0.5 text-red-500 hover:bg-red-50">✕</button>
      </div>
      <div className="grid gap-2 pr-12 sm:grid-cols-2">{children}</div>
    </div>
  )
}

export default function CvEditor() {
  const { id } = useParams()
  const [cv, setCv] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('saved') // saved | dirty | saving | error
  const [exporting, setExporting] = useState(false)
  const timer = useRef(null)
  const latest = useRef(null)

  useEffect(() => {
    api.getCv(id).then(setCv).catch((e) => setError(e.message))
  }, [id])

  // Debounced autosave whenever the CV changes locally.
  const persist = async () => {
    setStatus('saving')
    try {
      const { title, template, content } = latest.current
      await api.updateCv(id, { title, template, content })
      setStatus('saved')
    } catch (e) {
      setStatus('error')
      setError(e.message)
    }
  }
  const update = (fn) => {
    setCv((prev) => {
      const next = structuredClone(prev)
      fn(next)
      latest.current = next
      return next
    })
    setStatus('dirty')
    clearTimeout(timer.current)
    timer.current = setTimeout(persist, SAVE_DELAY)
  }
  useEffect(() => () => {
    // Flush a pending save when leaving the page.
    if (timer.current) {
      clearTimeout(timer.current)
      if (latest.current) api.updateCv(id, latest.current).catch(() => {})
    }
  }, [id])

  if (error && !cv) return <Alert>{error}</Alert>
  if (!cv) return <Spinner />

  const c = cv.content
  const setProfile = (k) => (e) => update((d) => { d.content.profile[k] = e.target.value })
  const setItem = (list, i, k) => (e) => update((d) => { d.content[list][i][k] = e.target.value })
  const addItem = (list) => () => update((d) => { d.content[list].push(blankItem[list]()) })
  const removeItem = (list, i) => () => update((d) => { d.content[list].splice(i, 1) })
  const moveUp = (list, i) => i > 0 ? () => update((d) => {
    const arr = d.content[list]
    ;[arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]
  }) : undefined

  const exportPdf = async () => {
    setExporting(true)
    try {
      const { downloadCvPdf } = await import('../cv/CvPdf')
      await downloadCvPdf(cv)
    } catch (e) {
      setError(`Export PDF impossible : ${e.message}`)
    } finally {
      setExporting(false)
    }
  }

  const statusText = { saved: 'Enregistré', dirty: 'Modifications…', saving: 'Enregistrement…', error: 'Erreur d’enregistrement' }[status]

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Field className="min-w-64 flex-1" label="Titre du CV" value={cv.title} onChange={(e) => update((d) => { d.title = e.target.value })} />
        <Select label="Modèle (tous lisibles par les ATS)" value={cv.template} onChange={(e) => update((d) => { d.template = e.target.value })}>
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.description}</option>)}
        </Select>
        <span className={`pb-2 text-xs ${status === 'error' ? 'text-red-600' : 'text-slate-400'}`}>{statusText}</span>
        <div className="ml-auto flex gap-2">
          <Link to={`/cv/${id}/ats`}><Button variant="secondary">Vue ATS</Button></Link>
          <Button onClick={exportPdf} disabled={exporting}>{exporting ? 'Export…' : 'Exporter en PDF'}</Button>
        </div>
      </div>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          <Section title="Profil">
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Nom complet" value={c.profile.fullName} onChange={setProfile('fullName')} />
              <Field label="Titre / poste visé" value={c.profile.headline} onChange={setProfile('headline')} placeholder="Développeur Java junior" />
              <Field label="E-mail" type="email" value={c.profile.email} onChange={setProfile('email')} />
              <Field label="Téléphone" value={c.profile.phone} onChange={setProfile('phone')} />
              <Field label="Ville" value={c.profile.location} onChange={setProfile('location')} />
              <Field label="Liens (LinkedIn, GitHub…)" value={c.profile.links} onChange={setProfile('links')} />
              <Field className="sm:col-span-2" textarea label="Résumé" value={c.profile.summary} onChange={setProfile('summary')} />
            </div>
          </Section>

          <Section title="Expériences" onAdd={addItem('experiences')} addLabel="Expérience">
            {c.experiences.map((e, i) => (
              <ItemBox key={i} onRemove={removeItem('experiences', i)} onUp={moveUp('experiences', i)}>
                <Field label="Poste" value={e.title} onChange={setItem('experiences', i, 'title')} />
                <Field label="Entreprise" value={e.company} onChange={setItem('experiences', i, 'company')} />
                <Field label="Début" value={e.start} onChange={setItem('experiences', i, 'start')} placeholder="06/2025" />
                <Field label="Fin" value={e.end} onChange={setItem('experiences', i, 'end')} placeholder="09/2025 ou Présent" />
                <Field className="sm:col-span-2" label="Lieu" value={e.location} onChange={setItem('experiences', i, 'location')} />
                <Field className="sm:col-span-2" textarea label="Réalisations (une par ligne)" value={e.bullets} onChange={setItem('experiences', i, 'bullets')}
                  hint="Commencez par un verbe d’action et chiffrez vos résultats." />
              </ItemBox>
            ))}
          </Section>

          <Section title="Formation" onAdd={addItem('education')} addLabel="Formation">
            {c.education.map((e, i) => (
              <ItemBox key={i} onRemove={removeItem('education', i)} onUp={moveUp('education', i)}>
                <Field label="Diplôme" value={e.degree} onChange={setItem('education', i, 'degree')} />
                <Field label="Établissement" value={e.school} onChange={setItem('education', i, 'school')} />
                <Field label="Début" value={e.start} onChange={setItem('education', i, 'start')} />
                <Field label="Fin" value={e.end} onChange={setItem('education', i, 'end')} />
                <Field className="sm:col-span-2" label="Détails" value={e.details} onChange={setItem('education', i, 'details')} />
              </ItemBox>
            ))}
          </Section>

          <Section title="Compétences">
            <Field textarea value={c.skills} onChange={(e) => update((d) => { d.content.skills = e.target.value })}
              placeholder="Java, Spring Boot, API REST, SQL, Git, Docker, Scrum"
              hint="Reprenez les termes exacts des offres : c’est ce que l’ATS recherche." />
          </Section>

          <Section title="Projets" onAdd={addItem('projects')} addLabel="Projet">
            {c.projects.map((p, i) => (
              <ItemBox key={i} onRemove={removeItem('projects', i)} onUp={moveUp('projects', i)}>
                <Field className="sm:col-span-2" label="Nom" value={p.name} onChange={setItem('projects', i, 'name')} />
                <Field className="sm:col-span-2" textarea label="Description" value={p.description} onChange={setItem('projects', i, 'description')} />
              </ItemBox>
            ))}
          </Section>

          <Section title="Langues" onAdd={addItem('languages')} addLabel="Langue">
            {c.languages.map((l, i) => (
              <ItemBox key={i} onRemove={removeItem('languages', i)} onUp={moveUp('languages', i)}>
                <Field label="Langue" value={l.name} onChange={setItem('languages', i, 'name')} />
                <Field label="Niveau" value={l.level} onChange={setItem('languages', i, 'level')} placeholder="Courant, B2…" />
              </ItemBox>
            ))}
          </Section>
        </div>

        <div className="xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-auto">
          <div className="rounded-xl bg-slate-200 p-4">
            <CvPreview content={c} template={cv.template} />
          </div>
        </div>
      </div>
    </div>
  )
}
