import type { AccessEntry } from '../../../shared/types.ts'
import { t } from '../../i18n.ts'
import './admin.css'

/** Splits "download 720p https://…" into its kind and the rest. */
const parseAction = (action: string) => {
  const [kind = '', ...rest] = action.split(' ')
  return { kind, details: kind === 'admin' ? '' : rest.join(' ') }
}

/** Links become clickable; only http(s), since visitors typed them. */
function Details({ text }: { text: string }) {
  const match = /^(.*?)(https?:\/\/\S+)$/.exec(text)
  if (!match || match[2].endsWith('…')) return text
  return (
    <>
      {match[1]}
      <a href={match[2]} target="_blank" rel="noreferrer noopener">{match[2]}</a>
    </>
  )
}

export function LogView({ entries, downloads }: { entries: AccessEntry[]; downloads: number | null }) {
  const visits = entries.filter((entry) => parseAction(entry.action).kind !== 'admin')
  const tiles = [
    [t.admin.tiles.downloads, downloads ?? '–'],
    [t.admin.tiles.visitors, new Set(visits.map((entry) => entry.ip)).size],
    [t.admin.tiles.requests, visits.length],
    [t.admin.tiles.failed, visits.filter((entry) => entry.status >= 400).length],
  ] as const
  const [time, action, details, status, ip, country, device] = t.admin.columns

  return (
    <>
      <dl className="tiles">
        {tiles.map(([label, value]) => (
          <div key={label} className="card">
            <dt className="muted">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">{t.admin.tilesNote(entries.length)}</p>

      <div className="card log">
        <table>
          <thead>
            <tr>
              {[time, action, details, status, ip, country, device].map((name) => (
                <th key={name} scope="col">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, i) => {
              const { kind, details: text } = parseAction(entry.action)
              return (
                <tr key={entries.length - i}>
                  <td>{new Date(entry.time).toLocaleString()}</td>
                  <td><span className={`badge ${kind}`}>{t.admin.kinds[kind] ?? kind}</span></td>
                  <td className="details"><Details text={text} /></td>
                  <td className={entry.status >= 400 ? 'failed' : undefined}>{entry.status}</td>
                  <td>{entry.ip}</td>
                  <td>{entry.country}</td>
                  <td>{entry.device}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
