import { useEffect, useState } from 'react'
import type { Region } from '../data/regions'
import type { PhotoRecord } from '../storage/db'
import { objectUrl } from '../objectUrl'

interface Props {
  region: Region
  photos: PhotoRecord[]
  coverId: string | undefined
  onClose: () => void
  onAddPhoto: () => void
  onSetCover: (photo: PhotoRecord) => Promise<void>
  onDelete: (photo: PhotoRecord) => Promise<void>
}

/** All photos of one 시·군·구. Opens when its shape on the map is clicked. */
export function RegionPanel({ region, photos, coverId, onClose, onAddPhoto, onSetCover, onDelete }: Props) {
  const [viewingId, setViewingId] = useState<string | null>(null)
  const viewing = photos.find((p) => p.id === viewingId) ?? null

  useEffect(() => {
    if (viewing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, viewing])

  return (
    <>
      <aside className="panel" aria-label={`${region.name} 사진`}>
        <header className="panel-header">
          <div>
            {region.name !== region.sidoName && <p className="muted">{region.sidoName}</p>}
            <h2>{region.name}</h2>
            <p className="muted">사진 {photos.length}장</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="닫기">×</button>
        </header>
        <button type="button" className="primary wide" onClick={onAddPhoto}>이 지역에 사진 추가</button>
        <ul className="photo-grid">
          {photos.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setViewingId(p.id)} aria-label={p.fileName}>
                <Thumb photo={p} />
                {p.id === coverId && <span className="badge">대표</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      {viewing && (
        <PhotoViewer
          photo={viewing}
          isCover={viewing.id === coverId}
          onClose={() => setViewingId(null)}
          onSetCover={() => onSetCover(viewing)}
          onDelete={async () => {
            if (!window.confirm('이 사진을 삭제할까요? 되돌릴 수 없습니다.')) return
            await onDelete(viewing)
            setViewingId(null)
          }}
        />
      )}
    </>
  )
}

function Thumb({ photo }: { photo: PhotoRecord }) {
  return <img src={objectUrl(photo.display)} alt="" loading="lazy" />
}

interface ViewerProps {
  photo: PhotoRecord
  isCover: boolean
  onClose: () => void
  onSetCover: () => Promise<void>
  onDelete: () => Promise<void>
}

function PhotoViewer({ photo, isCover, onClose, onSetCover, onDelete }: ViewerProps) {
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overlay viewer" onClick={onClose}>
      <div className="viewer-body" onClick={(e) => e.stopPropagation()}>
        <img src={objectUrl(photo.original)} alt={photo.fileName} />
        <div className="viewer-bar">
          <span className="muted">
            {photo.fileName} · {new Date(photo.createdAt).toLocaleDateString('ko-KR')} 추가
          </span>
          <div className="viewer-actions">
            <button type="button" onClick={() => run(onSetCover)} disabled={isCover || busy}>
              {isCover ? '대표 사진' : '대표 사진으로 지정'}
            </button>
            <button type="button" className="danger" onClick={() => run(onDelete)} disabled={busy}>삭제</button>
            <button type="button" onClick={onClose}>닫기</button>
          </div>
        </div>
      </div>
    </div>
  )
}
