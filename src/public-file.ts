// Finds and downloads a ward's Public file. public-codec.ts reads what's in it.
import * as v from 'valibot'
import { UnitPageLanguage } from './routes'

/** `public/wards/<slug>.json`. A Google file id goes into an address, so nothing else is allowed in it. */
export const WardFile = v.object({ publicFileId: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/)), unitPageLanguage: UnitPageLanguage })
export type WardFile = v.InferOutput<typeof WardFile>

/** The ward's file, or `undefined` if there is no such ward. Throws if that can't be found out. */
export async function fetchWardFile(slug: string, signal: AbortSignal): Promise<WardFile | undefined> {
  const response = await fetch(`/wards/${slug}.json`, { signal })
  // The hosting answers a missing file with index.html and status 200.
  if (response.status === 404 || (response.ok && isWebPage(response))) return undefined
  if (!response.ok) throw new Error(`The ward file answered ${response.status.toString()}`)
  return v.parse(WardFile, await response.json())
}

/** The text for `readPublicCsv`. Throws if Google can't be reached or answers with anything else, such as an error page. */
export async function fetchPublicCsv(fileId: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(`https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv`, { signal })
  if (!response.ok || isWebPage(response)) throw new Error(`Google answered ${response.status.toString()} without the sheet`)
  return response.text()
}

function isWebPage(response: Response): boolean {
  return response.headers.get('content-type')?.startsWith('text/html') ?? false
}
