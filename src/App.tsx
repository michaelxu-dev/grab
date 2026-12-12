import './App.css'
import { DownloadForm } from './features/downloader/DownloadForm.tsx'
import { JobCard } from './features/downloader/JobCard.tsx'
import { useJobs } from './features/downloader/useJobs.ts'
import { SavedCounter } from './features/stats/SavedCounter.tsx'

export default function App() {
  const { jobs, add, remove } = useJobs()
  const finished = jobs.filter((job) => job.status === 'done').length

  return (
    <main className="app">
      <header>
        <h1>Grab</h1>
        <p className="muted">Paste a link, pick a format, save the video.</p>
      </header>

      <DownloadForm onSubmit={add} />

      {jobs.length > 0 && (
        <section>
          <h2>Downloads</h2>
          <ul className="jobs">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} onRemove={remove} />
            ))}
          </ul>
          <p className="muted small">Files are kept on the server for one hour.</p>
        </section>
      )}

      <SavedCounter refreshKey={finished} />
    </main>
  )
}
