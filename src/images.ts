// Makes an uploaded picture small enough to store and publish. The rules are in "Images" in docs/templates.md.

/** About 100 KB as a data address. The Images tab splits it across cells. */
const MAX_LENGTH = 140_000

/** Widths and qualities to try, best first. */
const TRIES = [[1200, 0.8], [1200, 0.6], [1000, 0.6], [800, 0.6], [600, 0.5]] as const

/**
 * The picture as WebP, or as JPEG where the browser can't make WebP, at most 1200 px wide and about 100 KB.
 * Drawing it again also drops its metadata. Nothing if it can't be made small enough. Throws if the browser can't read the file.
 */
export async function encodeImage(file: Blob): Promise<string | undefined> {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas')
  const data = fitImage(bitmap.width, (width, quality) => {
    canvas.width = width
    canvas.height = Math.max(1, Math.round(bitmap.height * width / bitmap.width))
    // Set after the size, which resets them. A transparent picture would turn black as JPEG.
    context.imageSmoothingQuality = 'high'
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const webp = canvas.toDataURL('image/webp', quality)
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality)
  })
  bitmap.close() // a phone photo takes about 50 MB until it's closed
  return data
}

/** The first try that is small enough. A picture is never made wider than it is. */
export function fitImage(width: number, encode: (width: number, quality: number) => string): string | undefined {
  for (const [most, quality] of TRIES) {
    const data = encode(Math.min(width, most), quality)
    if (data.length <= MAX_LENGTH) return data
  }
  return undefined
}
