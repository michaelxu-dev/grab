import type { Job } from '../../../shared/types.ts'
import { fileUrl } from '../../api.ts'
import { formatBytes } from '../../../shared/format.ts'
import { t, translateError } from '../../i18n.ts'

export function JobCard({ job, onRemove }: { job: Job; onRemove: (id: string) => void }) {
  const active = job.status !== 'done' && job.status !== 'error'
  const showBar = job.status === 'downloading' || job.status === 'processing'

  return (
    <li className={`card job ${job.status}`}>
      <div className="job-head">
        <p className="title" title={job.title ?? job.url}>
          {job.fileName ?? job.title ?? job.url}
        </p>
        <button type="button" className="ghost small" onClick={() => onRemove(job.id)}>
          {active ? t.cancel : t.remove}
        </button>
      </div>

      <p className="muted">
        {t.formats[job.format]} · {t.status[job.status]}
        {job.status === 'downloading' && job.progress !== null && ` ${job.progress.toFixed(0)}%`}
        {job.fileSize !== null && ` · ${formatBytes(job.fileSize)}`}
      </p>

      {showBar && (
        <div className={job.progress === null ? 'bar indeterminate' : 'bar'}>
          <span style={{ width: `${job.progress ?? 100}%` }} />
        </div>
      )}

      {job.status === 'error' && <p className="error">{job.error && translateError(job.error)}</p>}

      {job.status === 'done' && (
        <a className="primary button" href={fileUrl(job.id)} download={job.fileName ?? true}>
          {t.saveToDevice}
        </a>
      )}
    </li>
  )
}
