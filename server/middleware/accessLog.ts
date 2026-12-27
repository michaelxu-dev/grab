import type { NextFunction, Request, Response } from 'express'
import { formatBytes } from '../../shared/format.ts'
import { writeAccessLine } from '../services/accessLogFile.ts'
import { getJob } from '../services/jobStore.ts'

// Behind Cloudflare Tunnel every request arrives from 127.0.0.1 (cloudflared), so the
// visitor's address and country come from headers Cloudflare adds. The server listens on
// loopback only, so nothing but the tunnel can set them.
export const clientIp = (req: Request) => req.get('cf-connecting-ip') ?? req.socket.remoteAddress ?? '-'
const country = (req: Request) => req.get('cf-ipcountry') ?? '--'

const DEVICES: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Macintosh/, 'Mac'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
]
const device = (req: Request) => {
  const ua = req.get('user-agent') ?? ''
  return DEVICES.find(([pattern]) => pattern.test(ua))?.[1] ?? (ua.slice(0, 40) || 'unknown')
}

const clip = (text: unknown, max = 120) => {
  const s = String(text ?? '').replace(/\s+/g, ' ')
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}

/** What a request did, or null for traffic not worth a line (progress polls, page assets). */
const describe = (req: Request): string | null => {
  if (req.method === 'GET' && req.path === '/info') return `lookup ${clip(req.query.url)}`
  if (req.method === 'POST' && req.path === '/jobs') {
    const body = (req.body ?? {}) as { url?: unknown; format?: unknown }
    return `download ${clip(body.format, 10)} ${clip(body.url)}`
  }
  if (req.method === 'POST' && req.path === '/admin/login') return 'admin login'
  const file = /^\/jobs\/([^/]+)\/file$/.exec(req.path)
  if (req.method === 'GET' && file) {
    const job = getJob(file[1])
    if (!job) return `save ${file[1]}`
    const size = job.fileSize === null ? '' : ` ${formatBytes(job.fileSize)}`
    return `save ${job.format}${size} "${clip(job.title ?? job.url, 80)}"`
  }
  return null
}

/**
 * One line per lookup, download and save, written when the response finishes so the
 * status code is known. Read it on /admin or with `docker logs <container>`.
 */
export function accessLog(req: Request, res: Response, next: NextFunction) {
  const action = describe(req)
  if (action) {
    res.on('finish', () => {
      writeAccessLine([new Date().toISOString(), clientIp(req), country(req), res.statusCode, action, device(req)])
    })
  }
  next()
}
