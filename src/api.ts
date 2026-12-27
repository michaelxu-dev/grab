import type { AccessEntry, ApiError, Format, Job, Stats, VideoInfo } from '../shared/types.ts'
import { t, translateError } from './i18n.ts'

export class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const request = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(path, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  })
  if (res.status === 204) return undefined as T
  const data = (await res.json().catch(() => null)) as T | ApiError | null
  if (!res.ok) {
    const error = data && typeof data === 'object' && 'error' in data ? data.error : null
    throw new HttpError(res.status, error ? translateError(error) : t.requestFailed(res.status))
  }
  return data as T
}

export const fetchInfo = (url: string) =>
  request<VideoInfo>(`/api/info?url=${encodeURIComponent(url)}`)

export const createJob = (url: string, format: Format) =>
  request<Job>('/api/jobs', { method: 'POST', body: JSON.stringify({ url, format }) })

export const getJob = (id: string) => request<Job>(`/api/jobs/${id}`)

export const deleteJob = (id: string) => request<void>(`/api/jobs/${id}`, { method: 'DELETE' })

export const fetchStats = () => request<Stats>('/api/stats')

export const adminLogin = (password: string) =>
  request<void>('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })

export const adminLogout = () => request<void>('/api/admin/logout', { method: 'POST' })

export const fetchAccessLog = () => request<AccessEntry[]>('/api/admin/log')

export const fileUrl = (id: string) => `/api/jobs/${id}/file`
