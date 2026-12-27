import { Router, type CookieOptions, type Request } from 'express'
import { clientIp } from '../middleware/accessLog.ts'
import { readAccessLog } from '../services/accessLogFile.ts'
import { allowAttempt, clearAttempts, isLoggedIn, login, logout, SESSION_MS } from '../services/adminAuth.ts'

const COOKIE = 'grab_admin'
const COOKIE_OPTIONS: CookieOptions = { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/admin' }
const MAX_ENTRIES = 500

const sessionToken = (req: Request) =>
  new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]+)`).exec(req.get('cookie') ?? '')?.[1]

export const adminRouter = Router()

adminRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

adminRouter.post('/login', async (req, res) => {
  if (!allowAttempt(clientIp(req))) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
    return
  }
  const password = (req.body as { password?: unknown } | undefined)?.password
  const token = typeof password === 'string' ? await login(password) : null
  if (!token) {
    res.status(401).json({ error: 'Wrong password.' })
    return
  }
  clearAttempts(clientIp(req))
  res.cookie(COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_MS }).status(204).end()
})

// Everything below needs a login.
adminRouter.use((req, res, next) => {
  if (isLoggedIn(sessionToken(req))) next()
  else res.status(401).json({ error: 'Please log in.' })
})

adminRouter.get('/log', (_req, res) => {
  res.json(readAccessLog(MAX_ENTRIES))
})

adminRouter.post('/logout', (req, res) => {
  logout(sessionToken(req))
  res.clearCookie(COOKIE, COOKIE_OPTIONS).status(204).end()
})
