// Types shared by the Express API and the React client.

export const FORMATS = ['best', '1080p', '720p', 'mp3'] as const
export type Format = (typeof FORMATS)[number]

export const isFormat = (value: unknown): value is Format =>
  typeof value === 'string' && (FORMATS as readonly string[]).includes(value)

export type JobStatus = 'queued' | 'downloading' | 'processing' | 'done' | 'error'

export interface Job {
  id: string
  url: string
  format: Format
  status: JobStatus
  /** 0–100 for the current stream; null while unknown. */
  progress: number | null
  title: string | null
  fileName: string | null
  fileSize: number | null
  error: string | null
  createdAt: number
}

export interface VideoInfo {
  title: string
  thumbnail: string | null
  /** Seconds. */
  duration: number | null
  uploader: string | null
  site: string
}

/** Lifetime counter shown at the bottom of the page. */
export interface Stats {
  /** Downloads that finished on the server; failed and cancelled ones are not counted. */
  downloads: number
  /** ISO date the counter started. */
  since: string
}

/** One access log line, shown on /admin. */
export interface AccessEntry {
  time: string
  ip: string
  country: string
  status: number
  action: string
  device: string
}

export interface ApiError {
  error: string
}

/** Only http(s) links are accepted; anything else is rejected before yt-dlp sees it. */
export const parseVideoUrl = (input: string): URL | null => {
  try {
    const url = new URL(input.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}
