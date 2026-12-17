import { messagePage } from './message-page'

const RELOADED = 'reloadedAfterLoadError'

/**
 * A page opened just before a new version goes online can ask for script files that are gone.
 * Reload once to get the new version, and if that fails too, say so instead of showing "Loading…" forever.
 */
// shortcut: can't catch the main script itself failing: that needs an inline script, and the CSP forbids those.
export function reloadOnLoadError(reload = location.reload.bind(location)): void {
  window.addEventListener('vite:preloadError', () => {
    if (sessionStorage.getItem(RELOADED) === location.href) {
      document.querySelector('#app')?.replaceChildren(messagePage('The page didn’t load', 'Check your internet connection, then refresh the page.'))
      return
    }
    sessionStorage.setItem(RELOADED, location.href)
    reload()
  })
}

/** The page loaded, so a later failure may reload again. */
export function loadedFine(): void {
  sessionStorage.removeItem(RELOADED)
}
