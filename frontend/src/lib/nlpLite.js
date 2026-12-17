// A deliberately simple, in-browser stand-in for the Python NLP service, used
// only by the mock API. It follows the same formulas as the report (weighted
// rule coverage, max-over-segments similarity, hybrid score) but the
// "semantic" part is a lexical bag-of-words cosine, not SBERT embeddings.

export const ALPHA = 0.6

export function normalize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Returns the set of skill ids found in the text, longest variants first. */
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
    .filter((w) => w.length > 1 && !STOP.has(w))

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

/** S_sem = mean over offer segments of max cosine with any CV segment. */
export function semanticScore(cvText, offerText) {
  const cv = segments(cvText).map(tokens)
  const off = segments(offerText).map(tokens)
  if (!cv.length || !off.length) return 0
  const total = off.reduce((sum, o) => sum + Math.max(...cv.map((c) => cosine(o, c))), 0)
  return total / off.length
}

/** Weighted coverage: sum of weights of covered skills / total weight. */
export function rulesScore(requirements, cvSkills) {
  const total = requirements.reduce((s, r) => s + r.weight, 0)
  if (!total) return 0
  return requirements.filter((r) => cvSkills.has(r.skillId)).reduce((s, r) => s + r.weight, 0) / total
}

export const hybrid = (rules, sem) => ALPHA * rules + (1 - ALPHA) * sem

/** Skill frequency across the offers of a target job. */
export function analyzeOffers(offers, skills) {
  const n = offers.length
  const counts = new Map()
  for (const o of offers) for (const id of extractSkills(o.text, skills)) counts.set(id, (counts.get(id) || 0) + 1)
  return [...counts.entries()]
    .map(([skillId, freq]) => ({ skillId, freq, weight: freq / n }))
    .sort((a, b) => b.freq - a.freq)
}

/** Basic ATS readability checks on the extracted text. */
export function atsChecks(text) {
  const n = normalize(text)
  const has = (re) => re.test(n)
  return [
    { ok: has(/[\w.+-]+@[\w-]+\.[\w.]+/), label: 'Adresse e-mail détectée', fix: 'Ajoutez une adresse e-mail en texte brut.' },
    { ok: has(/(\+?\d[\d .-]{7,}\d)/), label: 'Numéro de téléphone détecté', fix: 'Ajoutez un numéro de téléphone.' },
    { ok: has(/experience/), label: 'Section « Expérience » reconnue', fix: 'Utilisez un intitulé standard : « Expérience professionnelle ».' },
    { ok: has(/formation|education/), label: 'Section « Formation » reconnue', fix: 'Utilisez un intitulé standard : « Formation ».' },
    { ok: has(/competences|skills/), label: 'Section « Compétences » reconnue', fix: 'Ajoutez une section « Compétences ».' },
    { ok: n.split(/\s+/).length >= 150, label: 'Contenu suffisant (≥ 150 mots)', fix: 'Détaillez vos expériences et projets.' },
  ]
}
