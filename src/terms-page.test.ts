// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { matchRoute } from './routes'
import { termsPage } from './terms-page'

// Anyone can read the terms, so the sign-in code must not load here.
vi.mock('./google', () => {
  throw new Error('The terms loaded the Google sign-in code')
})

test('the terms show the approved wording, date, contact and footer, at /terms', () => {
  expect(matchRoute('/terms', '')).toEqual({ page: 'terms' })
  const page = termsPage()
  expect(document.title).toBe('Terms of use - Sacrament Meeting Program')
  expect(page.querySelector('h1')?.textContent).toBe('Terms of use')
  const text = page.textContent
  expect(text).toContain('Last changed: December 18, 2026')
  expect(text).toContain('By using it, you agree to these terms.')
  expect(text).toContain('To the extent the law allows, the volunteer who runs the site isn’t responsible for any loss')
  expect(text).toContain('We may stop the site. If we do, we’ll give wards notice when we can, so they can keep their files.')
  expect(text).not.toContain('[')
  expect([...page.querySelectorAll('h2')].map(({ textContent }) => textContent)).toEqual(['Free, and as it is', 'What your ward publishes', 'Signing in and inviting people', 'Ward pages', 'Changes'])
  expect(page.querySelector('a[href="mailto:sacrament.fyi@gmail.com"]')).not.toBeNull()
  expect(page.querySelector('footer a[href="/terms"]')?.textContent).toBe('Terms of use')
})
