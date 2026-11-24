import { useEffect, useState } from 'react'
import { REGION_BY_CODE, SIDOS, searchRegions, type Region } from '../data/regions'
import { objectUrl } from '../objectUrl'

interface Props {
  file: File
  initialRegionCode: string | null
  onCancel: () => void
  onSave: (regionCode: string) => Promise<void>
}

/** Shows the picked photo and asks which 시·군·구 it belongs to. */
export function AddPhotoDialog({ file, initialRegionCode, onCancel, onSave }: Props) {
  const preview = objectUrl(file)
  const [previewFailed, setPreviewFailed] = useState(false)
  const initial = initialRegionCode ? REGION_BY_CODE.get(initialRegionCode) : undefined
  const [sidoCode, setSidoCode] = useState(initial?.sidoCode ?? '')
  const [regionCode, setRegionCode] = useState(initial?.code ?? '')
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sido = SIDOS.find((s) => s.code === sidoCode)
  const matches = searchRegions(query)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel, saving])

  function choose(region: Region) {
    setSidoCode(region.sidoCode)
    setRegionCode(region.code)
    setQuery('')
  }

  async function save() {
    if (!regionCode) return
    setSaving(true)
    setError(null)
    try {
      await onSave(regionCode)
    } catch (e) {
      setError(e instanceof Error ? e.message : '사진을 저장하지 못했습니다.')
      setSaving(false)
    }
  }

  return (
    <div className="overlay" onClick={() => !saving && onCancel()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="add-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="add-title">사진 추가</h2>

        <div className="dialog-preview">
          {!previewFailed ? (
            <img src={preview} alt={file.name} onError={() => setPreviewFailed(true)} />
          ) : (
            <p className="muted">미리보기를 표시할 수 없는 사진입니다.</p>
          )}
        </div>
        <p className="file-name">{file.name}</p>

        <label className="field">
          <span>지역 검색</span>
          <input
            type="search"
            placeholder="예: 군산"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </label>
        {matches.length > 0 && (
          <ul className="search-results">
            {matches.map((r) => (
              <li key={r.code}>
                <button type="button" onClick={() => choose(r)}>
                  {r.name !== r.sidoName && <span className="muted">{r.sidoName}</span>} {r.name}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="field-row">
          <label className="field">
            <span>시·도</span>
            <select
              value={sidoCode}
              onChange={(e) => {
                setSidoCode(e.target.value)
                setRegionCode('')
              }}
            >
              <option value="">선택</option>
              {SIDOS.map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>시·군·구</span>
            <select value={regionCode} onChange={(e) => setRegionCode(e.target.value)} disabled={!sido}>
              <option value="">선택</option>
              {sido?.regions.map((r) => (
                <option key={r.code} value={r.code}>{r.name}</option>
              ))}
            </select>
          </label>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" onClick={onCancel} disabled={saving}>취소</button>
          <button type="button" className="primary" onClick={save} disabled={!regionCode || saving}>
            {saving ? '저장 중…' : '지도에 추가'}
          </button>
        </div>
      </div>
    </div>
  )
}
