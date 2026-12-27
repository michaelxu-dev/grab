// Admin password and sessions. The owner picks the password with `npm run admin:password`;
// only a salted scrypt hash is stored. Until one is set, nobody can log in.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { DATA_DIR } from './stats.ts'

const HASH_FILE = join(DATA_DIR, 'admin-password.scrypt')
export const MIN_PASSWORD_LENGTH = 12
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000

const derive = promisify<string, Buffer, number, Buffer>(scrypt)

/** "<salt>:<hash>" in hex, or null if no password is set. */
const storedHash = () => {
  try {
    const hash = readFileSync(HASH_FILE, 'utf8').trim()
    return /^[0-9a-f]{32}:[0-9a-f]{128}$/.test(hash) ? hash : null
  } catch {
    return null
  }
}

const matches = async (password: string, stored: string) => {
  const [salt, hash] = stored.split(':').map((hex) => Buffer.from(hex, 'hex'))
  return timingSafeEqual(await derive(password, salt, hash.length), hash)
}

/** Replaces the password. Existing logins stop working. */
export const setPassword = async (password: string) => {
  const salt = randomBytes(16)
  const hash = await derive(password, salt, 64)
  mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(HASH_FILE, `${salt.toString('hex')}:${hash.toString('hex')}`, { mode: 0o600 })
}

// Guessing limit: MAX_ATTEMPTS per visitor per window. A successful login clears it.
const MAX_ATTEMPTS = 10
const WINDOW_MS = 15 * 60 * 1000
const attempts = new Map<string, { count: number; resets: number }>()

/** One home gets a whole IPv6 /64, so those addresses count as one visitor. */
const visitor = (ip: string) => (ip.includes(':') && !ip.includes('.') ? ip.split(':').slice(0, 4).join(':') : ip)

/** Counts an attempt; false once this visitor has used them all. */
export const allowAttempt = (ip: string) => {
  const now = Date.now()
  for (const [key, entry] of attempts) if (entry.resets < now) attempts.delete(key)
  const entry = attempts.get(visitor(ip)) ?? { count: 0, resets: now + WINDOW_MS }
  entry.count += 1
  attempts.set(visitor(ip), entry)
  return entry.count <= MAX_ATTEMPTS
}

export const clearAttempts = (ip: string) => attempts.delete(visitor(ip))

// In memory: a restart logs the admin out. Each session remembers the password it used.
const sessions = new Map<string, { expires: number; hash: string }>()

/** A new session token, or null if the password is wrong or none is set. */
export const login = async (password: string) => {
  const hash = storedHash()
  if (!hash || !(await matches(password, hash))) return null
  for (const [token, session] of sessions) if (session.expires < Date.now()) sessions.delete(token)
  const token = randomBytes(32).toString('hex')
  sessions.set(token, { expires: Date.now() + SESSION_MS, hash })
  return token
}

export const isLoggedIn = (token: string | undefined) => {
  const session = token ? sessions.get(token) : undefined
  return session !== undefined && session.expires > Date.now() && session.hash === storedHash()
}

export const logout = (token: string | undefined) => {
  if (token) sessions.delete(token)
}
