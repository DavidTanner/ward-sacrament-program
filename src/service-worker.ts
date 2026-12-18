// The conducting page's service worker, so the page opens without internet. build-service-worker.ts writes it to
// dist/sw.js with the files of one release. See "Without internet" in docs/conducting.md.

/** What the worker uses of its global scope. */
export interface WorkerScope {
  registration: { scope: string }
  skipWaiting: () => Promise<void>
  addEventListener: (type: 'install' | 'activate' | 'fetch', listener: (event: WorkerEvent) => void) => void
}

interface WorkerEvent {
  /** Only in fetch events. */
  request: Request
  waitUntil: (done: Promise<unknown>) => void
  respondWith: (answer: Promise<Response>) => void
}

/**
 * Runs in the worker, so it uses nothing from outside itself. `files` are every file of the release but its page, and
 * `release` names them. The page and its files are kept together, so a kept page never asks for a file that is gone.
 */
export function serviceWorker(worker: WorkerScope, files: string[], release: string): void {
  // One per ward's page, so a new release for one never takes files from another ward's open page.
  const name = `${worker.registration.scope} ${release}`
  const origin = new URL(worker.registration.scope).origin

  worker.addEventListener('install', (event) => {
    event.waitUntil(caches.open(name).then(async (cache) => {
      const page = await fetch('/', { cache: 'reload' })
      const html = await page.clone().text()
      // Another release went online after this worker was read. The browser tries again on the next visit.
      if (!page.ok || html.match(/\/assets\/[^"']+/g)?.some(file => !files.includes(file))) throw new Error('Another release is online')
      await Promise.all(files.map(async (file) => {
        const answer = await fetch(file, { cache: 'reload' })
        // A file that is gone comes back as the page.
        if (!answer.ok || answer.headers.get('content-type')?.startsWith('text/html')) throw new Error(`${file} is gone`)
        await cache.put(file, answer)
      }))
      await cache.put('/', page)
      // At once: a phone keeps one tab for weeks, and the old release would stay. A page of the old release that asks
      // for a file that is gone reloads once, as after any release, and gets this one.
      await worker.skipWaiting()
    }))
  })

  worker.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys().then(names => Promise.all(names
      .filter(old => old.startsWith(`${worker.registration.scope} `) && old !== name)
      .map(old => caches.delete(old)))))
  })

  worker.addEventListener('fetch', (event) => {
    const { request } = event
    // Google, and anything but reading, goes straight to the internet.
    if (request.method !== 'GET' || new URL(request.url).origin !== origin) return
    event.respondWith(request.mode === 'navigate'
      ? openPage(request)
      : caches.match(request, { cacheName: name, ignoreVary: true }).then(kept => kept ?? fetch(request)))
  })

  /** The newest page while online, so its files come from the internet too. This release's page after 3 seconds without an answer. */
  async function openPage(request: Request): Promise<Response> {
    const late = new Promise<undefined>((resolve) => {
      setTimeout(resolve, 3000)
    })
    const answer = await Promise.race([fetch(request).catch(() => undefined), late])
    if (answer?.ok) return answer
    return await caches.match('/', { cacheName: name, ignoreVary: true }) ?? answer ?? fetch(request)
  }
}
