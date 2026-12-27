// In-browser mock of the Express API, persisted in localStorage. It mirrors
// the routes the real backend will expose so pages don't need to change when
// it lands. Demo admin account: admin@demo.ma / admin123.
import { seedSkills, seedCatalog } from './seed'
import { cvToText, dateStats } from '../cv/model'
import {
  ALPHA, THETA, READABILITY_WEIGHTS,
  analyzeOffers, coverageScore, extractSkills, hybrid, readabilityScore, semanticScore,
} from '../lib/nlpLite'

const DB_KEY = 'ats.mockdb'
const RECOMMENDATION_MIN_SCORE = 0.15
const RECOMMENDATION_LIMIT = 10
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms))
const uid = () => Math.random().toString(36).slice(2, 10)
const now = () => new Date().toISOString()

class MockError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function hash(password) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function load() {
  const raw = localStorage.getItem(DB_KEY)
  if (raw) return JSON.parse(raw)
  const db = {
    users: [{ id: 'admin', name: 'Administrateur', email: 'admin@demo.ma', role: 'admin', password: await hash('admin123'), createdAt: now() }],
    cvs: [],
    targetJobs: [],
    skills: seedSkills,
    offers: seedCatalog,
  }
  save(db)
  return db
}
const save = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db))

const publicUser = ({ password: _p, ...u }) => u
const cvSummary = ({ content: _c, history: _h, ...cv }) => cv
const skillsById = (db) => new Map(db.skills.map((s) => [s.id, s]))
const withLabel = (db, r) => {
  const s = db.skills.find((x) => x.id === r.skillId)
  return { ...r, label: s?.label ?? r.skillId, category: s?.category ?? 'Autre' }
}

function jobView(db, job) {
  const offers = job.offerIds.map((id) => db.offers.find((o) => o.id === id)).filter(Boolean)
  const requirements = analyzeOffers(offers, db.skills).map((r) => withLabel(db, r))
  return { ...job, offers, requirements, offerCount: offers.length }
}

/** S_comp, S_sém and S between a CV and a set of offers with their requirements. */
function match(db, cv, offers, requirements) {
  const text = cvToText(cv.content)
  const cvSkills = extractSkills(text, db.skills)
  const coverage = coverageScore(requirements, cvSkills, text, skillsById(db), THETA)
  // Eq. 3.5 averages over every offer segment, so the offers are pooled.
  const semantic = semanticScore(text, offers.map((o) => o.text).join('\n'))
  return {
    scores: { coverage: coverage.score, semantic, hybrid: hybrid(coverage.score, semantic, ALPHA) },
    items: coverage.items.map((x) => withLabel(db, x)),
  }
}

function readability(cv) {
  const text = cvToText(cv.content)
  // Every editor template is single-column; real layout analysis (word
  // positions from pdfplumber) only exists in the NLP service.
  const result = readabilityScore(text, { layout: { twoColumnLineShare: 0 }, dates: dateStats(cv.content) })
  return { ...result, extractedText: text }
}

function addHistory(cv, entry) {
  cv.history = [...(cv.history || []), { id: uid(), at: now(), ...entry }]
}

const routes = [
  // ---------- Auth ----------
  ['POST', '/auth/register', async (db, { body }) => {
    const email = body.email?.trim().toLowerCase()
    if (!email || !body.password || body.password.length < 8)
      throw new MockError('E-mail et mot de passe (8 caractères minimum) requis.', 400)
    if (db.users.some((u) => u.email === email)) throw new MockError('Cette adresse e-mail est déjà utilisée.', 409)
    const user = { id: uid(), name: body.name?.trim() || email, email, role: 'candidate', password: await hash(body.password), createdAt: now() }
    db.users.push(user)
    return { token: `mock.${user.id}`, user: publicUser(user) }
  }],
  ['POST', '/auth/login', async (db, { body }) => {
    const user = db.users.find((u) => u.email === body.email?.trim().toLowerCase())
    if (!user || user.password !== (await hash(body.password || ''))) throw new MockError('Identifiants incorrects.', 401)
    return { token: `mock.${user.id}`, user: publicUser(user) }
  }],
  ['GET', '/auth/me', (db, { user }) => publicUser(user)],
  ['DELETE', '/auth/me', (db, { user }) => {
    deleteUserData(db, user.id)
    return null
  }],

  // ---------- CVs ----------
  ['GET', '/cvs', (db, { user }) =>
    db.cvs.filter((c) => c.userId === user.id).map(cvSummary).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))],
  ['POST', '/cvs/import', () => {
    throw new MockError('L’import PDF/DOCX nécessite le service NLP (indisponible en mode démo).', 501)
  }],
  ['POST', '/cvs', (db, { user, body }) => {
    const cv = {
      id: uid(), userId: user.id, title: body.title || 'Mon CV', template: body.template || 'classic', content: body.content,
      lastMatchingScore: null, lastReadabilityScore: null, history: [], updatedAt: now(),
    }
    db.cvs.push(cv)
    return cv
  }],
  ['GET', '/cvs/:id', (db, { cv }) => cv],
  ['PUT', '/cvs/:id', (db, { cv, body }) => {
    Object.assign(cv, { title: body.title ?? cv.title, template: body.template ?? cv.template, content: body.content ?? cv.content, updatedAt: now() })
    return cv
  }],
  ['DELETE', '/cvs/:id', (db, { cv }) => {
    db.cvs = db.cvs.filter((c) => c.id !== cv.id)
    return null
  }],
  ['POST', '/cvs/:id/duplicate', (db, { cv }) => {
    const copy = {
      ...structuredClone(cv), id: uid(), title: `${cv.title} (copie)`,
      lastMatchingScore: null, lastReadabilityScore: null, history: [], updatedAt: now(),
    }
    db.cvs.push(copy)
    return cvSummary(copy)
  }],
  ['POST', '/cvs/:id/readability', (db, { cv }) => {
    const r = readability(cv)
    const skills = [...extractSkills(r.extractedText, db.skills)].map((id) => withLabel(db, { skillId: id }).label)
    cv.lastReadabilityScore = r.score
    addHistory(cv, { type: 'readability', score: r.score, criteria: r.criteria.map(({ id, score }) => ({ id, score })), params: { weights: READABILITY_WEIGHTS } })
    return { ...r, skills, params: { weights: READABILITY_WEIGHTS }, createdAt: now() }
  }],
  ['GET', '/cvs/:id/history', (db, { cv }) => [...(cv.history || [])].reverse()],
  ['GET', '/cvs/:id/recommendations', (db, { cv }) => {
    const catalog = db.offers.filter((o) => o.inCatalog)
    const items = catalog
      .map((offer) => {
        // Single offer: every weight w_k is 1.
        const reqs = [...extractSkills(offer.text, db.skills)].map((skillId) => withLabel(db, { skillId, freq: 1, weight: 1 }))
        const r = match(db, cv, [offer], reqs)
        const by = (status) => r.items.filter((x) => x.status === status).map((x) => x.label)
        return { offer, scores: r.scores, common: by('present'), probable: by('probable'), missing: by('missing') }
      })
      .filter((x) => x.scores.hybrid >= RECOMMENDATION_MIN_SCORE)
      .sort((a, b) => b.scores.hybrid - a.scores.hybrid)
      .slice(0, RECOMMENDATION_LIMIT)
      .map((x, i) => ({ ...x, rank: i + 1 }))
    return { catalogSize: catalog.length, minScore: RECOMMENDATION_MIN_SCORE, items }
  }],

  // ---------- Target jobs ----------
  ['GET', '/target-jobs', (db, { user }) =>
    db.targetJobs.filter((j) => j.userId === user.id).map((j) => ({ id: j.id, title: j.title, offerCount: j.offerIds.length, updatedAt: j.updatedAt }))],
  ['POST', '/target-jobs', (db, { user, body }) => {
    if (!body.title?.trim()) throw new MockError('Intitulé du poste requis.', 400)
    const job = { id: uid(), userId: user.id, title: body.title.trim(), offerIds: [], updatedAt: now() }
    db.targetJobs.push(job)
    return jobView(db, job)
  }],
  ['GET', '/target-jobs/:id', (db, { job }) => jobView(db, job)],
  ['DELETE', '/target-jobs/:id', (db, { job }) => {
    db.targetJobs = db.targetJobs.filter((j) => j.id !== job.id)
    db.offers = db.offers.filter((o) => o.inCatalog || !job.offerIds.includes(o.id))
    return null
  }],
  ['POST', '/target-jobs/:id/offers', (db, { job, body }) => {
    if (!body.text?.trim()) throw new MockError('Le texte de l’offre est requis.', 400)
    const offer = { id: uid(), title: body.title || 'Offre sans titre', company: body.company || '', text: body.text, inCatalog: false }
    db.offers.push(offer)
    job.offerIds.push(offer.id)
    job.updatedAt = now()
    return jobView(db, job)
  }],
  ['DELETE', '/target-jobs/:id/offers/:offerId', (db, { job, params }) => {
    job.offerIds = job.offerIds.filter((id) => id !== params.offerId)
    db.offers = db.offers.filter((o) => o.inCatalog || o.id !== params.offerId)
    return jobView(db, job)
  }],
  ['POST', '/target-jobs/:id/compare', (db, { job, user, body }) => {
    const cv = db.cvs.find((c) => c.id === body.cvId && c.userId === user.id)
    if (!cv) throw new MockError('CV introuvable.', 404)
    const view = jobView(db, job)
    if (!view.offers.length) throw new MockError('Ajoutez au moins une offre à ce poste cible.', 400)
    const { scores, items } = match(db, cv, view.offers, view.requirements)
    const present = items.filter((x) => x.status === 'present')
    const probable = items.filter((x) => x.status === 'probable')
    const missing = items.filter((x) => x.status === 'missing')
    const n = view.offers.length
    const recommendations = [
      ...missing.slice(0, 5).map((m) => ({
        priority: m.weight >= 0.5 ? 'haute' : 'moyenne',
        text: `Ajoutez « ${m.label} » si vous la maîtrisez : demandée dans ${m.freq} offre${m.freq > 1 ? 's' : ''} sur ${n}.`,
      })),
      ...probable.map((p) => ({
        priority: 'moyenne',
        text: `« ${p.label} » semble couverte par une phrase de votre CV : reprenez le terme exact de l’offre.`,
      })),
    ]
    const params = { alpha: ALPHA, theta: THETA }
    cv.lastMatchingScore = scores.hybrid
    addHistory(cv, { type: 'matching', jobId: job.id, jobTitle: job.title, scores, params })
    return { cvId: cv.id, jobId: job.id, offerCount: n, scores, params, present, probable, missing, recommendations, createdAt: now() }
  }],

  // ---------- Admin ----------
  ['GET', '/admin/skills', (db) => db.skills],
  ['POST', '/admin/skills', (db, { body }) => {
    if (!body.label?.trim()) throw new MockError('Libellé requis.', 400)
    const split = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean)
    const skill = {
      id: uid(), label: body.label.trim(), category: body.category || 'Autre',
      variantsFr: split(body.variantsFr).length ? split(body.variantsFr) : [body.label.trim()],
      variantsEn: split(body.variantsEn),
    }
    db.skills.push(skill)
    return skill
  }],
  ['DELETE', '/admin/skills/:id', (db, { params }) => {
    db.skills = db.skills.filter((s) => s.id !== params.id)
    return null
  }],
  ['GET', '/admin/offers', (db) => db.offers.filter((o) => o.inCatalog)],
  ['POST', '/admin/offers', (db, { body }) => {
    if (!body.title?.trim() || !body.text?.trim()) throw new MockError('Titre et texte requis.', 400)
    const offer = { id: uid(), title: body.title, company: body.company || '', location: body.location || '', text: body.text, inCatalog: true }
    db.offers.push(offer)
    return offer
  }],
  ['DELETE', '/admin/offers/:id', (db, { params }) => {
    db.offers = db.offers.filter((o) => o.id !== params.id)
    return null
  }],
  ['GET', '/admin/users', (db) => db.users.map((u) => ({
    ...publicUser(u),
    cvCount: db.cvs.filter((c) => c.userId === u.id).length,
    targetJobCount: db.targetJobs.filter((j) => j.userId === u.id).length,
  }))],
  ['DELETE', '/admin/users/:id', (db, { user, params }) => {
    if (params.id === user.id) throw new MockError('Vous ne pouvez pas supprimer votre propre compte ici.', 400)
    deleteUserData(db, params.id)
    return null
  }],
]

function deleteUserData(db, userId) {
  const jobOffers = db.targetJobs.filter((j) => j.userId === userId).flatMap((j) => j.offerIds)
  db.users = db.users.filter((u) => u.id !== userId)
  db.cvs = db.cvs.filter((c) => c.userId !== userId)
  db.targetJobs = db.targetJobs.filter((j) => j.userId !== userId)
  db.offers = db.offers.filter((o) => o.inCatalog || !jobOffers.includes(o.id))
}

function matchRoute(pattern, path) {
  const p = pattern.split('/')
  const a = path.split('/')
  if (p.length !== a.length) return null
  const params = {}
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i])
    else if (p[i] !== a[i]) return null
  }
  return params
}

export async function mockRequest(method, path, body, token) {
  await delay()
  const db = await load()
  for (const [m, pattern, handler] of routes) {
    if (m !== method) continue
    const params = matchRoute(pattern, path)
    if (!params) continue

    const ctx = { body: body ?? {}, params }
    const isPublic = pattern === '/auth/register' || pattern === '/auth/login'
    if (!isPublic) {
      ctx.user = db.users.find((u) => token === `mock.${u.id}`)
      if (!ctx.user) throw new MockError('Session expirée, reconnectez-vous.', 401)
      if (pattern.startsWith('/admin') && ctx.user.role !== 'admin') throw new MockError('Accès réservé à l’administrateur.', 403)
      // Ownership checks: a user only ever sees their own CVs and target jobs.
      if (pattern.startsWith('/cvs/:id')) {
        ctx.cv = db.cvs.find((c) => c.id === params.id && c.userId === ctx.user.id)
        if (!ctx.cv) throw new MockError('CV introuvable.', 404)
      }
      if (pattern.startsWith('/target-jobs/:id')) {
        ctx.job = db.targetJobs.find((j) => j.id === params.id && j.userId === ctx.user.id)
        if (!ctx.job) throw new MockError('Poste cible introuvable.', 404)
      }
    }
    const result = await handler(db, ctx)
    save(db)
    return result === undefined ? null : structuredClone(result)
  }
  throw new MockError(`Route inconnue : ${method} ${path}`, 404)
}
