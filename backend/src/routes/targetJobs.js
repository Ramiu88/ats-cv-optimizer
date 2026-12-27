import { Router } from 'express'
import { Analysis, Cv, Offer, TargetJob } from '../models/index.js'
import { HttpError } from '../lib/errors.js'
import { matchingAdvice } from '../lib/advice.js'
import { findOwned, jobView, labelled } from '../lib/views.js'
import { ensureCvIndex, ensureOfferIndexes, nlp } from '../nlp/index.js'

const router = Router()
const text = (v, max) => String(v ?? '').trim().slice(0, max)

router.get('/', async (req, res) => {
  const jobs = await TargetJob.find({ user: req.user._id }).sort({ updatedAt: -1 }).lean()
  res.json(jobs.map((j) => ({ id: String(j._id), title: j.title, offerCount: j.offers.length, updatedAt: j.updatedAt })))
})

router.post('/', async (req, res) => {
  const title = text(req.body?.title, 120)
  if (!title) throw new HttpError(400, 'Intitulé du poste requis.')
  const job = await TargetJob.create({ user: req.user._id, title })
  res.status(201).json(await jobView(job))
})

router.use('/:id', async (req, _res, next) => {
  req.job = await findOwned(TargetJob, req.params.id, req.user, 'Poste cible introuvable.')
  next()
})

router.get('/:id', async (req, res) => res.json(await jobView(req.job)))

router.delete('/:id', async (req, res) => {
  await Offer.deleteMany({ _id: { $in: req.job.offers }, owner: req.user._id, inCatalog: false })
  await TargetJob.deleteOne({ _id: req.job._id })
  res.status(204).end()
})

router.post('/:id/offers', async (req, res) => {
  const body = text(req.body?.text, 50000)
  if (!body) throw new HttpError(400, 'Le texte de l’offre est requis.')
  const offer = await Offer.create({
    owner: req.user._id,
    title: text(req.body?.title, 200) || 'Offre sans titre',
    company: text(req.body?.company, 200),
    text: body,
  })
  req.job.offers.push(offer._id)
  await req.job.save()
  res.status(201).json(await jobView(req.job))
})

router.delete('/:id/offers/:offerId', async (req, res) => {
  const { job } = req
  if (!job.offers.some((o) => String(o) === req.params.offerId)) throw new HttpError(404, 'Offre introuvable.')
  job.offers.pull(req.params.offerId)
  await job.save()
  await Offer.deleteOne({ _id: req.params.offerId, owner: req.user._id, inCatalog: false })
  res.json(await jobView(job))
})

router.post('/:id/compare', async (req, res) => {
  const { job } = req
  const cv = await Cv.findOne({ _id: req.body?.cvId, user: req.user._id }).catch(() => null)
  if (!cv) throw new HttpError(404, 'CV introuvable.')
  await job.populate('offers')
  if (!job.offers.length) throw new HttpError(400, 'Ajoutez au moins une offre à ce poste cible.')

  const [cvIndex, offerIndexes] = await Promise.all([ensureCvIndex(cv), ensureOfferIndexes(job.offers)])
  const requirements = await nlp.analyzeOffers(offerIndexes)
  const r = await nlp.compare({ cv: cvIndex, offers: offerIndexes, requirements })
  const items = await labelled(r.items)
  const pick = (status) => items.filter((x) => x.status === status)
  const present = pick('present')
  const probable = pick('probable')
  const missing = pick('missing')
  const offerCount = job.offers.length
  const recommendations = matchingAdvice({ missing, probable, offerCount })

  const analysis = await Analysis.create({
    user: req.user._id, cv: cv._id, type: 'matching', targetJob: job._id, jobTitle: job.title,
    scores: r.scores, params: r.params, recommendations,
  })
  await Cv.updateOne({ _id: cv._id }, { $set: { lastMatchingScore: r.scores.hybrid } }, { timestamps: false })
  res.json({
    cvId: String(cv._id), jobId: String(job._id), offerCount,
    scores: r.scores, params: r.params, present, probable, missing, recommendations,
    createdAt: analysis.createdAt,
  })
})

export default router
