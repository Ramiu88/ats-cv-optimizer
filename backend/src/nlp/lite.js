// NLP engine run inside the API, used when NLP_URL is empty. Same interface
// as the HTTP client of the Python service (./http.js).
import * as E from './lite-engine.js'
import { HttpError } from '../lib/errors.js'

const RECOMMENDATION = { minScore: 0.15, limit: 10 }

export function liteNlp(getSkills) {
  const matchParams = { alpha: E.ALPHA, theta: E.THETA }

  async function match(cv, offerTexts, requirements) {
    const { byId } = await getSkills()
    const coverage = E.coverageScore(requirements, new Set(cv.skills), cv.text, byId, E.THETA)
    // Eq. 3.5 averages over every offer segment, so the offers are pooled.
    const semantic = E.semanticScore(cv.text, offerTexts.join('\n'))
    return {
      scores: { coverage: coverage.score, semantic, hybrid: E.hybrid(coverage.score, semantic, E.ALPHA) },
      items: coverage.items.map(({ skillId, freq, weight, status, m, similarity, segment }) => ({ skillId, freq, weight, status, m, similarity, segment })),
    }
  }

  return {
    engine: 'lite',

    async health() {
      return { status: 'ok', engine: 'lite', models: [] }
    },

    async reloadSkills() {},

    async indexText(text, { layout = { twoColumnLineShare: 0 }, dates = null } = {}) {
      const { skills } = await getSkills()
      return {
        text,
        layout,
        dates,
        skills: [...E.extractSkills(text, skills)],
        segments: E.segments(text),
        embeddings: null,
        wordCount: text.split(/\s+/).filter(Boolean).length,
      }
    },

    async indexFile() {
      throw new HttpError(501, 'L’import PDF/DOCX nécessite le service NLP (NLP_URL non configuré).')
    },

    async analyzeOffers(offerIndexes) {
      const n = offerIndexes.length
      const counts = new Map()
      for (const o of offerIndexes) for (const id of new Set(o.skills)) counts.set(id, (counts.get(id) || 0) + 1)
      return [...counts.entries()]
        .map(([skillId, freq]) => ({ skillId, freq, weight: freq / n }))
        .sort((a, b) => b.freq - a.freq || a.skillId.localeCompare(b.skillId))
    },

    async compare({ cv, offers, requirements }) {
      return { ...(await match(cv, offers.map((o) => o.text), requirements)), params: matchParams }
    },

    async readability({ index }) {
      const dates = index.dates || { dated: 0, total: 0 }
      const r = E.readabilityScore(index.text, { layout: index.layout, dates })
      return { ...r, params: { weights: E.READABILITY_WEIGHTS } }
    },

    async recommend({ cv, offers }) {
      const scored = []
      for (const o of offers) {
        // A single offer: every weight w_k is 1.
        const reqs = [...new Set(o.index.skills)].map((skillId) => ({ skillId, freq: 1, weight: 1 }))
        scored.push({ offerId: o.id, ...(await match(cv, [o.index.text], reqs)) })
      }
      const items = scored
        .filter((x) => x.scores.hybrid >= RECOMMENDATION.minScore)
        .sort((a, b) => b.scores.hybrid - a.scores.hybrid)
        .slice(0, RECOMMENDATION.limit)
      return { items, params: { ...matchParams, ...RECOMMENDATION } }
    },
  }
}
