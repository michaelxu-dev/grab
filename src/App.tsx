import './App.css'
import { DownloadForm } from './features/downloader/DownloadForm.tsx'
import { JobCard } from './features/downloader/JobCard.tsx'
import { useJobs } from './features/downloader/useJobs.ts'
import { SavedCounter } from './features/stats/SavedCounter.tsx'
import { t } from './i18n.ts'

export default function App() {
  const { jobs, add, remove } = useJobs()
  const finished = jobs.filter((job) => job.status === 'done').length

  return (
    <main className="app">
      <header>
        <h1>Grab</h1>
        <p className="muted">{t.tagline}</p>
      </header>

      <DownloadForm onSubmit={add} />

      {jobs.length > 0 && (
        <section>
          <h2>{t.downloads}</h2>
          <ul className="jobs">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} onRemove={remove} />
            ))}
          </ul>
          <p className="muted small">{t.keptOneHour}</p>
        </section>
      )}

      <SavedCounter refreshKey={finished} />
    </main>
  )
}
