import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { AccessEntry } from '../../../shared/types.ts'
import '../../App.css'
import { adminLogin, adminLogout, fetchAccessLog, fetchStats, HttpError } from '../../api.ts'
import { t } from '../../i18n.ts'
import { LogView } from './LogView.tsx'

const REFRESH_MS = 5_000

/** /admin: the access log, behind the admin password. Refreshes itself while visible. */
export function AdminPage() {
  const [state, setState] = useState<'loading' | 'login' | 'log'>('loading')
  const [entries, setEntries] = useState<AccessEntry[]>([])
  const [downloads, setDownloads] = useState<number | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () =>
      Promise.all([fetchAccessLog(), fetchStats()]).then(
        ([log, stats]) => {
          setEntries(log)
          setDownloads(stats.downloads)
          setError(null)
          setState('log')
        },
        (err: Error) => {
          if (err instanceof HttpError && err.status === 401) {
            setEntries([])
            setState('login')
          } else setError(err.message)
        },
      ),
    [],
  )

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (state !== 'log') return
    const refresh = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [state, load])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    try {
      await adminLogin(password)
      setPassword('')
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const leave = async () => {
    try {
      await adminLogout()
      setEntries([])
      setState('login')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <main className={state === 'log' ? 'app admin' : 'app'}>
      <header className="job-head">
        <h1>{t.admin.title}</h1>
        {state === 'log' && (
          <button type="button" className="ghost small" onClick={leave}>
            {t.admin.logOut}
          </button>
        )}
      </header>

      {state === 'login' && (
        <form className="card form" onSubmit={submit}>
          <div className="url-row">
            <input
              type="password"
              autoComplete="current-password"
              aria-label={t.admin.password}
              placeholder={t.admin.password}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <button className="primary">{t.admin.logIn}</button>
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}

      {state === 'log' &&
        (entries.length === 0 ? (
          <p className="muted">{t.admin.empty}</p>
        ) : (
          <LogView entries={entries} downloads={downloads} />
        ))}
    </main>
  )
}
