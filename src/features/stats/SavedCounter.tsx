import { useEffect, useState } from 'react'
import type { Stats } from '../../../shared/types.ts'
import { fetchStats } from '../../api.ts'
import { t } from '../../i18n.ts'

const REFRESH_MS = 60_000

/**
 * Lifetime "N videos downloaded" line at the bottom of the page. Hidden until it loads.
 * A change in refreshKey (one of this visitor's downloads finished) reloads it at once.
 */
export function SavedCounter({ refreshKey }: { refreshKey: number }) {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    const load = () => fetchStats().then(setStats, () => {})
    load()
    const timer = setInterval(load, REFRESH_MS)
    // Coming back to the tab (e.g. after saving on a phone) shows the new count.
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refreshKey])

  if (!stats) return null
  return <footer className="muted small counter">{t.downloadCount(stats.downloads, stats.since)}</footer>
}
