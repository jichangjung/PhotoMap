// Temporary URLs for showing Blobs in <img> and <image>. One URL is created per
// Blob and reused. Call releaseObjectUrl when the Blob is no longer shown
// (photo deleted, add dialog closed); otherwise the browser keeps it in memory.

const urls = new WeakMap<Blob, string>()

export function objectUrl(blob: Blob): string {
  let url = urls.get(blob)
  if (!url) {
    url = URL.createObjectURL(blob)
    urls.set(blob, url)
  }
  return url
}

export function releaseObjectUrl(blob: Blob): void {
  const url = urls.get(blob)
  if (url) {
    URL.revokeObjectURL(url)
    urls.delete(blob)
  }
}
