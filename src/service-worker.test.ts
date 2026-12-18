import { afterEach, expect, test, vi } from 'vitest'
import { serviceWorker } from './service-worker'

const SCOPE = 'https://sacrament.fyi/us/ut/maple-hollow-1st-ward/bishopric'
const PAGE = '<script type="module" src="/assets/index-a.js"></script>'

interface Event { request: Request, waitUntil: (done: Promise<unknown>) => void, respondWith: (answer: Promise<Response>) => void }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** A worker with this release's files, and a fake Cache API. */
function start(files: string[]) {
  const listeners = new Map<string, (event: Event) => void>()
  serviceWorker({ registration: { scope: SCOPE }, skipWaiting: () => Promise.resolve(), addEventListener: (type, listener) => listeners.set(type, listener) }, files, 'r1')
  const kept = new Map<string, Response>()
  vi.stubGlobal('caches', {
    open: () => Promise.resolve({ put: (url: string, answer: Response) => Promise.resolve(kept.set(url, answer)) }),
    match: (url: string) => Promise.resolve(kept.get(url)),
  })
  /** Runs an event and gives what it waited for or answered. */
  return (type: string, request?: Partial<Request>) => new Promise<unknown>((resolve) => {
    listeners.get(type)?.({ request: request as Request, waitUntil: resolve, respondWith: resolve })
  })
}

/** The internet: the page, and each file in `files`. */
function online(page: string, files: string[]) {
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(url === '/' || !files.includes(url)
    ? new Response(page, { headers: { 'content-type': 'text/html' } })
    : new Response('', { headers: { 'content-type': 'text/javascript' } })))
}

test('keeps nothing when the page online is another release\'s, or one of its files is gone', async () => {
  const send = start(['/assets/index-a.js', '/assets/conduct-page-a.js'])
  online(PAGE.replace('index-a', 'index-b'), ['/assets/index-a.js', '/assets/conduct-page-a.js'])
  await expect(send('install')).rejects.toThrow('Another release is online')
  online(PAGE, ['/assets/index-a.js']) // a file that is gone comes back as the page
  await expect(send('install')).rejects.toThrow('/assets/conduct-page-a.js is gone')
})

test('a page that gets no answer opens from the kept release after 3 seconds', async () => {
  const send = start(['/assets/index-a.js'])
  online(PAGE, ['/assets/index-a.js'])
  await send('install')
  vi.stubGlobal('fetch', () => new Promise(() => undefined))
  vi.useFakeTimers()
  const answer = send('fetch', { method: 'GET', mode: 'navigate', url: `${SCOPE}?date=2027-01-17` }) as Promise<Response>
  await vi.advanceTimersByTimeAsync(3000)
  const page = await answer
  expect(await page.text()).toBe(PAGE)
})
