// Thin wrapper around the yt-dlp CLI. Every call uses an argument array (no shell),
// and the URL always follows `--`, so user input can never be read as a flag.
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import type { Format, VideoInfo } from '../../shared/types.ts'

const YTDLP = process.env.YTDLP_PATH ?? 'yt-dlp'
const FFMPEG_DIR =
  process.env.FFMPEG_LOCATION ?? (existsSync('C:\\ffmpeg\\bin') ? 'C:\\ffmpeg\\bin' : undefined)

const BASE_ARGS = [
  '--ignore-config',
  '--no-playlist',
  // The "generic" extractor fetches any URL, which would let the site probe the home
  // network once it is reachable through the tunnel. Only named sites are allowed.
  '--ies', 'default,-generic',
  // YouTube needs a JS runtime to solve its player challenges; reuse this Node binary.
  '--js-runtimes', `node:${process.execPath}`,
  ...(FFMPEG_DIR ? ['--ffmpeg-location', FFMPEG_DIR] : []),
]

// Force UTF-8 so titles with emoji or CJK survive the trip through stdout on Windows.
const ENV = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }

// iPhone Photos only accepts H.264/HEVC video with AAC audio; YouTube's top streams are
// AV1/VP9 + Opus, which save to Files but are refused by Photos. Tried in order:
//   1. separate H.264 video + AAC audio, merged (YouTube up to 1080p)
//   2. a single file that is already H.264 (TikTok, Instagram, X…)
//   3. anything at or under the height, then anything at all.
// Plain `bv`, not `bv*`: `bv*` also matches pre-muxed files, and YouTube only offers
// those at 360p, so a "1080p" request quietly came back as 360p.
const iphoneSafe = (height: number) => [
  '-f',
  [
    `bv[height<=${height}][vcodec^=avc1]+ba[acodec^=mp4a]`,
    `b[height<=${height}][vcodec^=avc1]`,
    `bv[height<=${height}]+ba`,
    `b[height<=${height}]`,
    'b',
  ].join('/'),
  '-S', 'vcodec:h264,res,acodec:m4a',
  '--merge-output-format', 'mp4',
]

const FORMAT_ARGS: Record<Format, string[]> = {
  best: ['-f', 'bv*+ba/b', '--merge-output-format', 'mp4'],
  '1080p': iphoneSafe(1080),
  '720p': iphoneSafe(720),
  mp3: ['-x', '--audio-format', 'mp3', '--audio-quality', '0'],
}

/** Turns yt-dlp's stderr into one readable sentence for the UI. */
export const toErrorMessage = (stderr: string): string => {
  const lines = stderr.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const last = [...lines].reverse().find((l) => l.startsWith('ERROR:')) ?? lines.at(-1)
  if (!last) return 'Download failed.'
  const message = last.replace(/^ERROR:\s*/, '').replace(/^\[[^\]]+\]\s*[\w-]+:\s*/, '')
  // The generic extractor is off, so an unknown site reports "No suitable extractor".
  if (/Unsupported URL|No suitable extractor/i.test(message)) return 'This site is not supported.'
  return message.length > 300 ? `${message.slice(0, 300)}…` : message
}

/** Kills yt-dlp and the ffmpeg it may have started (Windows needs the whole tree). */
export const killTree = (child: ChildProcess) => {
  if (child.exitCode !== null || child.pid === undefined) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGKILL')
  }
}

export const getVersion = (): Promise<string | null> =>
  new Promise((resolve) => {
    const child = spawn(YTDLP, ['--version'], { env: ENV })
    let out = ''
    child.stdout.on('data', (chunk: Buffer) => (out += chunk.toString('utf8')))
    child.on('error', () => resolve(null))
    child.on('close', (code) => resolve(code === 0 ? out.trim() : null))
  })

interface RawInfo {
  title?: string
  thumbnail?: string
  duration?: number
  uploader?: string
  channel?: string
  extractor_key?: string
}

export const getInfo = (url: string, timeoutMs = 45_000): Promise<VideoInfo> =>
  new Promise((resolve, reject) => {
    const child = spawn(YTDLP, [...BASE_ARGS, '-J', '--', url], { env: ENV })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      killTree(child)
      reject(new Error('Timed out reading the video info.'))
    }, timeoutMs)
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')))
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')))
    child.on('error', (err) => {
      clearTimeout(timer)
      reject(new Error(`Could not start yt-dlp: ${err.message}`))
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0) return reject(new Error(toErrorMessage(stderr)))
      try {
        const raw = JSON.parse(stdout) as RawInfo
        resolve({
          title: raw.title ?? 'Untitled',
          thumbnail: raw.thumbnail ?? null,
          duration: typeof raw.duration === 'number' ? raw.duration : null,
          uploader: raw.uploader ?? raw.channel ?? null,
          site: raw.extractor_key ?? 'Unknown',
        })
      } catch {
        reject(new Error('Could not read the video info.'))
      }
    })
  })

export interface DownloadEvents {
  onProgress: (percent: number | null, title: string | null) => void
  onPostprocess: () => void
}

// Markers keep our progress lines distinct from anything else yt-dlp prints.
const PROGRESS_TEMPLATE =
  'download:__PROG__ %(progress.downloaded_bytes)s %(progress.total_bytes,progress.total_bytes_estimate)s %(info.title)s'
const POSTPROCESS_TEMPLATE = 'postprocess:__PP__ %(progress.status)s'

/**
 * Downloads into `outDir`, which must be empty and dedicated to this job:
 * the caller finds the result by listing the folder, so no path is parsed from output.
 */
export const startDownload = (url: string, format: Format, outDir: string, events: DownloadEvents) => {
  const child = spawn(
    YTDLP,
    [
      ...BASE_ARGS,
      ...FORMAT_ARGS[format],
      '-P', outDir,
      '-o', '%(title).150B [%(id)s].%(ext)s',
      '--quiet', '--no-warnings', '--progress', '--newline',
      '--progress-template', PROGRESS_TEMPLATE,
      '--progress-template', POSTPROCESS_TEMPLATE,
      '--',
      url,
    ],
    { env: ENV },
  )

  let stderr = ''
  child.stderr.on('data', (chunk: Buffer) => {
    stderr = (stderr + chunk.toString('utf8')).slice(-8_000)
  })

  createInterface({ input: child.stdout }).on('line', (line) => {
    if (line.startsWith('__PP__')) return events.onPostprocess()
    const match = /^__PROG__ (\S+) (\S+) (.*)$/.exec(line)
    if (!match) return
    const done = Number(match[1])
    const total = Number(match[2])
    const percent = Number.isFinite(done) && Number.isFinite(total) && total > 0
      ? Math.min(100, (done / total) * 100)
      : null
    events.onProgress(percent, match[3] && match[3] !== 'NA' ? match[3] : null)
  })

  const finished = new Promise<void>((resolve, reject) => {
    child.on('error', (err) => reject(new Error(`Could not start yt-dlp: ${err.message}`)))
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(toErrorMessage(stderr)))))
  })

  return { child, finished }
}
