// Google sign-in, and requests to Google as the signed-in person. Never import this from the public page.
import * as v from 'valibot'
import './google.css'

/** Only files the app made or the person chose. */
const SCOPE = 'https://www.googleapis.com/auth/drive.file'

const OFFLINE = 'Can’t reach Google. Check your internet connection and try again.'

interface TokenResponse { access_token: string, error?: string }

/** The part of Google's sign-in script that we use. */
declare const google: {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string
        scope: string
        login_hint?: string
        callback: (response: TokenResponse) => void
        error_callback: (error: { type: string }) => void
      }) => { requestAccessToken: () => void }
      hasGrantedAllScopes: (response: TokenResponse, scope: string) => boolean
    }
  }
}

const About = v.object({ user: v.object({ displayName: v.string(), emailAddress: v.string() }) })

interface Session { token: string, name: string, email: string }

// Only in memory, so nothing on the device can be used to sign in.
let session: Session | undefined
let lastEmail: string | undefined
let signingIn: Promise<Session> | undefined
let script: Promise<void> | undefined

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
    if (session === current) session = undefined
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
  if (session) return session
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
  loadScript().catch(() => undefined)

  return new Promise((resolve) => {
    async function finish(response: TokenResponse) {
      if (response.error || !google.accounts.oauth2.hasGrantedAllScopes(response, SCOPE)) {
        message.textContent = 'The app needs your permission to open the ward’s files. Please try again and allow it.'
        return
      }
      try {
        const about = await send(response.access_token, 'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', 'GET', undefined)
        const { user } = v.parse(About, about)
        session = { token: response.access_token, name: user.displayName, email: user.emailAddress }
      }
      catch {
        message.textContent = OFFLINE
        return
      }
      lastEmail = session.email
      bar.remove()
      resolve(session)
    }

    async function start() {
      try {
        await loadScript()
      }
      catch {
        message.textContent = OFFLINE
        return
      }
      google.accounts.oauth2.initTokenClient({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
        scope: SCOPE,
        ...lastEmail && { login_hint: lastEmail },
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

function loadScript(): Promise<void> {
  script ??= new Promise<void>((resolve, reject) => {
    const element = document.createElement('script')
    element.src = 'https://accounts.google.com/gsi/client'
    element.onload = () => {
      resolve()
    }
    element.onerror = () => {
      element.remove()
      script = undefined // the next click tries again
      reject(new Error('Google’s sign-in script didn’t load'))
    }
    document.head.append(element)
  })
  return script
}
