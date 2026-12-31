// A deliberately simple, in-browser stand-in for the Python NLP service, used
// only by the mock API. It follows the formulas of chapter 3 of the report
// (skill weights, coverage score with threshold θ, semantic score, hybrid
// score, ATS readability score) but every "similarity" here is lexical
// (token overlap), not SBERT embeddings, so it cannot match across languages
// or true reformulations.

export const ALPHA = 0.6
export const THETA = 0.6
// The mock similarity never reaches 1, so a skill matched "by meaning" always
// counts less than one found by the rules, as in the report.
const MAX_LEXICAL_SIM = 0.9

export function normalize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Set of skill ids found in the text by the rules, longest variants first. */
export function extractSkills(text, skills) {
  let t = ` ${normalize(text)} `
  const variants = skills
    .flatMap((s) => [...s.variantsFr, ...s.variantsEn].map((v) => ({ id: s.id, v: normalize(v) })))
    .filter((x) => x.v)
    .sort((a, b) => b.v.length - a.v.length)
  const found = new Set()
  for (const { id, v } of variants) {
    const re = new RegExp(`(?<![a-z0-9+#.])${escape(v)}(?![a-z0-9+#])`, 'g')
    if (re.test(t)) {
      found.add(id)
      // Mask the match so "gestion de projet" is not also counted as "projet".
      t = t.replace(re, (m) => ' '.repeat(m.length))
    }
  }
  return found
}

const STOP = new Set(
  'le la les de des du un une et en a au aux pour par sur avec dans the of and to in for with on an or is are as at by be'.split(' '),
)

const tokens = (s) =>
  normalize(s)
    .split(/[^a-z0-9+#.]+/)
    .map((w) => w.replace(/\.+$/, ''))
    .filter((w) => w.length > 1 && !STOP.has(w))

// Crude stemming so "projets" ~ "projet", "développement" ~ "développé".
const stems = (s) => tokens(s).map((w) => w.slice(0, 5))

/** Segments: one sentence or one bullet, as in the report. */
export const segments = (text) =>
  (text || '')
    .split(/\n+|(?<=[.!?;])\s+|•/)
    .map((s) => s.trim())
    .filter((s) => tokens(s).length >= 2)

function cosine(a, b) {
  const A = new Set(a)
  const B = new Set(b)
  if (!A.size || !B.size) return 0
  let inter = 0
  for (const w of A) if (B.has(w)) inter++
  return inter / Math.sqrt(A.size * B.size)
}

/** w_k = f_k / N for every skill found in the offers of a target job. */
export function analyzeOffers(offers, skills) {
  const n = offers.length
  const counts = new Map()
  for (const o of offers) for (const id of extractSkills(o.text, skills)) counts.set(id, (counts.get(id) || 0) + 1)
  return [...counts.entries()]
    .map(([skillId, freq]) => ({ skillId, freq, weight: freq / n }))
    .sort((a, b) => b.freq - a.freq)
}

/** s_k = max over CV segments of sim(skill, segment), with the best segment. */
function skillSimilarity(skill, cvSegments) {
  const variants = [skill.label, ...skill.variantsFr, ...skill.variantsEn].map(stems).filter((v) => v.length)
  let best = { s: 0, segment: null }
  for (const seg of cvSegments) {
    const segStems = new Set(stems(seg))
    for (const v of variants) {
      const contained = v.filter((w) => segStems.has(w)).length / v.length
      const s = contained * MAX_LEXICAL_SIM
      if (s > best.s) best = { s, segment: seg }
    }
  }
  return best
}

/**
 * Coverage score S_comp (eq. 3.3 – 3.4): m_k = 1 if the rules found k,
 * s_k if s_k ≥ θ ("probably covered"), 0 otherwise; weighted by w_k.
 */
export function coverageScore(requirements, cvSkills, cvText, skillsById, theta = THETA) {
  const cvSegs = segments(cvText)
  const items = requirements.map((r) => {
    if (cvSkills.has(r.skillId)) return { ...r, status: 'present', m: 1 }
    const skill = skillsById.get(r.skillId)
    const { s, segment } = skill ? skillSimilarity(skill, cvSegs) : { s: 0, segment: null }
    return s >= theta
      ? { ...r, status: 'probable', m: s, similarity: s, segment }
      : { ...r, status: 'missing', m: 0, similarity: s }
  })
  const total = items.reduce((sum, x) => sum + x.weight, 0)
  const score = total ? items.reduce((sum, x) => sum + x.weight * x.m, 0) / total : 0
  return { score, items }
}

/** S_sém (eq. 3.5): mean over offer segments of the best CV-segment similarity. */
export function semanticScore(cvText, offerText) {
  const cv = segments(cvText).map(tokens)
  const off = segments(offerText).map(tokens)
  if (!cv.length || !off.length) return 0
  const total = off.reduce((sum, o) => sum + Math.max(...cv.map((c) => cosine(o, c))), 0)
  return total / off.length
}

/** S = α S_comp + (1 − α) S_sém (eq. 3.6). */
export const hybrid = (coverage, sem, alpha = ALPHA) => alpha * coverage + (1 - alpha) * sem

// ---------------------------------------------------------------------------
// ATS readability score (eq. 3.7, table 3.3)

export const READABILITY_WEIGHTS = { C1: 0.25, C2: 0.25, C3: 0.2, C4: 0.1, C5: 0.1, C6: 0.1 }

const SECTION_PATTERNS = {
  experience: /^\s*(experiences?( professionnelles?)?|parcours professionnel|(work |professional )?experience)\s*:?\s*$/m,
  formation: /^\s*(formations?|education|diplomes?|etudes)\s*:?\s*$/m,
  competences: /^\s*(competences( techniques)?|skills|technical skills)\s*:?\s*$/m,
}
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/
const PHONE = /\+?\d[\d .-]{7,}\d/g
const NUMERIC_DATE = /(?<!\d)(\d{1,2}[./-]){0,2}(19|20)\d{2}(?!\d)/g
/** "2024 - 12/2026" looks like a phone number: 8 digits must remain without the dates. */
const findPhone = (s) => (s.match(PHONE) ?? []).some((m) => m.replace(NUMERIC_DATE, ' ').replace(/\D/g, '').length >= 8)

/** C6: 1 between 300 and 900 words, linear decay outside. */
function lengthScore(words) {
  if (words < 300) return words / 300
  if (words > 900) return Math.max(0, 1 - (words - 900) / 900)
  return 1
}

/**
 * @param text       extracted text
 * @param layout     { twoColumnLineShare } from word positions (0 when unknown)
 * @param dates      { dated, total } experiences / education entries with a date
 */
export function readabilityScore(text, { layout = { twoColumnLineShare: 0 }, dates = { dated: 0, total: 0 } } = {}) {
  const n = normalize(text)
  const words = n.split(/\s+/).filter(Boolean).length
  const chars = text.replace(/\s/g, '')
  const valid = chars.match(/[\p{L}\p{N}\p{P}\p{S}]/gu)?.length ?? 0
  const hasEmail = EMAIL.test(n)
  const hasPhone = findPhone(n)
  const sectionsFound = {
    experience: SECTION_PATTERNS.experience.test(n),
    formation: SECTION_PATTERNS.formation.test(n),
    competences: SECTION_PATTERNS.competences.test(n),
    coordonnees: hasEmail || hasPhone,
  }
  const sectionCount = Object.values(sectionsFound).filter(Boolean).length
  const missingSections = Object.entries(sectionsFound).filter(([, ok]) => !ok).map(([k]) => k)

  const criteria = [
    {
      id: 'C1', label: 'Texte extractible',
      score: words < 50 ? 0 : chars.length ? valid / chars.length : 0,
      detail: `${words} mots extraits`,
      fix: words < 50
        ? 'Presque aucun texte n’a pu être extrait (PDF scanné ou image ?) : exportez votre CV depuis l’éditeur.'
        : 'Certains caractères ne sont pas reconnus comme du texte : évitez les icônes et les polices décoratives.',
    },
    {
      id: 'C2', label: 'Une seule colonne',
      score: 1 - layout.twoColumnLineShare,
      detail: `${Math.round(layout.twoColumnLineShare * 100)} % des lignes sur deux colonnes`,
      fix: 'Votre CV semble organisé sur deux colonnes : choisissez un modèle sur une seule colonne.',
    },
    {
      id: 'C3', label: 'Sections standard',
      score: sectionCount / 4,
      detail: `${sectionCount}/4 sections reconnues`,
      fix: `Sections non reconnues : ${missingSections.join(', ')}. Utilisez des intitulés standard (« Expérience professionnelle », « Formation », « Compétences »).`,
    },
    {
      id: 'C4', label: 'Coordonnées',
      score: (Number(hasEmail) + Number(hasPhone)) / 2,
      detail: [hasEmail ? 'e-mail ✓' : 'e-mail ✕', hasPhone ? 'téléphone ✓' : 'téléphone ✕'].join(' · '),
      fix: 'Indiquez une adresse e-mail et un numéro de téléphone en texte brut.',
    },
    {
      id: 'C5', label: 'Dates lisibles',
      score: dates.total ? dates.dated / dates.total : 1,
      detail: dates.total ? `${dates.dated}/${dates.total} expériences et formations datées` : 'aucune expérience ni formation',
      fix: 'Ajoutez une date (ex. 06/2025 – 09/2025) à chaque expérience et formation.',
    },
    {
      id: 'C6', label: 'Longueur adaptée',
      score: lengthScore(words),
      detail: `${words} mots (idéal : 300 à 900)`,
      fix: words < 300
        ? 'Votre CV est court : détaillez vos expériences, projets et réalisations.'
        : 'Votre CV est long : resserrez-le sur une à deux pages.',
    },
  ].map((c) => ({ ...c, weight: READABILITY_WEIGHTS[c.id], score: Math.max(0, Math.min(1, c.score)) }))

  const score = 100 * criteria.reduce((sum, c) => sum + c.weight * c.score, 0)
  const recommendations = criteria
    .filter((c) => c.score < 1)
    .sort((a, b) => b.weight * (1 - b.score) - a.weight * (1 - a.score))
    .map((c) => ({ criterion: c.id, text: c.fix }))
  return { score, criteria, recommendations }
}
