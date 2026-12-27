// Plain-text rendering of an editor CV. Copy of cvToText / dateStats from
// frontend/src/cv/model.js (keep both in sync): this is the text an ATS
// extracts from the single-column templates, so the API indexes it.

const lines = (s) => (s || '').split('\n').map((l) => l.trim()).filter(Boolean)
const range = (a, b) => [a, b].filter(Boolean).join(' – ')

/** Plain-text rendering of a CV, in reading order. */
export function cvToText(c) {
  const out = []
  const p = c.profile
  out.push(p.fullName, p.headline, [p.email, p.phone, p.location].filter(Boolean).join(' | '), p.links)
  if (p.summary) out.push('', 'PROFIL', p.summary)
  if (c.experiences.length) {
    out.push('', 'EXPÉRIENCE PROFESSIONNELLE')
    for (const e of c.experiences) {
      out.push([e.title, e.company].filter(Boolean).join(' — '), [range(e.start, e.end), e.location].filter(Boolean).join(' | '))
      out.push(...lines(e.bullets).map((b) => `• ${b}`))
    }
  }
  if (c.education.length) {
    out.push('', 'FORMATION')
    for (const e of c.education) out.push([e.degree, e.school].filter(Boolean).join(' — '), range(e.start, e.end), e.details)
  }
  if (c.skills) out.push('', 'COMPÉTENCES', c.skills)
  if (c.projects.length) {
    out.push('', 'PROJETS')
    for (const pr of c.projects) out.push(pr.name, pr.description)
  }
  if (c.languages.length) {
    out.push('', 'LANGUES', c.languages.map((l) => [l.name, l.level].filter(Boolean).join(' : ')).join(' | '))
  }
  return out.filter((l) => l !== undefined && l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Experiences and education entries that carry a readable date (criterion C5). */
export function dateStats(c) {
  const entries = [...c.experiences, ...c.education]
  const dated = entries.filter((e) => /\d{4}|\d{1,2}\/\d{2}/.test(`${e.start} ${e.end}`)).length
  return { dated, total: entries.length }
}


const str = (v) => (typeof v === 'string' ? v : '')
const list = (v, keys) =>
  (Array.isArray(v) ? v : []).map((x) => Object.fromEntries(keys.map((k) => [k, str(x?.[k])])))

/** Content sent by the client, reduced to the editor's fields (all strings). */
export function normalizeContent(c = {}) {
  const p = c.profile || {}
  return {
    profile: Object.fromEntries(['fullName', 'headline', 'email', 'phone', 'location', 'links', 'summary'].map((k) => [k, str(p[k])])),
    experiences: list(c.experiences, ['title', 'company', 'location', 'start', 'end', 'bullets']),
    education: list(c.education, ['degree', 'school', 'start', 'end', 'details']),
    skills: str(c.skills),
    languages: list(c.languages, ['name', 'level']),
    projects: list(c.projects, ['name', 'description']),
  }
}

export const TEMPLATE_IDS = ['classic', 'modern', 'compact']
