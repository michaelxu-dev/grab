import { useCallback, useEffect, useRef, useState } from 'react'
import type { Format, Job } from '../../../shared/types.ts'
import { createJob, deleteJob, getJob } from '../../api.ts'

const STORAGE_KEY = 'grab.jobs'
const POLL_MS = 1000

const isActive = (job: Job) => job.status === 'queued' || job.status === 'downloading' || job.status === 'processing'

const loadSaved = (): Job[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Job[]
  } catch {
    return []
  }
}

/**
 * The download list. It is saved to localStorage, so a phone that reloads the tab
 * (common on iOS when switching apps) picks up its downloads where they were.
 */
export function useJobs() {
  const [jobs, setJobs] = useState<Job[]>(loadSaved)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs))
  }, [jobs])

  const replace = useCallback((next: Job) => {
    setJobs((list) => list.map((j) => (j.id === next.id ? next : j)))
  }, [])

  const drop = useCallback((id: string) => {
    setJobs((list) => list.filter((j) => j.id !== id))
  }, [])

  // On load, refresh every saved job once; ones the server has forgotten are dropped.
  useEffect(() => {
    for (const job of loadSaved()) {
      getJob(job.id).then(replace, () => drop(job.id))
    }
  }, [replace, drop])

  const jobsRef = useRef(jobs)
  useEffect(() => {
    jobsRef.current = jobs
  }, [jobs])

  const hasActive = jobs.some(isActive)
  useEffect(() => {
    if (!hasActive) return
    const timer = setInterval(() => {
      for (const job of jobsRef.current.filter(isActive)) {
        getJob(job.id).then(replace, () => drop(job.id))
      }
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [hasActive, replace, drop])

  const add = useCallback(async (url: string, format: Format) => {
    const job = await createJob(url, format)
    setJobs((list) => [job, ...list])
  }, [])

  const remove = useCallback(
    (id: string) => {
      drop(id)
      deleteJob(id).catch(() => {})
    },
    [drop],
  )

  return { jobs, add, remove }
}
