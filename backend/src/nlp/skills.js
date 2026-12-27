// The skills repository, cached in memory. Its version (a hash of its
// content) is stamped on every index, so an index computed with an older
// repository is recomputed instead of reused.
import { createHash } from 'node:crypto'
import { Skill } from '../models/index.js'

let cache = null

export async function getSkills() {
  if (!cache) {
    const skills = (await Skill.find().sort({ _id: 1 }).lean()).map(({ _id, label, category, variantsFr, variantsEn }) => ({
      id: _id, label, category, variantsFr, variantsEn,
    }))
    const version = createHash('sha1').update(JSON.stringify(skills)).digest('hex').slice(0, 12)
    cache = { skills, version, byId: new Map(skills.map((s) => [s.id, s])) }
  }
  return cache
}

export function invalidateSkills() {
  cache = null
}
