import type { VideoInfo } from '../../../shared/types.ts'
import { formatDuration } from './format.ts'

export function VideoPreview({ info }: { info: VideoInfo }) {
  return (
    <div className="preview">
      {info.thumbnail && <img src={info.thumbnail} alt="" referrerPolicy="no-referrer" loading="lazy" />}
      <div>
        <p className="title">{info.title}</p>
        <p className="muted">
          {[info.site, info.uploader, info.duration !== null ? formatDuration(info.duration) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
    </div>
  )
}
