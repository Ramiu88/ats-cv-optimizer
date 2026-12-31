// Client of the Python/FastAPI NLP service (table 3.4 of the report).
import { HttpError } from '../lib/errors.js'

export function httpNlp(baseUrl, timeoutMs) {
  async function call(method, path, body) {
    let res
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {},
        body: body instanceof FormData ? body : body && JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      console.error(`[nlp] ${method} ${path} : ${err.message}`)
      throw new HttpError(503, 'Le service d’analyse est indisponible. Réessayez dans un instant.')
    }
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      // 4xx: a problem with the document itself (unreadable file…), shown as is.
      const detail = typeof data?.detail === 'string' ? data.detail : null
      if (res.status < 500 && detail) throw new HttpError(res.status === 422 ? 422 : 400, detail)
      console.error(`[nlp] ${method} ${path} → ${res.status}`, data)
      throw new HttpError(502, 'Le service d’analyse a rencontré une erreur.')
    }
    return data
  }

  // Only what each computation needs travels to the service.
  const forMatching = (index) => ({ text: index.text, skills: index.skills, segments: index.segments, embeddings: index.embeddings })

  return {
    engine: 'nlp-service',

    health: () => call('GET', '/sante'),

    reloadSkills: () => call('POST', '/recharger-referentiel'),

    indexText: (text, { layout = null, dates = null, name = null } = {}) => call('POST', '/indexer-document', { text, layout, dates, name }),

    async indexFile(buffer, filename, mimetype) {
      const form = new FormData()
      form.append('file', new Blob([buffer], { type: mimetype }), filename)
      return call('POST', '/indexer-document', form)
    },

    async analyzeOffers(offerIndexes) {
      const r = await call('POST', '/analyser-offres', { offers: offerIndexes.map((o) => ({ skills: o.skills })) })
      return r.requirements
    },

    compare: ({ cv, offers, requirements }) =>
      call('POST', '/comparer', {
        cv: forMatching(cv),
        offers: offers.map(forMatching),
        requirements: requirements.map(({ skillId, freq, weight }) => ({ skillId, freq, weight })),
      }),

    readability: ({ index }) =>
      call('POST', '/lisibilite', { text: index.text, layout: index.layout, dates: index.dates }),

    recommend: ({ cv, offers }) =>
      call('POST', '/recommander', { cv: forMatching(cv), offers: offers.map((o) => ({ id: o.id, ...forMatching(o.index) })) }),
  }
}
