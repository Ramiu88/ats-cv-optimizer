// JWT authentication: every route except register / login requires a valid
// token in the Authorization header (section 7.1 of chapter 2 of the report).
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/index.js'
import { HttpError } from '../lib/errors.js'

export const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })

export async function requireAuth(req, _res, next) {
  const header = req.get('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  let payload
  try {
    payload = token && jwt.verify(token, config.jwtSecret)
  } catch {
    payload = null
  }
  // The user is reloaded so that a deleted account or a changed role takes
  // effect immediately, not when the token expires.
  const user = payload && (await User.findById(payload.sub).catch(() => null))
  if (!user) throw new HttpError(401, 'Session expirée, reconnectez-vous.')
  req.user = user
  next()
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Accès réservé à l’administrateur.')
  next()
}
