import { Router } from 'express'
import { Cv, Offer, Skill, TargetJob, User } from '../models/index.js'
import { HttpError } from '../lib/errors.js'
import { deleteUserData } from '../lib/views.js'
import { ensureOfferIndexes, nlp } from '../nlp/index.js'
import { getSkills, invalidateSkills } from '../nlp/skills.js'

const router = Router()
const text = (v, max = 200) => String(v ?? '').trim().slice(0, max)
const variants = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((x) => text(x)).filter(Boolean)
const slug = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/#/g, 'sharp').replace(/\+/g, 'plus').replace(/[^a-z0-9]+/g, '')

/** The NLP service reloads the repository so the change applies immediately. */
async function repositoryChanged() {
  invalidateSkills()
  await nlp.reloadSkills().catch((err) => console.warn(`[nlp] rechargement du référentiel impossible : ${err.message}`))
}

// ---------- Skills repository ----------
router.get('/skills', async (_req, res) => res.json((await getSkills()).skills))

router.post('/skills', async (req, res) => {
  const label = text(req.body?.label, 100)
  if (!label) throw new HttpError(400, 'Libellé requis.')
  const base = slug(label) || 'skill'
  let id = base
  for (let i = 2; await Skill.exists({ _id: id }); i++) id = `${base}${i}`
  const fr = variants(req.body?.variantsFr)
  const skill = await Skill.create({
    _id: id, label, category: text(req.body?.category, 60) || 'Autre',
    variantsFr: fr.length ? fr : [label], variantsEn: variants(req.body?.variantsEn),
  })
  await repositoryChanged()
  res.status(201).json(skill.toJSON())
})

router.delete('/skills/:id', async (req, res) => {
  await Skill.deleteOne({ _id: req.params.id })
  await repositoryChanged()
  res.status(204).end()
})

// ---------- Recommendation catalog ----------
router.get('/offers', async (_req, res) => {
  const offers = await Offer.find({ inCatalog: true }).sort({ createdAt: -1 })
  res.json(offers.map((o) => o.toJSON()))
})

router.post('/offers', async (req, res) => {
  const title = text(req.body?.title)
  const body = text(req.body?.text, 50000)
  if (!title || !body) throw new HttpError(400, 'Titre et texte requis.')
  const offer = await Offer.create({
    title, company: text(req.body?.company), location: text(req.body?.location), text: body, inCatalog: true,
  })
  // Catalog offers are indexed when added; if the NLP service is down, they
  // are indexed at the first recommendation instead.
  await ensureOfferIndexes([offer]).catch(() => {})
  res.status(201).json(offer.toJSON())
})

router.delete('/offers/:id', async (req, res) => {
  await Offer.deleteOne({ _id: req.params.id, inCatalog: true })
  res.status(204).end()
})

// ---------- Accounts ----------
router.get('/users', async (_req, res) => {
  const [users, cvCounts, jobCounts] = await Promise.all([
    User.find().sort({ createdAt: 1 }),
    Cv.aggregate([{ $group: { _id: '$user', n: { $sum: 1 } } }]),
    TargetJob.aggregate([{ $group: { _id: '$user', n: { $sum: 1 } } }]),
  ])
  const count = (rows) => new Map(rows.map((r) => [String(r._id), r.n]))
  const cvs = count(cvCounts)
  const jobs = count(jobCounts)
  res.json(users.map((u) => ({ ...u.toJSON(), cvCount: cvs.get(String(u._id)) || 0, targetJobCount: jobs.get(String(u._id)) || 0 })))
})

router.delete('/users/:id', async (req, res) => {
  if (req.params.id === String(req.user._id)) throw new HttpError(400, 'Vous ne pouvez pas supprimer votre propre compte ici.')
  if (!(await User.exists({ _id: req.params.id }))) throw new HttpError(404, 'Utilisateur introuvable.')
  await deleteUserData(req.params.id)
  res.status(204).end()
})

export default router
