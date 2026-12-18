// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { homePage } from './home-page'

// Google's brand verification needs a homepage that isn't a sign-in page, so the sign-in code must not load here.
vi.mock('./google', () => {
  throw new Error('The homepage loaded the Google sign-in code')
})

test('the homepage says what the site is, how to request a ward, and links to the form, the demo and the privacy policy', () => {
  const page = homePage()
  expect(document.title).toBe('Sacrament Meeting Program')
  expect(page.querySelector('h1')?.textContent).toBe('Sacrament Meeting Program')
  const text = page.textContent
  expect(text).toContain('A free weekly program for your ward, on every phone.')
  expect(text).toContain('There is no app to install and nothing to sign in to.')
  expect(text).toContain('We contact your bishop to confirm.')
  expect(text).toContain('If you can help with another language, write to us.')
  const links = [...page.querySelectorAll('a')].map(link => [link.textContent, link.getAttribute('href'), link.rel])
  expect(links).toContainEqual(['Request your ward', 'https://forms.gle/12QpAo4uVx835XvB9', 'noreferrer'])
  expect(links).toContainEqual(['request form', 'https://forms.gle/12QpAo4uVx835XvB9', 'noreferrer'])
  expect(links).toContainEqual(['Try the demo', '/demo', ''])
  expect(links).toContainEqual(['privacy policy', '/privacy', ''])
  expect(links).toContainEqual(['write to us', 'mailto:sacrament.fyi@gmail.com', ''])
  expect(page.querySelector('a[target]')).toBeNull()
  expect(page.querySelector('button')).toBeNull()
  const footer = page.querySelector('footer')
  expect(footer?.textContent).toContain('This is not an official website of The Church of Jesus Christ of Latter-day Saints. It is run by a volunteer.')
  expect(footer?.querySelector('a[href="/privacy"]')?.textContent).toBe('Privacy policy')
  expect(footer?.querySelector('a[href="https://github.com/DavidTanner/ward-sacrament-program"]')?.textContent).toBe('Source code')
})
