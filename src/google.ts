// Google sign-in, and requests to Google as the signed-in person. Never import this from the public page.
import * as v from 'valibot'
import './google.css'

/** Only files the app made or the person chose. */
const SCOPE = 'https://www.googleapis.com/auth/drive.file'

const SIGN_IN_SCRIPT = 'https://accounts.google.com/gsi/client'

const OFFLINE = 'Can’t reach Google. Check your internet connection and try again.'

interface TokenResponse { access_token: string, expires_in?: number | string, error?: string }

/** The part of Google's sign-in script that we use. */
declare const google: {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string
        scope: string
        login_hint?: string
        prompt?: string
        callback: (response: TokenResponse) => void
        error_callback: (error: { type: string }) => void
      }) => { requestAccessToken: () => void }
      hasGrantedAllScopes: (response: TokenResponse, scope: string) => boolean
    }
  }
  picker: {
    DocsView: new () => { setFileIds: (ids: string) => unknown }
    Feature: { MULTISELECT_ENABLED: string }
    PickerBuilder: new () => PickerBuilder
  }
}

/** The part of Google's file chooser that we use. */
interface PickerBuilder {
  addView: (view: unknown) => PickerBuilder
  enableFeature: (feature: string) => PickerBuilder
  setOAuthToken: (token: string) => PickerBuilder
  setDeveloperKey: (key: string) => PickerBuilder
  setAppId: (projectNumber: string) => PickerBuilder
  setCallback: (callback: (data: { action: string, docs?: { id: string }[] }) => void) => PickerBuilder
  build: () => { setVisible: (visible: boolean) => void }
}

declare const gapi: { load: (library: string, callbacks: { callback: () => void, onerror: () => void }) => void }

const About = v.object({ user: v.object({ displayName: v.string(), emailAddress: v.string() }) })

const Session = v.object({ token: v.string(), name: v.string(), email: v.string(), expires: v.number() })
type Session = v.InferOutput<typeof Session>

// In this tab only, until the token runs out: a reload needn't sign in again, and closing the tab forgets it.
const SESSION_KEY = 'google sign-in'
// Only to suggest the same account next time, so Google can skip its account list.
const EMAIL_KEY = 'google email'

let session = stored(() => v.parse(Session, JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? '')))
let lastEmail = session?.email
let signingIn: Promise<Session> | undefined
const scripts = new Map<string, Promise<void>>()

/** The token goes to these two hosts and nowhere else. */
type GoogleUrl = `https://${'www' | 'sheets'}.googleapis.com/${string}`

export class GoogleError extends Error {
  readonly status: number
  constructor(status: number, answer: string) {
    super(`Google answered ${status.toString()}: ${answer}`)
    this.status = status
  }
}

/** The answer's JSON, not checked. Waits while the person signs in, and tries again if the sign-in had expired. */
export async function googleRequest(url: GoogleUrl, method = 'GET', body?: unknown): Promise<unknown> {
  const current = await signedIn()
  try {
    return await send(current.token, url, method, body)
  }
  catch (error) {
    if (!(error instanceof GoogleError && error.status === 401)) throw error
    // Another request may have led to a new sign-in already.
    if (session === current) forget()
    return send((await signedIn()).token, url, method, body)
  }
}

/** The signed-in person's name, for `changedBy`. */
export async function userName(): Promise<string> {
  return (await signedIn()).name
}

export async function userEmail(): Promise<string> {
  return (await signedIn()).email
}

/** Opens Google's file chooser with only these files in it. Gives the ids chosen, or none if it was closed. */
export async function chooseFiles(ids: string[]): Promise<string[]> {
  const { token } = await signedIn()
  await loadScript('https://apis.google.com/js/api.js')
  await new Promise<void>((resolve, reject) => {
    gapi.load('picker', { callback: resolve, onerror: () => {
      reject(new Error('Google’s file chooser didn’t load'))
    } })
  })
  return new Promise((resolve) => {
    new google.picker.PickerBuilder()
      .addView(new google.picker.DocsView().setFileIds(ids.join(',')))
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(token)
      .setDeveloperKey(import.meta.env.VITE_GOOGLE_API_KEY ?? '')
      .setAppId(import.meta.env.VITE_GOOGLE_PROJECT_NUMBER ?? '')
      .setCallback(({ action, docs }) => {
        if (action === 'picked') resolve(docs?.map(({ id }) => id) ?? [])
        if (action === 'cancel') resolve([])
      })
      .build()
      .setVisible(true)
  })
}

async function send(token: string, url: GoogleUrl, method: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method,
    headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? null : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const answer = await response.text()
  if (!response.ok) throw new GoogleError(response.status, answer)
  return answer === '' ? undefined : JSON.parse(answer)
}

async function signedIn(): Promise<Session> {
  if (session && session.expires > Date.now()) {
    showSignOut(session.email)
    return session
  }
  forget()
  signingIn ??= askToSignIn().finally(() => {
    signingIn = undefined
  })
  return signingIn
}

/** Shows a bar with a button, because a browser opens Google's window only after a click. Stays until it works. */
function askToSignIn(): Promise<Session> {
  const bar = document.createElement('div')
  bar.className = 'sign-in'
  const message = document.createElement('p')
  message.setAttribute('role', 'alert')
  const button = document.createElement('button')
  button.textContent = lastEmail ? 'Sign in again' : 'Sign in with Google'
  bar.append(message, button)
  document.body.append(bar)
  message.textContent = lastEmail ? 'Your sign-in has expired.' : 'Sign in to continue.'

  // Before the click: some browsers block the window if it opens too long after one.
  loadScript(SIGN_IN_SCRIPT).catch(() => undefined)

  return new Promise((resolve) => {
    async function finish(response: TokenResponse) {
      if (response.error || !google.accounts.oauth2.hasGrantedAllScopes(response, SCOPE)) {
        message.textContent = 'The app needs your permission to open the ward’s files. Please try again and allow it.'
        return
      }
      try {
        const about = await send(response.access_token, 'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', 'GET', undefined)
        const { user } = v.parse(About, about)
        // A minute early, so a request never goes out with a token about to run out.
        const expires = Date.now() + (Number(response.expires_in) || 3600) * 1000 - 60_000
        session = { token: response.access_token, name: user.displayName, email: user.emailAddress, expires }
      }
      catch {
        message.textContent = OFFLINE
        return
      }
      lastEmail = session.email
      const kept = session
      stored(() => {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(kept))
        localStorage.setItem(EMAIL_KEY, kept.email)
      })
      bar.remove()
      showSignOut(session.email)
      resolve(session)
    }

    const hint = lastEmail ?? stored(() => localStorage.getItem(EMAIL_KEY) ?? undefined)

    async function start() {
      try {
        await loadScript(SIGN_IN_SCRIPT)
      }
      catch {
        message.textContent = OFFLINE
        return
      }
      google.accounts.oauth2.initTokenClient({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
        scope: SCOPE,
        // Without a hint, as after signing out, Google lists the accounts instead of picking one.
        ...hint ? { login_hint: hint } : { prompt: 'select_account' },
        callback: (response) => {
          void finish(response)
        },
        error_callback: ({ type }) => {
          message.textContent = type === 'popup_failed_to_open'
            ? 'Your browser blocked Google’s window. Allow pop-ups for this site and try again.'
            : 'You’re not signed in yet. Please try again.'
        },
      }).requestAccessToken()
    }

    button.addEventListener('click', () => {
      void start()
    })
  })
}

/** At the foot of the page, so another account can be used in this tab. */
function showSignOut(email: string): void {
  if (document.querySelector('.sign-out')) return
  const bar = document.createElement('p')
  bar.className = 'sign-out'
  const button = document.createElement('button')
  button.textContent = 'Sign out'
  button.addEventListener('click', () => {
    forget()
    stored(() => {
      localStorage.removeItem(EMAIL_KEY)
    })
    location.reload()
  })
  bar.append(`Signed in as ${email}. `, button)
  document.body.append(bar)
}

function loadScript(src: string): Promise<void> {
  let script = scripts.get(src)
  if (script) return script
  script = new Promise<void>((resolve, reject) => {
    const element = document.createElement('script')
    element.src = src
    element.onload = () => {
      resolve()
    }
    element.onerror = () => {
      element.remove()
      scripts.delete(src) // the next click tries again
      reject(new Error(`${src} didn’t load`))
    }
    document.head.append(element)
  })
  scripts.set(src, script)
  return script
}

function forget(): void {
  session = undefined
  document.querySelector('.sign-out')?.remove()
  stored(() => {
    sessionStorage.removeItem(SESSION_KEY)
  })
}

/** Storage may be blocked or full, and a kept sign-in may be damaged: the app then works as if nothing was kept. */
function stored<T>(use: () => T): T | undefined {
  try {
    return use()
  }
  catch {
    return undefined
  }
}
