// Configuration read from the environment (see .env.example).
const env = process.env
const isProd = env.NODE_ENV === 'production'

if (isProd && !env.JWT_SECRET) throw new Error('JWT_SECRET doit être défini en production.')

export const config = {
  isProd,
  port: Number(env.PORT) || 4000,
  mongoUrl: env.MONGO_URL || 'mongodb://localhost:27017/ats-cv-optimizer',
  jwtSecret: env.JWT_SECRET || 'dev-secret-a-changer',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  // Empty: the API scores with its built-in lexical engine (no Python service).
  nlpUrl: (env.NLP_URL || '').replace(/\/$/, ''),
  nlpTimeoutMs: Number(env.NLP_TIMEOUT_MS) || 60000,
  corsOrigin: env.CORS_ORIGIN || 'http://localhost:5173',
  // Created at startup when the database has no administrator.
  adminEmail: env.ADMIN_EMAIL || (isProd ? '' : 'admin@demo.ma'),
  adminPassword: env.ADMIN_PASSWORD || (isProd ? '' : 'admin123'),
  uploadMaxBytes: 5 * 1024 * 1024,
}
