import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import { config } from '../config.js'
import { Analysis, Cv, Offer } from '../models/index.js'
import { HttpError } from '../lib/errors.js'
import { TEMPLATE_IDS, normalizeContent } from '../lib/cvText.js'
import { contentFromImport } from '../lib/advice.js'
import { cvSummary, findOwned, labelled } from '../lib/views.js'
import { ensureCvIndex, ensureOfferIndexes, indexFile, nlp } from '../nlp/index.js'
import { getSkills } from '../nlp/skills.js'

const router = Router()
const IMPORT_TYPES = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxBytes, files: 1 },
  fileFilter: (_req, file, cb) =>
    IMPORT_TYPES[path.extname(file.originalname).toLowerCase()]
      ? cb(null, true)
      : cb(new HttpError(400, 'Formats acceptés : PDF ou DOCX.')),
})

const template = (t) => (TEMPLATE_IDS.includes(t) ? t : 'classic')
const title = (t, fallback) => String(t ?? '').trim().slice(0, 120) || fallback

router.get('/', async (req, res) => {
  const cvs = await Cv.find({ user: req.user._id }).select('-content -index').sort({ updatedAt: -1 })
  res.json(cvs.map((cv) => cv.toJSON()))
})

router.post('/', async (req, res) => {
  const cv = await Cv.create({
    user: req.user._id,
    title: title(req.body?.title, 'Mon CV'),
    template: template(req.body?.template),
    content: normalizeContent(req.body?.content),
  })
  res.status(201).json(cv.toJSON())
})

router.post('/import', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Aucun fichier reçu.')
  const ext = path.extname(req.file.originalname).toLowerCase()
  const index = await indexFile({ ...req.file, mimetype: IMPORT_TYPES[ext] })
  // A scanned PDF yields no text: that is exactly what an ATS would see.
  if (index.wordCount < 1)
    throw new HttpError(422, 'Aucun texte n’a pu être extrait de ce fichier (PDF scanné ou image ?). Un ATS ne pourrait pas le lire non plus.')
  const cv = await Cv.create({
    user: req.user._id,
    title: title(path.basename(req.file.originalname, ext), 'CV importé'),
    content: normalizeContent(contentFromImport(index)),
    source: { kind: 'import', filename: req.file.originalname, pristine: true },
    index,
  })
  res.status(201).json(cv.toJSON())
})

router.use('/:id', async (req, _res, next) => {
  req.cv = await findOwned(Cv, req.params.id, req.user, 'CV introuvable.')
  next()
})

router.get('/:id', (req, res) => res.json(req.cv.toJSON()))

router.put('/:id', async (req, res) => {
  const { cv } = req
  const b = req.body || {}
  if (b.title !== undefined) cv.title = title(b.title, cv.title)
  if (b.template !== undefined) cv.template = template(b.template)
  if (b.content !== undefined) {
    cv.content = normalizeContent(b.content)
    cv.markModified('content')
    // Once edited, the CV is analysed as rendered by the editor's template.
    if (cv.source?.pristine) cv.source.pristine = false
  }
  await cv.save()
  res.json(cv.toJSON())
})

router.delete('/:id', async (req, res) => {
  await Promise.all([Cv.deleteOne({ _id: req.cv._id }), Analysis.deleteMany({ cv: req.cv._id })])
  res.status(204).end()
})

router.post('/:id/duplicate', async (req, res) => {
  const { _id, __v, createdAt, updatedAt, lastMatchingScore, lastReadabilityScore, ...rest } = req.cv.toObject()
  const copy = await Cv.create({ ...rest, title: `${req.cv.title} (copie)` })
  res.status(201).json(cvSummary(copy))
})

router.post('/:id/readability', async (req, res) => {
  const { cv } = req
  const index = await ensureCvIndex(cv)
  const r = await nlp.readability({ index })
  const { byId } = await getSkills()
  const analysis = await Analysis.create({
    user: req.user._id, cv: cv._id, type: 'readability',
    score: r.score, criteria: r.criteria.map(({ id, score }) => ({ id, score })),
    params: r.params, recommendations: r.recommendations,
  })
  await Cv.updateOne({ _id: cv._id }, { $set: { lastReadabilityScore: r.score } }, { timestamps: false })
  res.json({
    score: r.score,
    criteria: r.criteria,
    recommendations: r.recommendations,
    extractedText: index.text,
    skills: index.skills.map((id) => byId.get(id)?.label ?? id),
    params: r.params,
    createdAt: analysis.createdAt,
  })
})

router.get('/:id/history', async (req, res) => {
  const entries = await Analysis.find({ cv: req.cv._id }).sort({ createdAt: -1 }).lean()
  res.json(
    entries.map((a) => ({
      id: String(a._id),
      at: a.createdAt,
      type: a.type,
      params: a.params,
      ...(a.type === 'matching'
        ? { jobId: a.targetJob && String(a.targetJob), jobTitle: a.jobTitle, scores: a.scores }
        : { score: a.score, criteria: a.criteria }),
    })),
  )
})

router.get('/:id/recommendations', async (req, res) => {
  const catalog = await Offer.find({ inCatalog: true })
  if (!catalog.length) return res.json({ catalogSize: 0, minScore: null, items: [] })
  const [cvIndex] = await Promise.all([ensureCvIndex(req.cv), ensureOfferIndexes(catalog)])
  const r = await nlp.recommend({ cv: cvIndex, offers: catalog.map((o) => ({ id: String(o._id), index: o.index })) })
  const byId = new Map(catalog.map((o) => [String(o._id), o]))
  const items = await Promise.all(
    r.items.map(async (x, i) => {
      const skills = await labelled(x.items)
      const by = (status) => skills.filter((s) => s.status === status).map((s) => s.label)
      return {
        offer: byId.get(x.offerId).toJSON(),
        scores: x.scores,
        common: by('present'), probable: by('probable'), missing: by('missing'),
        rank: i + 1,
      }
    }),
  )
  res.json({ catalogSize: catalog.length, minScore: r.params.minScore, items })
})

export default router
