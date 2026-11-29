import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { AddPhotoDialog } from './components/AddPhotoDialog'
import { MapCanvas, type FilledRegion } from './components/MapCanvas'
import { RegionPanel } from './components/RegionPanel'
import { REGION_ALIASES, REGION_BY_CODE } from './data/regions'
import { makeDisplayImage } from './image'
import { releaseObjectUrl } from './objectUrl'
import { addPhoto, deletePhoto, loadAll, requestPersistentStorage, setCover, type PhotoRecord } from './storage/db'
import { addCloudPhoto, currentSession, deleteCloudPhoto, loadCloudPhotos, onAuthChange, setCloudCover, signInWithKakao, signOut, type AuthUser } from './storage/cloud'
import { cloudEnabled } from './supabase'
import './App.css'

interface Pending {
  file: File
  regionCode: string | null
}

export default function App() {
  const [photos, setPhotos] = useState<PhotoRecord[]>([])
  const [covers, setCovers] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [openRegionCode, setOpenRegionCode] = useState<string | null>(null)
  const [lastRegionCode, setLastRegionCode] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authReady, setAuthReady] = useState(!cloudEnabled)
  const fileInput = useRef<HTMLInputElement>(null)
  const pickingForRegion = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadForSession(sessionUser: AuthUser | null) {
      setLoaded(false)
      try {
        if (sessionUser) {
          const cloud = await loadCloudPhotos()
          const local = await loadAll(REGION_ALIASES)
          const cloudIds = new Set(cloud.photos.map((photo) => photo.id))
          let uploaded = false
          for (const photo of local.photos) {
            if (!cloudIds.has(photo.id)) {
              await addCloudPhoto(photo)
              uploaded = true
            }
          }
          for (const [code, photoId] of Object.entries(local.covers)) {
            if (!cloud.covers[code]) await setCloudCover(code, photoId)
          }
          const synced = uploaded ? await loadCloudPhotos() : cloud
          if (active) {
            setPhotos(synced.photos)
            setCovers(synced.covers)
          }
        } else {
          const local = await loadAll(REGION_ALIASES)
          if (active) {
            setPhotos(local.photos)
            setCovers(local.covers)
          }
        }
      } catch {
        if (active) setError('저장된 사진을 불러오지 못했습니다.')
      } finally {
        if (active) {
          setLoaded(true)
          setAuthReady(true)
        }
      }
    }

    if (!cloudEnabled) {
      void loadForSession(null)
      return () => { active = false }
    }

    let unsubscribe = () => {}
    void currentSession()
      .then((session) => {
        if (!active) return
        setUser(session?.user ?? null)
        void loadForSession(session?.user ?? null)
        unsubscribe = onAuthChange((nextSession) => {
          if (!active) return
          setUser(nextSession?.user ?? null)
          void loadForSession(nextSession?.user ?? null)
        })
      })
      .catch(() => {
        if (active) {
          setError('로그인 상태를 확인하지 못했습니다.')
          setAuthReady(true)
        }
      })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const photosByRegion = useMemo(() => {
    const byRegion = new Map<string, PhotoRecord[]>()
    for (const photo of photos) {
      const list = byRegion.get(photo.regionCode)
      if (list) list.push(photo)
      else byRegion.set(photo.regionCode, [photo])
    }
    for (const list of byRegion.values()) list.sort((a, b) => b.createdAt - a.createdAt)
    return byRegion
  }, [photos])

  const filled = useMemo(() => {
    const byId = new Map(photos.map((p) => [p.id, p]))
    const result: FilledRegion[] = []
    for (const [code, photoId] of Object.entries(covers)) {
      const region = REGION_BY_CODE.get(code)
      const photo = byId.get(photoId)
      if (region && photo) result.push({ region, photo })
    }
    return result
  }, [covers, photos])

  function pickPhoto(regionCode: string | null) {
    pickingForRegion.current = regionCode
    const input = fileInput.current
    if (!input) return
    input.value = ''
    input.click()
  }

  function onFilePicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPending({ file, regionCode: pickingForRegion.current ?? lastRegionCode })
  }

  async function savePending(regionCode: string) {
    if (!pending) return
    const { file } = pending
    const display = await makeDisplayImage(file)
    const photo: PhotoRecord = {
      id: crypto.randomUUID(),
      regionCode,
      fileName: file.name,
      createdAt: Date.now(),
      original: file,
      display: display.blob,
      width: display.width,
      height: display.height,
    }
    const coverId = user ? await addCloudPhoto(photo) : await addPhoto(photo)
    setPhotos((list) => [...list, photo])
    setCovers((c) => ({ ...c, [regionCode]: coverId }))
    setLastRegionCode(regionCode)
    releaseObjectUrl(file)
    setPending(null)
    if (!user) requestPersistentStorage()
  }

  async function changeCover(photo: PhotoRecord) {
    try {
      if (user) await setCloudCover(photo.regionCode, photo.id)
      else await setCover(photo.regionCode, photo.id)
      setCovers((c) => ({ ...c, [photo.regionCode]: photo.id }))
    } catch {
      setError('대표 사진을 바꾸지 못했습니다.')
    }
  }

  async function removePhoto(photo: PhotoRecord) {
    try {
      const coverId = user ? await deleteCloudPhoto(photo) : await deletePhoto(photo)
      setPhotos((list) => list.filter((p) => p.id !== photo.id))
      setCovers((c) => {
        const next = { ...c }
        if (coverId) next[photo.regionCode] = coverId
        else delete next[photo.regionCode]
        return next
      })
      if (!coverId) setOpenRegionCode(null)
      releaseObjectUrl(photo.display)
      releaseObjectUrl(photo.original)
    } catch {
      setError('사진을 삭제하지 못했습니다.')
    }
  }

  const closePanel = useCallback(() => setOpenRegionCode(null), [])
  const cancelPending = useCallback(() => {
    setPending((p) => {
      if (p) releaseObjectUrl(p.file)
      return null
    })
  }, [])

  const openRegion = openRegionCode ? REGION_BY_CODE.get(openRegionCode) : undefined
  const visitedCount = filled.length
  const userName = user?.user_metadata?.name ?? user?.user_metadata?.nickname ?? user?.email ?? '카카오 사용자'

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>PhotoMap</h1>
          {loaded && authReady && (
            <p className="muted">
              {visitedCount === 0 ? '지역을 누르거나 사진 추가를 눌러 첫 여행지를 채워 보세요.' : `${visitedCount}개 지역 · 사진 ${photos.length}장`}
            </p>
          )}
        </div>
        <div className="topbar-actions">
          {cloudEnabled && (user ? (
            <>
              <span className="user-chip">{userName}</span>
              <button type="button" onClick={() => signOut().catch(() => setError('로그아웃하지 못했습니다.'))}>로그아웃</button>
            </>
          ) : (
            <button type="button" className="kakao-login" onClick={() => signInWithKakao().catch(() => setError('카카오 로그인을 시작하지 못했습니다.'))}>카카오로 로그인</button>
          ))}
          <button type="button" className="primary" onClick={() => pickPhoto(null)}>사진 추가</button>
        </div>
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={onFilePicked} />
      </header>

      {error && (
        <div className="toast" role="alert">
          {error}
          <button type="button" className="icon-button" onClick={() => setError(null)} aria-label="닫기">×</button>
        </div>
      )}

      <main className="map-area">
        <MapCanvas filled={filled} onFilledRegionClick={setOpenRegionCode} onEmptyRegionClick={(code) => pickPhoto(code)} />
        {loaded && !openRegion && (
          <div className="map-intro" aria-hidden="true">
            <span className="map-intro-kicker">MY TRAVEL MAP</span>
            <strong>{visitedCount === 0 ? '여행의 흔적을 남겨보세요' : `${visitedCount}곳의 여행을 기록했어요`}</strong>
            <span>{visitedCount === 0 ? '지역을 누르거나 사진을 추가해 지도를 채워보세요.' : `사진 ${photos.length}장으로 채운 나만의 한반도`}</span>
          </div>
        )}
        {openRegion && (
          <RegionPanel
            region={openRegion}
            photos={photosByRegion.get(openRegion.code) ?? []}
            coverId={covers[openRegion.code]}
            onClose={closePanel}
            onAddPhoto={() => pickPhoto(openRegion.code)}
            onSetCover={changeCover}
            onDelete={removePhoto}
          />
        )}
        <p className="attribution">
          행정구역 경계: 통계청 SGIS(공공누리 제1유형), 가공{' '}
          <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noreferrer">vuski/admdongkor</a> (CC BY 4.0)
        </p>
      </main>

      {pending && (
        <AddPhotoDialog
          file={pending.file}
          initialRegionCode={pending.regionCode}
          onCancel={cancelPending}
          onSave={savePending}
        />
      )}
    </div>
  )
}
