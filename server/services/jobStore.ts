// In-memory download queue. Each job gets its own temp folder; finished files are
// kept for FILE_TTL_MS so the browser can fetch them, then swept away.
import type { ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Format, Job } from '../../shared/types.ts'
import { recordDownload } from './stats.ts'
import { killTree, startDownload } from './ytdlp.ts'

const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT ?? 2)
const MAX_JOBS = 50
const FILE_TTL_MS = 60 * 60 * 1000
const SWEEP_EVERY_MS = 5 * 60 * 1000

export const WORK_DIR = process.env.WORK_DIR ?? join(tmpdir(), 'video-downloader')

interface JobRecord extends Job {
  dir: string
  filePath: string | null
  child: ChildProcess | null
  finishedAt: number | null
}

const jobs = new Map<string, JobRecord>()

const toPublic = ({ dir: _d, filePath: _f, child: _c, finishedAt: _t, ...job }: JobRecord): Job => job

const activeCount = () => [...jobs.values()].filter((j) => j.child !== null).length

const finish = (job: JobRecord, patch: Partial<JobRecord>) => {
  Object.assign(job, patch, { child: null, finishedAt: Date.now() })
  pump()
}

const run = (job: JobRecord) => {
  mkdirSync(job.dir, { recursive: true })
  job.status = 'downloading'

  const { child, finished } = startDownload(job.url, job.format, job.dir, {
    onProgress: (percent, title) => {
      job.status = 'downloading'
      job.progress = percent
      if (title && !job.title) job.title = title
    },
    onPostprocess: () => {
      job.status = 'processing'
      job.progress = null
    },
  })
  job.child = child

  finished
    .then(() => {
      // Partial and intermediate files are gone once yt-dlp exits 0; take the largest left.
      const files = readdirSync(job.dir)
        .filter((name) => !name.endsWith('.part') && !name.endsWith('.ytdl'))
        .map((name) => ({ name, size: statSync(join(job.dir, name)).size }))
        .sort((a, b) => b.size - a.size)
      const file = files[0]
      if (!file) throw new Error('yt-dlp finished but produced no file.')
      finish(job, {
        status: 'done',
        progress: 100,
        fileName: file.name,
        fileSize: file.size,
        filePath: join(job.dir, file.name),
      })
      // The counter measures use of the service: the download is done whether or not
      // the user ever taps Save. Failed and cancelled downloads never get here.
      recordDownload(job.format)
    })
    .catch((err: unknown) => {
      if (!jobs.has(job.id)) return // cancelled
      finish(job, { status: 'error', error: err instanceof Error ? err.message : String(err) })
    })
}

const pump = () => {
  for (const job of jobs.values()) {
    if (activeCount() >= MAX_CONCURRENT) return
    if (job.status === 'queued') run(job)
  }
}

export const createJob = (url: string, format: Format): Job => {
  if (jobs.size >= MAX_JOBS) throw new Error('Too many downloads right now. Try again later.')
  const id = randomUUID()
  const job: JobRecord = {
    id,
    url,
    format,
    status: 'queued',
    progress: null,
    title: null,
    fileName: null,
    fileSize: null,
    error: null,
    createdAt: Date.now(),
    dir: join(WORK_DIR, id),
    filePath: null,
    child: null,
    finishedAt: null,
  }
  jobs.set(id, job)
  pump()
  return toPublic(job)
}

export const getJob = (id: string): Job | null => {
  const job = jobs.get(id)
  return job ? toPublic(job) : null
}

export const getJobFile = (id: string): { path: string; name: string } | null => {
  const job = jobs.get(id)
  return job?.filePath && job.fileName ? { path: job.filePath, name: job.fileName } : null
}

export const removeJob = (id: string): boolean => {
  const job = jobs.get(id)
  if (!job) return false
  jobs.delete(id)
  if (job.child) {
    killTree(job.child)
    job.child = null
  }
  // ffmpeg may still hold the file for a moment after the kill.
  setTimeout(() => rmSync(job.dir, { recursive: true, force: true }), 2_000)
  pump()
  return true
}

export const startSweeper = () => {
  rmSync(WORK_DIR, { recursive: true, force: true })
  mkdirSync(WORK_DIR, { recursive: true })
  setInterval(() => {
    const cutoff = Date.now() - FILE_TTL_MS
    for (const job of jobs.values()) {
      if (job.finishedAt !== null && job.finishedAt < cutoff) removeJob(job.id)
    }
  }, SWEEP_EVERY_MS).unref()
}
