// The NLP engine used by the API: the Python service when NLP_URL is set,
// otherwise the built-in lexical engine. Indexes are computed once per text
// and stored with their document (section 7.2 of chapter 3 of the report).
import { createHash } from 'node:crypto'
import { config } from '../config.js'
import { Cv, Offer } from '../models/index.js'
import { cvToText, dateStats } from '../lib/cvText.js'
import { getSkills } from './skills.js'
import { liteNlp } from './lite.js'
import { httpNlp } from './http.js'

export const nlp = config.nlpUrl ? httpNlp(config.nlpUrl, config.nlpTimeoutMs) : liteNlp(getSkills)

// Change the number when indexing changes, so stored indexes are recomputed.
const INDEX_ENGINE = `${nlp.engine}@3`

const hash = (text) => createHash('sha1').update(text).digest('hex')

async function isFresh(index, text) {
  const { version } = await getSkills()
  return !!index && index.engine === INDEX_ENGINE && index.refVersion === version && index.textHash === hash(text)
}

async function stamp(index, text) {
  const { version } = await getSkills()
  return { ...index, engine: INDEX_ENGINE, refVersion: version, textHash: hash(text), indexedAt: new Date().toISOString() }
}

/** Indexes an uploaded file (text, word positions, skills, embeddings). */
export async function indexFile(file) {
  const index = await nlp.indexFile(file.buffer, file.originalname, file.mimetype)
  return stamp(index, index.text)
}

/**
 * Index of a CV, recomputed only when its text or the skills repository
 * changed. An imported CV that was never edited keeps its original text and
 * layout, which is what an ATS would read.
 */
export async function ensureCvIndex(cv) {
  const original = cv.source?.kind === 'import' && cv.source.pristine && cv.index
  const text = original ? cv.index.text : cvToText(cv.content)
  if (await isFresh(cv.index, text)) return cv.index
  const opts = original
    ? { layout: cv.index.layout, dates: cv.index.dates }
    : { layout: { twoColumnLineShare: 0 }, dates: dateStats(cv.content) } // templates are single-column
  const index = await stamp(await nlp.indexText(text, { ...opts, name: cv.content.profile?.fullName?.slice(0, 200) || null }), text)
  await Cv.updateOne({ _id: cv._id }, { $set: { index } }, { timestamps: false })
  cv.index = index
  return index
}

/** Indexes of several offers, computing only the missing or stale ones. */
export async function ensureOfferIndexes(offers) {
  return Promise.all(
    offers.map(async (offer) => {
      if (await isFresh(offer.index, offer.text)) return offer.index
      const index = await stamp(await nlp.indexText(offer.text), offer.text)
      await Offer.updateOne({ _id: offer._id }, { $set: { index } }, { timestamps: false })
      offer.index = index
      return index
    }),
  )
}
