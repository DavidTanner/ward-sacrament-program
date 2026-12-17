// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { loadedFine, reloadOnLoadError } from './load-error'

test('a script that fails to load reloads the page once, then says so', () => {
  document.body.innerHTML = '<main id="app"><p>Loading…</p></main>'
  const reload = vi.fn()
  reloadOnLoadError(reload)
  const fail = () => window.dispatchEvent(new Event('vite:preloadError'))
  fail()
  expect(reload).toHaveBeenCalledOnce()
  fail()
  expect(reload).toHaveBeenCalledOnce()
  expect(document.querySelector('h1')?.textContent).toBe('The page didn’t load')
  loadedFine()
  fail()
  expect(reload).toHaveBeenCalledTimes(2)
})
