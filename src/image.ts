const DISPLAY_MAX_SIZE = 1600

export class UnsupportedImageError extends Error {}

/**
 * Makes a smaller JPEG copy for the map. The browser applies the photo's EXIF
 * orientation while decoding, so portrait photos stay upright.
 */
export async function makeDisplayImage(file: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new UnsupportedImageError('이 형식의 사진은 열 수 없습니다. JPG나 PNG 사진을 올려 주세요. (아이폰의 HEIC 사진은 아직 지원하지 않습니다.)')
  }

  const scale = Math.min(1, DISPLAY_MAX_SIZE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('사진을 처리하지 못했습니다.')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('사진을 처리하지 못했습니다.'))), 'image/jpeg', 0.85),
  )
  return { blob, width, height }
}
