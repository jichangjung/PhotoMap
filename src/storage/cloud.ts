import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../supabase'
import type { PhotoRecord } from './db'

const BUCKET = 'photomap'

interface PhotoRow {
  id: string
  region_code: string
  file_name: string
  created_at: number
  original_path: string
  display_path: string
  width: number
  height: number
}

interface CoverRow {
  region_code: string
  photo_id: string
}

function client() {
  if (!supabase) throw new Error('클라우드 저장소가 설정되지 않았습니다.')
  return supabase
}

async function signedBlob(path: string): Promise<Blob> {
  const { data, error } = await client().storage.from(BUCKET).createSignedUrl(path, 3600)
  if (error || !data?.signedUrl) throw error ?? new Error('사진 주소를 만들지 못했습니다.')
  const response = await fetch(data.signedUrl)
  if (!response.ok) throw new Error('사진을 내려받지 못했습니다.')
  return response.blob()
}

export async function signInWithKakao(): Promise<void> {
  const { error } = await client().auth.signInWithOAuth({
    provider: 'custom:kakao',
    options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
  })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  const { error } = await client().auth.signOut()
  if (error) throw error
}

export async function currentSession(): Promise<Session | null> {
  const { data, error } = await client().auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthChange(callback: (session: Session | null) => void): () => void {
  const { data } = client().auth.onAuthStateChange((_event, session) => callback(session))
  return () => data.subscription.unsubscribe()
}

export async function loadCloudPhotos(): Promise<{ photos: PhotoRecord[]; covers: Record<string, string> }> {
  const { data: rows, error } = await client().from('photos').select('*').order('created_at', { ascending: true })
  if (error) throw error
  const { data: coverRows, error: coverError } = await client().from('region_covers').select('region_code, photo_id')
  if (coverError) throw coverError

  const photos = await Promise.all((rows as PhotoRow[]).map(async (row) => {
    const [original, display] = await Promise.all([signedBlob(row.original_path), signedBlob(row.display_path)])
    return {
      id: row.id,
      regionCode: row.region_code,
      fileName: row.file_name,
      createdAt: row.created_at,
      original,
      display,
      width: row.width,
      height: row.height,
    } satisfies PhotoRecord
  }))
  const covers = Object.fromEntries((coverRows as CoverRow[]).map((row) => [row.region_code, row.photo_id]))
  return { photos, covers }
}

export async function addCloudPhoto(photo: PhotoRecord): Promise<string> {
  const db = client()
  const { data: userData, error: userError } = await db.auth.getUser()
  if (userError || !userData.user) throw userError ?? new Error('로그인 정보가 없습니다.')
  const root = `${userData.user.id}/${photo.regionCode}/${photo.id}`
  const originalPath = `${root}/original`
  const displayPath = `${root}/display.jpg`
  const originalUpload = await db.storage.from(BUCKET).upload(originalPath, photo.original, { upsert: false, contentType: photo.original.type || 'image/*' })
  if (originalUpload.error) throw originalUpload.error
  const displayUpload = await db.storage.from(BUCKET).upload(displayPath, photo.display, { upsert: false, contentType: 'image/jpeg' })
  if (displayUpload.error) throw displayUpload.error

  const { error } = await db.from('photos').insert({
    id: photo.id,
    region_code: photo.regionCode,
    file_name: photo.fileName,
    created_at: photo.createdAt,
    original_path: originalPath,
    display_path: displayPath,
    width: photo.width,
    height: photo.height,
  })
  if (error) throw error

  const { data: existing, error: existingError } = await db.from('region_covers').select('photo_id').eq('region_code', photo.regionCode).maybeSingle()
  if (existingError) throw existingError
  if (existing?.photo_id) return existing.photo_id
  const { error: coverError } = await db.from('region_covers').insert({ region_code: photo.regionCode, photo_id: photo.id })
  if (coverError) throw coverError
  return photo.id
}

export async function setCloudCover(regionCode: string, photoId: string): Promise<void> {
  const { error } = await client().from('region_covers').upsert({ region_code: regionCode, photo_id: photoId })
  if (error) throw error
}

export async function deleteCloudPhoto(photo: PhotoRecord): Promise<string | null> {
  const db = client()
  const { data: row, error: rowError } = await db.from('photos').select('original_path, display_path').eq('id', photo.id).single()
  if (rowError) throw rowError
  const { error: removeError } = await db.storage.from(BUCKET).remove([row.original_path, row.display_path])
  if (removeError) throw removeError
  const { error } = await db.from('photos').delete().eq('id', photo.id)
  if (error) throw error

  const { data: cover } = await db.from('region_covers').select('photo_id').eq('region_code', photo.regionCode).maybeSingle()
  if (cover?.photo_id !== photo.id) return cover?.photo_id ?? null
  const { data: remaining, error: remainingError } = await db.from('photos').select('id, created_at').eq('region_code', photo.regionCode).order('created_at', { ascending: false }).limit(1)
  if (remainingError) throw remainingError
  if (!remaining?.[0]) {
    await db.from('region_covers').delete().eq('region_code', photo.regionCode)
    return null
  }
  await db.from('region_covers').upsert({ region_code: photo.regionCode, photo_id: remaining[0].id })
  return remaining[0].id
}

export type AuthUser = User
