// End-to-end tests of the API on an in-memory MongoDB, with the built-in
// lexical NLP engine (NLP_URL empty).
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'
import { MongoMemoryServer } from 'mongodb-memory-server'

process.env.NLP_URL = ''
const { createApp } = await import('../src/app.js')
const { seed } = await import('../src/seed.js')

let mongo
let app
const auth = (token) => ({ Authorization: `Bearer ${token}` })

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri('test'))
  await seed()
  app = createApp()
})

after(async () => {
  await mongoose.disconnect()
  await mongo.stop()
})

const cvContent = {
  profile: { fullName: 'Sara Test', headline: 'Développeuse', email: 'sara@example.com', phone: '+212 600 000 000', summary: 'Développeuse Java.' },
  experiences: [
    { title: 'Stagiaire', company: 'ACME', start: '06/2025', end: '09/2025', bullets: 'Développement d’API REST avec Spring Boot\nServices dockerisés en production' },
  ],
  education: [{ degree: 'Ingénieur', school: 'EMSI', start: '2022', end: '' }],
  skills: 'Java, SQL, Git',
  languages: [],
  projects: [],
}

describe('API', () => {
  let token
  let adminToken
  let cvId
  let jobId

  test('register, duplicate e-mail, login, me', async () => {
    const r = await request(app).post('/api/auth/register').send({ name: 'Sara', email: 'Sara@Example.com', password: 'motdepasse' })
    assert.equal(r.status, 201)
    assert.equal(r.body.user.email, 'sara@example.com')
    assert.equal(r.body.user.passwordHash, undefined)
    token = r.body.token

    const dup = await request(app).post('/api/auth/register').send({ email: 'sara@example.com', password: 'motdepasse' })
    assert.equal(dup.status, 409)
    const short = await request(app).post('/api/auth/register').send({ email: 'x@example.com', password: 'court' })
    assert.equal(short.status, 400)

    const bad = await request(app).post('/api/auth/login').send({ email: 'sara@example.com', password: 'faux' })
    assert.equal(bad.status, 401)
    const login = await request(app).post('/api/auth/login').send({ email: 'admin@demo.ma', password: 'admin123' })
    assert.equal(login.status, 200)
    assert.equal(login.body.user.role, 'admin')
    adminToken = login.body.token

    const me = await request(app).get('/api/auth/me').set(auth(token))
    assert.equal(me.body.name, 'Sara')
    assert.equal((await request(app).get('/api/cvs')).status, 401)
    assert.equal((await request(app).get('/api/cvs').set(auth('nope'))).status, 401)
  })

  test('CV CRUD, duplicate, ownership', async () => {
    const r = await request(app).post('/api/cvs').set(auth(token)).send({ title: 'CV Java', template: 'modern', content: cvContent })
    assert.equal(r.status, 201)
    assert.equal(r.body.template, 'modern')
    assert.equal(r.body.index, undefined)
    cvId = r.body.id

    const list = await request(app).get('/api/cvs').set(auth(token))
    assert.equal(list.body.length, 1)
    assert.equal(list.body[0].content, undefined)

    const put = await request(app).put(`/api/cvs/${cvId}`).set(auth(token)).send({ title: 'CV Java 2' })
    assert.equal(put.body.title, 'CV Java 2')
    assert.equal(put.body.content.profile.fullName, 'Sara Test')

    const dup = await request(app).post(`/api/cvs/${cvId}/duplicate`).set(auth(token))
    assert.equal(dup.body.title, 'CV Java 2 (copie)')
    assert.equal((await request(app).delete(`/api/cvs/${dup.body.id}`).set(auth(token))).status, 204)

    // Another user cannot see it.
    assert.equal((await request(app).get(`/api/cvs/${cvId}`).set(auth(adminToken))).status, 404)
    assert.equal((await request(app).get('/api/cvs/not-an-id').set(auth(token))).status, 404)
  })

  test('import needs the NLP service', async () => {
    const r = await request(app).post('/api/cvs/import').set(auth(token)).attach('file', Buffer.from('%PDF-1.4'), 'cv.pdf')
    assert.equal(r.status, 501)
    const bad = await request(app).post('/api/cvs/import').set(auth(token)).attach('file', Buffer.from('x'), 'cv.txt')
    assert.equal(bad.status, 400)
  })

  test('target job, offers, requirements f_k and w_k', async () => {
    const r = await request(app).post('/api/target-jobs').set(auth(token)).send({ title: 'Développeur Java' })
    assert.equal(r.status, 201)
    jobId = r.body.id
    await request(app).post(`/api/target-jobs/${jobId}/offers`).set(auth(token))
      .send({ title: 'Offre 1', text: 'Java et Spring Boot. Docker apprécié.' })
    const two = await request(app).post(`/api/target-jobs/${jobId}/offers`).set(auth(token))
      .send({ title: 'Offre 2', text: 'Développeur Java, Angular, API REST.' })
    assert.equal(two.body.offerCount, 2)
    const java = two.body.requirements.find((x) => x.skillId === 'java')
    assert.deepEqual([java.freq, java.weight, java.label], [2, 1, 'Java'])
    assert.equal(two.body.requirements.find((x) => x.skillId === 'docker').weight, 0.5)

    const list = await request(app).get('/api/target-jobs').set(auth(token))
    assert.deepEqual(list.body.map((j) => j.offerCount), [2])
  })

  test('comparison: S_comp, S_sém, S and history', async () => {
    const r = await request(app).post(`/api/target-jobs/${jobId}/compare`).set(auth(token)).send({ cvId })
    assert.equal(r.status, 200)
    const { scores, params, present, probable, missing } = r.body
    assert.deepEqual(params, { alpha: 0.6, theta: 0.6 })
    assert.ok(present.some((x) => x.skillId === 'java'))
    assert.ok(probable.some((x) => x.skillId === 'docker' && x.segment.includes('dockerisés')))
    assert.ok(missing.some((x) => x.skillId === 'angular'))
    // S_comp = Σ w_k m_k / Σ w_k
    const all = [...present, ...probable, ...missing]
    const expected = all.reduce((s, x) => s + x.weight * x.m, 0) / all.reduce((s, x) => s + x.weight, 0)
    assert.ok(Math.abs(scores.coverage - expected) < 1e-9)
    assert.ok(Math.abs(scores.hybrid - (0.6 * scores.coverage + 0.4 * scores.semantic)) < 1e-9)

    const cv = await request(app).get(`/api/cvs/${cvId}`).set(auth(token))
    assert.equal(cv.body.lastMatchingScore, scores.hybrid)
    const noOffers = await request(app).post('/api/target-jobs').set(auth(token)).send({ title: 'Vide' })
    const empty = await request(app).post(`/api/target-jobs/${noOffers.body.id}/compare`).set(auth(token)).send({ cvId })
    assert.equal(empty.status, 400)
  })

  test('readability score L and history of both analyses', async () => {
    const r = await request(app).post(`/api/cvs/${cvId}/readability`).set(auth(token))
    assert.equal(r.status, 200)
    const { score, criteria, recommendations, extractedText, params } = r.body
    assert.equal(criteria.length, 6)
    const L = 100 * criteria.reduce((s, c) => s + c.weight * c.score, 0)
    assert.ok(Math.abs(score - L) < 1e-9)
    assert.equal(criteria.find((c) => c.id === 'C2').score, 1)
    assert.equal(criteria.find((c) => c.id === 'C5').score, 1)
    assert.equal(recommendations.length, criteria.filter((c) => c.score < 1).length)
    assert.match(extractedText, /EXPÉRIENCE PROFESSIONNELLE/)
    assert.equal(params.weights.C1, 0.25)

    const h = await request(app).get(`/api/cvs/${cvId}/history`).set(auth(token))
    assert.deepEqual(h.body.map((x) => x.type), ['readability', 'matching'])
    assert.equal(h.body[1].jobTitle, 'Développeur Java')
    assert.equal(h.body[1].params.theta, 0.6)
  })

  test('a date range is not a phone number', async () => {
    const { readabilityScore } = await import('../src/nlp/lite-engine.js')
    const c4 = (text) => readabilityScore(text).criteria.find((c) => c.id === 'C4').score
    assert.equal(c4('Développeur, 09/2024 - 12/2026'), 0)
    assert.equal(c4('Développeur, 09/2024 - 12/2026, 06 12 34 56 78'), 0.5)
  })

  test('recommendations from the catalog', async () => {
    const r = await request(app).get(`/api/cvs/${cvId}/recommendations`).set(auth(token))
    assert.equal(r.status, 200)
    assert.equal(r.body.catalogSize, 6)
    assert.ok(r.body.items.length > 0 && r.body.items.length <= 10)
    assert.equal(r.body.items[0].rank, 1)
    assert.equal(r.body.items[0].offer.title, 'Développeur Java Junior')
    const hybrids = r.body.items.map((x) => x.scores.hybrid)
    assert.deepEqual(hybrids, [...hybrids].sort((a, b) => b - a))
    assert.ok(hybrids.every((s) => s >= r.body.minScore))
  })

  test('admin: role check, skills, catalog, accounts', async () => {
    assert.equal((await request(app).get('/api/admin/skills').set(auth(token))).status, 403)
    const s = await request(app).post('/api/admin/skills').set(auth(adminToken))
      .send({ label: 'Angular Material', category: 'Framework', variantsFr: 'angular material', variantsEn: '' })
    assert.equal(s.status, 201)
    assert.equal(s.body.id, 'angularmaterial')
    // The new skill is recognised at once: the offer index is recomputed.
    await request(app).post(`/api/target-jobs/${jobId}/offers`).set(auth(token)).send({ text: 'Angular Material requis.' })
    const job = await request(app).get(`/api/target-jobs/${jobId}`).set(auth(token))
    assert.ok(job.body.requirements.some((x) => x.skillId === 'angularmaterial'))
    assert.equal((await request(app).delete(`/api/admin/skills/${s.body.id}`).set(auth(adminToken))).status, 204)

    const o = await request(app).post('/api/admin/offers').set(auth(adminToken)).send({ title: 'Data', text: 'Python et SQL.' })
    assert.equal(o.status, 201)
    assert.equal((await request(app).get('/api/admin/offers').set(auth(adminToken))).body.length, 7)

    const users = await request(app).get('/api/admin/users').set(auth(adminToken))
    const sara = users.body.find((u) => u.email === 'sara@example.com')
    assert.equal(sara.cvCount, 1)
    assert.equal(sara.targetJobCount, 2)
    const self = users.body.find((u) => u.role === 'admin')
    assert.equal((await request(app).delete(`/api/admin/users/${self.id}`).set(auth(adminToken))).status, 400)
    assert.equal((await request(app).delete(`/api/admin/users/${sara.id}`).set(auth(adminToken))).status, 204)
    assert.equal((await request(app).get('/api/auth/me').set(auth(token))).status, 401)
    const { Cv, Offer, Analysis } = mongoose.models
    assert.equal(await Cv.countDocuments(), 0)
    assert.equal(await Analysis.countDocuments(), 0)
    assert.equal(await Offer.countDocuments({ inCatalog: false }), 0)
  })
})
