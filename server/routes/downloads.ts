import { Router } from 'express'
import { isFormat, parseVideoUrl, type ApiError, type Job, type Stats, type VideoInfo } from '../../shared/types.ts'
import { createJob, getJob, getJobFile, removeJob } from '../services/jobStore.ts'
import { getStats } from '../services/stats.ts'
import { getInfo } from '../services/ytdlp.ts'

export const downloadsRouter = Router()

// GET /api/info?url=… → title/thumbnail preview, so the user can confirm before downloading.
downloadsRouter.get<object, VideoInfo | ApiError>('/info', async (req, res) => {
  const url = parseVideoUrl(String(req.query.url ?? ''))
  if (!url) return void res.status(400).json({ error: 'Paste a full http(s) link.' })
  try {
    res.json(await getInfo(url.href))
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : 'Could not read that link.' })
  }
})

// POST /api/jobs { url, format } → queued job; poll GET /api/jobs/:id for progress.
downloadsRouter.post<object, Job | ApiError>('/jobs', (req, res) => {
  const body = (req.body ?? {}) as { url?: unknown; format?: unknown }
  const url = parseVideoUrl(String(body.url ?? ''))
  if (!url) return void res.status(400).json({ error: 'Paste a full http(s) link.' })
  if (!isFormat(body.format)) return void res.status(400).json({ error: 'Unknown format.' })
  try {
    res.status(201).json(createJob(url.href, body.format))
  } catch (err) {
    res.status(429).json({ error: err instanceof Error ? err.message : 'Busy.' })
  }
})

downloadsRouter.get<{ id: string }, Job | ApiError>('/jobs/:id', (req, res) => {
  const job = getJob(req.params.id)
  if (!job) return void res.status(404).json({ error: 'Download not found or expired.' })
  res.json(job)
})

// The browser saves the file; res.download sets an RFC 5987 filename for non-ASCII titles.
downloadsRouter.get<{ id: string }>('/jobs/:id/file', (req, res) => {
  const file = getJobFile(req.params.id)
  if (!file) return void res.status(404).json({ error: 'File not ready or expired.' })
  res.download(file.path, file.name)
})

// GET /api/stats → lifetime download counter for the page footer.
downloadsRouter.get<object, Stats>('/stats', (_req, res) => {
  res.json(getStats())
})

// Cancels a running download, or forgets a finished one and deletes its file.
downloadsRouter.delete<{ id: string }>('/jobs/:id', (req, res) => {
  if (!removeJob(req.params.id)) return void res.status(404).json({ error: 'Download not found.' })
  res.status(204).end()
})
