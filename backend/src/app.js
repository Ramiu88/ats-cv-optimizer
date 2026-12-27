import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { requireAdmin, requireAuth } from './middleware/auth.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { nlp } from './nlp/index.js'
import auth from './routes/auth.js'
import cvs from './routes/cvs.js'
import targetJobs from './routes/targetJobs.js'
import admin from './routes/admin.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(cors({ origin: config.corsOrigin.split(',') }))
  app.use(express.json({ limit: '1mb' }))

  const api = express.Router()
  api.get('/health', async (_req, res) => {
    const engine = await nlp.health().catch((err) => ({ status: 'indisponible', error: err.message }))
    res.json({ status: 'ok', nlp: engine })
  })
  api.use('/auth', auth)
  api.use('/cvs', requireAuth, cvs)
  api.use('/target-jobs', requireAuth, targetJobs)
  api.use('/admin', requireAuth, requireAdmin, admin)
  api.use(notFound)

  app.use('/api', api)
  app.use(notFound)
  app.use(errorHandler)
  return app
}
