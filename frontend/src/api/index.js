// Single entry point for every backend call. Pages import from here only, so
// switching from the mock to the real Express API is a matter of setting
// VITE_USE_MOCK=false.
import { mockRequest } from './mock'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const TOKEN_KEY = 'ats.token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function request(method, path, body) {
  const token = getToken()
  if (USE_MOCK) return mockRequest(method, path, body, token)

  const isForm = body instanceof FormData
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(isForm || body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
  })
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.message || `Erreur ${res.status}`, res.status)
  return data
}

export const api = {
  // Auth
  register: (data) => request('POST', '/auth/register', data),
  login: (data) => request('POST', '/auth/login', data),
  me: () => request('GET', '/auth/me'),
  deleteAccount: () => request('DELETE', '/auth/me'),

  // CVs
  listCvs: () => request('GET', '/cvs'),
  getCv: (id) => request('GET', `/cvs/${id}`),
  createCv: (data) => request('POST', '/cvs', data),
  updateCv: (id, data) => request('PUT', `/cvs/${id}`, data),
  duplicateCv: (id) => request('POST', `/cvs/${id}/duplicate`),
  deleteCv: (id) => request('DELETE', `/cvs/${id}`),
  importCv: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('POST', '/cvs/import', form)
  },
  // Runs and stores an ATS readability analysis (score /100, 6 criteria, extracted text).
  analyzeReadability: (id) => request('POST', `/cvs/${id}/readability`),
  getHistory: (id) => request('GET', `/cvs/${id}/history`),
  // { catalogSize, minScore, items: [{ offer, scores, common, probable, missing, rank }] }
  getRecommendations: (id) => request('GET', `/cvs/${id}/recommendations`),

  // Target jobs
  listTargetJobs: () => request('GET', '/target-jobs'),
  getTargetJob: (id) => request('GET', `/target-jobs/${id}`),
  createTargetJob: (data) => request('POST', '/target-jobs', data),
  deleteTargetJob: (id) => request('DELETE', `/target-jobs/${id}`),
  addOffer: (jobId, data) => request('POST', `/target-jobs/${jobId}/offers`, data),
  removeOffer: (jobId, offerId) => request('DELETE', `/target-jobs/${jobId}/offers/${offerId}`),
  compare: (jobId, cvId) => request('POST', `/target-jobs/${jobId}/compare`, { cvId }),

  // Admin
  listSkills: () => request('GET', '/admin/skills'),
  createSkill: (data) => request('POST', '/admin/skills', data),
  deleteSkill: (id) => request('DELETE', `/admin/skills/${id}`),
  listCatalog: () => request('GET', '/admin/offers'),
  createCatalogOffer: (data) => request('POST', '/admin/offers', data),
  deleteCatalogOffer: (id) => request('DELETE', `/admin/offers/${id}`),
  listUsers: () => request('GET', '/admin/users'),
  deleteUser: (id) => request('DELETE', `/admin/users/${id}`),
}

export const isMock = USE_MOCK
