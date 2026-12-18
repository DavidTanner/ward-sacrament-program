// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { privacyPage } from './privacy-page'
import { STATEMENT } from './statement-to-wards'

// Anyone can read the privacy policy, so the sign-in code must not load here.
vi.mock('./google', () => {
  throw new Error('The privacy policy loaded the Google sign-in code')
})

test('the privacy policy says what the design requires, with its date, contact, table and footer', () => {
  const page = privacyPage()
  expect(document.title).toBe('Privacy policy - Sacrament Meeting Program')
  expect(page.querySelector('h1')?.textContent).toBe('Privacy policy')
  const text = page.textContent
  expect(text).toContain('Last changed: December 18, 2026')
  expect(text).toContain('It is not an official website of The Church of Jesus Christ of Latter-day Saints.')
  expect(text).toContain('Your browser keeps a copy of the last program on your device')
  expect(text).toContain(STATEMENT)
  expect(text).toContain('the conducting page keeps a copy on the device')
  expect(text).toContain('a member of the bishopric can write to sacrament.fyi@gmail.com.')
  expect(text).toContain('Answers are kept in Google Forms and deleted within 90 days.')
  expect(text).not.toContain('[')
  expect([...page.querySelectorAll('th[scope="col"]')].map(cell => cell.textContent)).toEqual(['File', 'Who can open it'])
  expect(page.querySelectorAll('tbody tr')).toHaveLength(3)
  expect(page.querySelector('a[href="https://developers.google.com/terms/api-services-user-data-policy"]')?.getAttribute('rel')).toBe('noreferrer')
  expect(page.querySelectorAll('a[href="mailto:sacrament.fyi@gmail.com"]')).toHaveLength(2)
  expect(page.querySelector('footer a[href="/privacy"]')?.textContent).toBe('Privacy policy')
})
