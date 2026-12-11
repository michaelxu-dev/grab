import { useEffect, useState, type FormEvent } from 'react'
import { FORMAT_LABELS, FORMATS, parseVideoUrl, type Format, type VideoInfo } from '../../../shared/types.ts'
import { fetchInfo } from '../../api.ts'
import { VideoPreview } from './VideoPreview.tsx'

interface Props {
  onSubmit: (url: string, format: Format) => Promise<void>
}

// 1080p and 720p are picked to save straight into iPhone Photos; these two are not.
const FORMAT_HINTS: Partial<Record<Format, string>> = {
  best: 'Highest quality, but iPhone Photos may refuse it. Pick 1080p to save on an iPhone.',
  mp3: 'Audio saves to the Files app, not Photos.',
}

/** The last lookup's answer, tagged with the link it answers. */
type Lookup = { href: string; info: VideoInfo } | { href: string; message: string }

type Preview =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; info: VideoInfo }
  | { state: 'error'; message: string }

// Derived, not stored: a lookup for an older link reads as "loading" for the current one.
const toPreview = (href: string | null, lookup: Lookup | null): Preview => {
  if (!href) return { state: 'idle' }
  if (lookup?.href !== href) return { state: 'loading' }
  return 'info' in lookup ? { state: 'ready', info: lookup.info } : { state: 'error', message: lookup.message }
}

export function DownloadForm({ onSubmit }: Props) {
  const [url, setUrl] = useState('')
  const [format, setFormat] = useState<Format>('1080p')
  const [lookup, setLookup] = useState<Lookup | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const href = parseVideoUrl(url)?.href ?? null
  const preview = toPreview(href, lookup)

  // Look the link up shortly after the user stops typing or pastes.
  useEffect(() => {
    if (!href) return
    let stale = false
    const timer = setTimeout(() => {
      fetchInfo(href).then(
        (info) => !stale && setLookup({ href, info }),
        (err: Error) => !stale && setLookup({ href, message: err.message }),
      )
    }, 400)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [href])

  const paste = async () => {
    try {
      setUrl((await navigator.clipboard.readText()).trim())
    } catch {
      setError('Clipboard access was blocked. Long-press the box and paste instead.')
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!href) return setError('Paste a full link that starts with https://')
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(href, format)
      setUrl('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <div className="url-row">
        <input
          type="url"
          inputMode="url"
          placeholder="Paste a YouTube, TikTok, Instagram… link"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setError(null)
          }}
          aria-label="Video link"
          autoFocus
        />
        {url ? (
          <button type="button" className="ghost" onClick={() => setUrl('')}>
            Clear
          </button>
        ) : (
          <button type="button" className="ghost" onClick={paste}>
            Paste
          </button>
        )}
      </div>

      <fieldset className="formats">
        <legend>Format</legend>
        {FORMATS.map((f) => (
          <label key={f} className={f === format ? 'chip selected' : 'chip'}>
            <input type="radio" name="format" value={f} checked={f === format} onChange={() => setFormat(f)} />
            {FORMAT_LABELS[f]}
          </label>
        ))}
      </fieldset>
      {FORMAT_HINTS[format] && <p className="muted">{FORMAT_HINTS[format]}</p>}

      {preview.state === 'loading' && <p className="muted">Looking up the video…</p>}
      {preview.state === 'error' && <p className="error">{preview.message}</p>}
      {preview.state === 'ready' && <VideoPreview info={preview.info} />}
      {error && <p className="error">{error}</p>}

      <button type="submit" className="primary" disabled={!href || submitting}>
        {submitting ? 'Starting…' : 'Download'}
      </button>
    </form>
  )
}
