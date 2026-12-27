import express, { type NextFunction, type Request, type Response } from 'express'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { accessLog } from './middleware/accessLog.ts'
import { adminRouter } from './routes/admin.ts'
import { downloadsRouter } from './routes/downloads.ts'
import { startSweeper, WORK_DIR } from './services/jobStore.ts'
import { DATA_DIR, initStats } from './services/stats.ts'
import { getVersion } from './services/ytdlp.ts'

// Loopback only: the outside world reaches this through Cloudflare Tunnel, never directly.
const HOST = process.env.HOST ?? '127.0.0.1'
const PORT = Number(process.env.PORT ?? 3002)
const DIST = join(import.meta.dirname, '..', 'dist')

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '16kb' }))
// Before the routes, so it sees every API request; after json(), so it can read the body.
app.use('/api', accessLog)

app.get('/api/health', async (_req, res) => {
  const ytdlp = await getVersion()
  res.status(ytdlp ? 200 : 503).json({ ok: ytdlp !== null, ytdlp })
})

app.use('/api/admin', adminRouter)
app.use('/api', downloadsRouter)
// New feature areas (e.g. creator tools) mount here as their own routers.

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' })
})

// After `npm run build`, serve the React app from the same origin as the API.
if (existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get('/admin', (_req, res) => res.sendFile(join(DIST, 'index.html')))
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err)
  res.status(500).json({ error: 'Server error.' })
})

startSweeper()
initStats()
app.listen(PORT, HOST, async () => {
  const ytdlp = await getVersion()
  console.log(`API on http://${HOST}:${PORT}  (UI ${existsSync(DIST) ? 'from dist/' : 'via Vite dev server'})`)
  console.log(`yt-dlp ${ytdlp ?? 'NOT FOUND — install with: python -m pip install -U yt-dlp'}`)
  console.log(`work dir ${WORK_DIR}`)
  console.log(`data dir ${DATA_DIR}`)
})
