// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const FILE = 'https://www.googleapis.com/drive/v3/files/made-up'

interface Config {
  login_hint?: string
  prompt?: string
  callback: (response: { access_token: string, error?: string }) => void
  error_callback: (error: { type: string }) => void
}

/** What Google's window does after a click, one for each time it opens. */
let windows: ((config: Config) => void)[]
let hints: (string | undefined)[]
let prompts: (string | undefined)[]
let allowed: boolean
let goodTokens: string[]
/** The status for any other token. */
let refusal: number
let sent: string[]

const signInAs = (token: string) => (config: Config) => {
  config.callback({ access_token: token })
}
const fail = (type: string) => (config: Config) => {
  config.error_callback({ type })
}

const request = vi.fn((url: string, init: { method: string, headers: { authorization: string } }) => {
  const token = init.headers.authorization.replace('Bearer ', '')
  if (url.includes('/about?')) return Promise.resolve(Response.json({ user: { displayName: `Name of ${token}`, emailAddress: `${token}@example.com` } }))
  sent.push(`${init.method} ${token}`)
  return Promise.resolve(goodTokens.includes(token) ? Response.json({ id: 'made-up' }) : new Response('no', { status: refusal }))
})

let google: typeof import('./google')

beforeEach(async () => {
  windows = []
  hints = []
  prompts = []
  allowed = true
  goodTokens = ['first', 'second']
  refusal = 401
  sent = []
  document.head.replaceChildren()
  document.body.replaceChildren()
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('google', { accounts: { oauth2: {
    initTokenClient: (config: Config) => ({
      requestAccessToken: () => {
        hints.push(config.login_hint)
        prompts.push(config.prompt)
        windows.shift()?.(config)
      },
    }),
    hasGrantedAllScopes: () => allowed,
  } } })
  sessionStorage.clear()
  localStorage.clear()
  vi.resetModules()
  google = await import('./google')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const bars = () => document.querySelectorAll('.sign-in')
const barText = () => document.querySelector('.sign-in p')?.textContent
const button = () => document.querySelector<HTMLButtonElement>('.sign-in button')

async function click(window: (config: Config) => void) {
  await vi.waitUntil(button)
  windows.push(window)
  document.querySelector('script')?.dispatchEvent(new Event('load'))
  button()?.click()
}

test('an expired sign-in asks again, then tries the failed request again', async () => {
  const before = google.googleRequest(FILE)
  await click(signInAs('first'))
  await before
  expect(bars()).toHaveLength(0)

  goodTokens = ['second']
  const after = google.googleRequest(FILE, 'PATCH', {})
  await vi.waitUntil(button)
  expect(button()?.textContent).toBe('Sign in again')
  await click(signInAs('second'))
  expect(await after).toEqual({ id: 'made-up' })
  expect(sent).toEqual(['GET first', 'PATCH first', 'PATCH second'])
  expect(hints).toEqual([undefined, 'first@example.com'])
  expect(await google.userName()).toBe('Name of second')
  expect(bars()).toHaveLength(0)
})

test('requests that fail together share one new sign-in', async () => {
  const before = google.googleRequest(FILE)
  await click(signInAs('first'))
  await before

  goodTokens = ['second']
  const together = Promise.all([google.googleRequest(FILE), google.googleRequest(FILE)])
  await vi.waitUntil(button)
  expect(bars()).toHaveLength(1)
  await click(signInAs('second'))
  expect(await together).toHaveLength(2)
  expect(hints).toHaveLength(2)
})

test('a request is tried again only once', async () => {
  goodTokens = []
  const answer = expect(google.googleRequest(FILE)).rejects.toMatchObject({ status: 401 })
  await click(signInAs('first'))
  await vi.waitUntil(() => button()?.textContent === 'Sign in again')
  await click(signInAs('second'))
  await answer
  expect(sent).toEqual(['GET first', 'GET second'])
})

test('other errors are not tried again', async () => {
  goodTokens = []
  refusal = 404
  const answer = expect(google.googleRequest(FILE)).rejects.toMatchObject({ status: 404 })
  await click(signInAs('first'))
  await answer
  expect(sent).toEqual(['GET first'])
})

test('the bar stays until signing in works', async () => {
  const name = google.userName()
  await click(fail('popup_closed'))
  await vi.waitUntil(() => barText()?.includes('not signed in yet'))
  await click(fail('popup_failed_to_open'))
  await vi.waitUntil(() => barText()?.includes('Allow pop-ups'))
  allowed = false
  await click(signInAs('first'))
  await vi.waitUntil(() => barText()?.includes('permission'))
  allowed = true
  await click(signInAs('first'))
  expect(await name).toBe('Name of first')
  expect(bars()).toHaveLength(0)
})

test('the script is loaded again after it failed', async () => {
  const name = google.userName()
  await vi.waitUntil(button)
  document.querySelector('script')?.dispatchEvent(new Event('error'))
  expect(document.querySelector('script')).toBeNull()
  await Promise.resolve()
  button()?.click()
  expect(document.querySelectorAll('script')).toHaveLength(1)
  windows.push(signInAs('first'))
  document.querySelector('script')?.dispatchEvent(new Event('load'))
  expect(await name).toBe('Name of first')
})

/** A reload: the page's memory is gone, the tab's storage isn't. */
async function reload() {
  document.head.replaceChildren() // the sign-in script loads again
  vi.resetModules()
  google = await import('./google')
}

test('a reload in the same tab keeps the sign-in until it runs out', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const before = google.googleRequest(FILE)
  await click(signInAs('first'))
  await before

  await reload()
  expect(await google.googleRequest(FILE)).toEqual({ id: 'made-up' })
  expect(bars()).toHaveLength(0)
  expect(await google.userName()).toBe('Name of first')

  vi.setSystemTime(Date.now() + 60 * 60 * 1000) // the hour is up
  await reload()
  const after = google.googleRequest(FILE)
  await vi.waitUntil(button)
  expect(barText()).toBe('Your sign-in has expired.')
  expect(document.querySelector('.sign-out')).toBeNull() // it would show the old account
  await click(signInAs('second'))
  await after
  expect(sent).toEqual(['GET first', 'GET first', 'GET second'])
  vi.useRealTimers()
})

test('a new tab signs in again, suggesting the same account', async () => {
  const before = google.googleRequest(FILE)
  await click(signInAs('first'))
  await before

  sessionStorage.clear() // the tab was closed
  await reload()
  const after = google.googleRequest(FILE)
  await vi.waitUntil(button)
  expect(barText()).toBe('Sign in to continue.')
  await click(signInAs('second'))
  await after
  expect(hints).toEqual([undefined, 'first@example.com'])
})

test('signing out forgets the account, so Google lists them all', async () => {
  const reloaded = vi.fn()
  vi.stubGlobal('location', { reload: reloaded })
  const before = google.googleRequest(FILE)
  await click(signInAs('first'))
  await before
  await google.googleRequest(FILE)
  const bar = document.querySelectorAll('.sign-out')
  expect(bar).toHaveLength(1)
  expect(bar[0]?.textContent).toBe('Signed in as first@example.com. Sign out')

  bar[0]?.querySelector('button')?.click()
  expect(reloaded).toHaveBeenCalledOnce()
  document.body.replaceChildren()
  await reload()
  const after = google.googleRequest(FILE)
  await vi.waitUntil(button)
  expect(barText()).toBe('Sign in to continue.')
  await click(signInAs('second'))
  await after
  expect(hints).toEqual([undefined, undefined])
  expect(prompts).toEqual(['select_account', 'select_account'])
  expect(document.querySelector('.sign-out')?.textContent).toBe('Signed in as second@example.com. Sign out')
})

test('a refused token is not kept, and a damaged one is ignored', async () => {
  const before = google.googleRequest(FILE)
  await click(signInAs('first'))
  await before
  goodTokens = ['second']
  const refused = google.googleRequest(FILE)
  await vi.waitUntil(button)
  expect(sessionStorage.length).toBe(0)
  await click(signInAs('second'))
  await refused

  sessionStorage.setItem('google sign-in', '{"token":1}')
  await reload()
  const after = google.googleRequest(FILE)
  await vi.waitUntil(button)
  await click(signInAs('second'))
  expect(await after).toEqual({ id: 'made-up' })
})
