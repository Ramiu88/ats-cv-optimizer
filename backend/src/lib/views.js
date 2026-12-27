// Response shapes shared by several routes (same as the front end's mock).
import { Analysis, Cv, Offer, TargetJob, User } from '../models/index.js'
import { ensureOfferIndexes, nlp } from '../nlp/index.js'
import { getSkills } from '../nlp/skills.js'
import { HttpError } from './errors.js'

/** Adds the skill's label and category to a requirement or a matching item. */
export async function labelled(items) {
  const { byId } = await getSkills()
  return items.map((r) => {
    const s = byId.get(r.skillId)
    return { ...r, label: s?.label ?? r.skillId, category: s?.category ?? 'Autre' }
  })
}

export const cvSummary = (cv) => {
  const { content: _c, ...rest } = cv.toJSON()
  return rest
}

/** A target job with its offers and requirements (f_k, w_k = f_k / N). */
export async function jobView(job) {
  await job.populate('offers')
  const offers = job.offers
  const base = { ...job.toJSON(), offers: offers.map((o) => o.toJSON()), offerIds: offers.map((o) => String(o._id)), offerCount: offers.length }
  if (!offers.length) return { ...base, requirements: [] }
  try {
    const indexes = await ensureOfferIndexes(offers)
    return { ...base, requirements: await labelled(await nlp.analyzeOffers(indexes)) }
  } catch (err) {
    // The offers stay visible when the NLP service is down.
    if (!(err instanceof HttpError) || err.status !== 503) throw err
    return { ...base, requirements: [], warning: err.message }
  }
}

export async function findOwned(Model, id, user, notFoundMessage) {
  const doc = await Model.findOne({ _id: id, user: user._id })
  if (!doc) throw new HttpError(404, notFoundMessage)
  return doc
}

/** Deletes an account and everything it owns (catalog offers excepted). */
export async function deleteUserData(userId) {
  await Promise.all([
    Cv.deleteMany({ user: userId }),
    Analysis.deleteMany({ user: userId }),
    TargetJob.deleteMany({ user: userId }),
    Offer.deleteMany({ owner: userId, inCatalog: false }),
  ])
  await User.deleteOne({ _id: userId })
}
