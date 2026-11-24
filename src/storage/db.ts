// Photos are kept only in this browser's IndexedDB. Nothing is sent anywhere.

export interface PhotoRecord {
  id: string
  regionCode: string
  fileName: string
  createdAt: number
  /** The file exactly as the user picked it. */
  original: Blob
  /** A smaller JPEG used on the map and in lists. */
  display: Blob
  width: number
  height: number
}

interface RegionRecord {
  code: string
  coverPhotoId: string
}

const DB_NAME = 'photomap'
const DB_VERSION = 2
const PHOTOS = 'photos'
const REGIONS = 'regions'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        const db = request.result
        const photos = db.createObjectStore(PHOTOS, { keyPath: 'id' })
        photos.createIndex('byRegion', 'regionCode')
        db.createObjectStore(REGIONS, { keyPath: 'code' })
      }
      // Version 2 needs no schema change. Region codes are migrated in loadAll.
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return dbPromise
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'))
  })
}

/**
 * Loads every photo and each region's cover. Photos saved under a region that
 * has since been merged (e.g. 종로구 → 서울특별시) are moved to the merged region
 * first, using `aliases` (old code → new code).
 */
export async function loadAll(
  aliases: Record<string, string>,
): Promise<{ photos: PhotoRecord[]; covers: Record<string, string> }> {
  const db = await openDb()
  const tx = db.transaction([PHOTOS, REGIONS], 'readwrite')
  const photoStore = tx.objectStore(PHOTOS)
  const regionStore = tx.objectStore(REGIONS)
  const [photos, regions] = await Promise.all([
    result(photoStore.getAll() as IDBRequest<PhotoRecord[]>),
    result(regionStore.getAll() as IDBRequest<RegionRecord[]>),
  ])

  const migratedPhotos = photos.map((photo) => {
    const code = aliases[photo.regionCode]
    if (!code) return photo
    const moved = { ...photo, regionCode: code }
    photoStore.put(moved)
    return moved
  })

  const covers: Record<string, string> = {}
  for (const r of regions) {
    if (!aliases[r.code]) covers[r.code] = r.coverPhotoId
  }
  for (const r of regions) {
    const code = aliases[r.code]
    if (!code) continue
    regionStore.delete(r.code)
    // The first merged region's cover wins, unless the new region already has one.
    if (!covers[code]) {
      covers[code] = r.coverPhotoId
      regionStore.put({ code, coverPhotoId: r.coverPhotoId } satisfies RegionRecord)
    }
  }

  await done(tx)
  return { photos: migratedPhotos, covers }
}

/** Saves the photo. Returns the region's cover photo id afterwards. */
export async function addPhoto(photo: PhotoRecord): Promise<string> {
  const db = await openDb()
  const tx = db.transaction([PHOTOS, REGIONS], 'readwrite')
  const regions = tx.objectStore(REGIONS)
  tx.objectStore(PHOTOS).add(photo)
  const existing = await result(regions.get(photo.regionCode) as IDBRequest<RegionRecord | undefined>)
  let coverId = existing?.coverPhotoId
  if (!coverId) {
    coverId = photo.id
    regions.put({ code: photo.regionCode, coverPhotoId: coverId } satisfies RegionRecord)
  }
  await done(tx)
  return coverId
}

export async function setCover(regionCode: string, photoId: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(REGIONS, 'readwrite')
  tx.objectStore(REGIONS).put({ code: regionCode, coverPhotoId: photoId } satisfies RegionRecord)
  await done(tx)
}

/**
 * Deletes the photo. If it was the region's cover, the newest remaining photo
 * becomes the cover. Returns the new cover id, or null when the region is empty.
 */
export async function deletePhoto(photo: PhotoRecord): Promise<string | null> {
  const db = await openDb()
  const tx = db.transaction([PHOTOS, REGIONS], 'readwrite')
  const photos = tx.objectStore(PHOTOS)
  const regions = tx.objectStore(REGIONS)
  photos.delete(photo.id)

  const remaining = (
    await result(photos.index('byRegion').getAll(photo.regionCode) as IDBRequest<PhotoRecord[]>)
  ).filter((p) => p.id !== photo.id)
  const current = await result(regions.get(photo.regionCode) as IDBRequest<RegionRecord | undefined>)

  let coverId: string | null = current?.coverPhotoId ?? null
  if (remaining.length === 0) {
    regions.delete(photo.regionCode)
    coverId = null
  } else if (coverId === photo.id || !coverId) {
    coverId = remaining.reduce((a, b) => (b.createdAt > a.createdAt ? b : a)).id
    regions.put({ code: photo.regionCode, coverPhotoId: coverId } satisfies RegionRecord)
  }
  await done(tx)
  return coverId
}

/** Asks the browser not to clear our data when disk space runs low. */
export function requestPersistentStorage(): void {
  navigator.storage?.persist?.().catch(() => {})
}
