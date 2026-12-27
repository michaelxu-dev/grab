// The access log on disk, so the admin page can show it and it survives rebuilds.
// Same lines as stdout. Two files of at most MAX_BYTES each: old visitors' IPs age out.
import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { AccessEntry } from '../../shared/types.ts'
import { DATA_DIR } from './stats.ts'

const LOG_FILE = join(DATA_DIR, 'access.log')
const OLD_FILE = `${LOG_FILE}.1`
const MAX_BYTES = 2 * 1024 * 1024
const SEPARATOR = '  '

export const writeAccessLine = (fields: (string | number)[]) => {
  const line = fields.join(SEPARATOR)
  console.log(line)
  try {
    mkdirSync(DATA_DIR, { recursive: true })
    if ((statSync(LOG_FILE, { throwIfNoEntry: false })?.size ?? 0) > MAX_BYTES) renameSync(LOG_FILE, OLD_FILE)
    appendFileSync(LOG_FILE, `${line}\n`)
  } catch (err) {
    console.error('Could not write the access log:', err)
  }
}

const readLines = (file: string) => {
  try {
    return readFileSync(file, 'utf8').split('\n').filter(Boolean)
  } catch {
    return [] // Not created yet.
  }
}

/** The latest entries, newest first. */
export const readAccessLog = (limit: number): AccessEntry[] =>
  [...readLines(OLD_FILE), ...readLines(LOG_FILE)]
    .slice(-limit)
    .reverse()
    .map((line) => {
      const [time = '', ip = '', country = '', status = '', action = '', ...device] = line.split(SEPARATOR)
      return { time, ip, country, status: Number(status), action, device: device.join(' ') }
    })
