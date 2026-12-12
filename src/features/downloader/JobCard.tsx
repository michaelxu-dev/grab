import { FORMAT_LABELS, type Job } from '../../../shared/types.ts'
import { fileUrl } from '../../api.ts'
import { formatBytes } from '../../../shared/format.ts'

const STATUS_TEXT: Record<Job['status'], string> = {
  queued: 'Waiting in line…',
  downloading: 'Downloading',
  processing: 'Finishing up…',
  done: 'Ready',
  error: 'Failed',
}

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
          {active ? 'Cancel' : 'Remove'}
        </button>
      </div>

      <p className="muted">
        {FORMAT_LABELS[job.format]} · {STATUS_TEXT[job.status]}
        {job.status === 'downloading' && job.progress !== null && ` ${job.progress.toFixed(0)}%`}
        {job.fileSize !== null && ` · ${formatBytes(job.fileSize)}`}
      </p>

      {showBar && (
        <div className={job.progress === null ? 'bar indeterminate' : 'bar'}>
          <span style={{ width: `${job.progress ?? 100}%` }} />
        </div>
      )}

      {job.status === 'error' && <p className="error">{job.error}</p>}

      {job.status === 'done' && (
        <a className="primary button" href={fileUrl(job.id)} download={job.fileName ?? true}>
          Save to device
        </a>
      )}
    </li>
  )
}
