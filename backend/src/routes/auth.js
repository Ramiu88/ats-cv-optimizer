import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { User } from '../models/index.js'
import { requireAuth, signToken } from '../middleware/auth.js'
import { HttpError } from '../lib/errors.js'
import { deleteUserData } from '../lib/views.js'

const router = Router()
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const session = (user) => ({ token: signToken(user), user: user.toJSON() })

router.post('/register', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  if (!EMAIL.test(email) || password.length < 8)
    throw new HttpError(400, 'E-mail et mot de passe (8 caractères minimum) requis.')
  if (await User.exists({ email })) throw new HttpError(409, 'Cette adresse e-mail est déjà utilisée.')
  const user = await User.create({
    name: String(req.body?.name || '').trim() || email,
    email,
    passwordHash: await bcrypt.hash(password, 10),
  })
  res.status(201).json(session(user))
})

router.post('/login', async (req, res) => {
  const user = await User.findOne({ email: String(req.body?.email || '').trim().toLowerCase() })
  const ok = user && (await bcrypt.compare(String(req.body?.password || ''), user.passwordHash))
  if (!ok) throw new HttpError(401, 'Identifiants incorrects.')
  res.json(session(user))
})

router.get('/me', requireAuth, (req, res) => res.json(req.user.toJSON()))

router.delete('/me', requireAuth, async (req, res) => {
  await deleteUserData(req.user._id)
  res.status(204).end()
})

export default router
