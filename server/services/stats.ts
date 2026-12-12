// Lifetime counters, kept in a small JSON file so they survive restarts and rebuilds.
// In Docker, DATA_DIR is a named volume; the job queue itself stays in memory.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Format, Stats } from '../../shared/types.ts'

export const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data')
const STATS_FILE = join(DATA_DIR, 'stats.json')

interface StatsFile {
  since: string
  downloads: number
  byFormat: Partial<Record<Format, number>>
}

const load = (): StatsFile => {
  try {
    const saved = JSON.parse(readFileSync(STATS_FILE, 'utf8')) as Partial<StatsFile>
    if (typeof saved.since === 'string' && typeof saved.downloads === 'number') {
      return { since: saved.since, downloads: saved.downloads, byFormat: saved.byFormat ?? {} }
    }
  } catch {
    // No file yet (first run) or unreadable: start counting from now.
  }
  return { since: new Date().toISOString(), downloads: 0, byFormat: {} }
}

const stats = load()

// Write to a temp file and rename, so a crash mid-write never leaves half a JSON file.
const save = () => {
  try {
    mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(`${STATS_FILE}.tmp`, JSON.stringify(stats, null, 2))
    renameSync(`${STATS_FILE}.tmp`, STATS_FILE)
  } catch (err) {
    console.error('Could not save stats:', err)
  }
}

/** Counts one finished download. */
export const recordDownload = (format: Format) => {
  stats.downloads += 1
  stats.byFormat[format] = (stats.byFormat[format] ?? 0) + 1
  save()
}

/** What the page shows. The per-format split stays in the file, for the owner. */
export const getStats = (): Stats => ({ downloads: stats.downloads, since: stats.since })

/** Creates the file on first start, so the "since" date is the day the counter began. */
export const initStats = () => save()
