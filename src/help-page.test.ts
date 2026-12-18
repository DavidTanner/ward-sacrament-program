// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { helpPage } from './help-page'
import { STATEMENT } from './statement-to-wards'

test('the help page says what the design requires, and each contents link has its heading', () => {
  const page = helpPage()
  expect(page.querySelector('h1')?.textContent).toBe('Help')
  const text = page.textContent
  expect(text).toContain('Within a section, announcements are ordered by their last day, soonest first, then by their first Sunday.')
  expect(text).toContain('You can’t arrange them by hand.')
  expect(text).toContain('Open the conducting page on Sunday morning before you leave home.')
  expect(text).toContain('Anyone with the link can read the public page')
  expect(text).toContain(STATEMENT)
  expect(text).toContain('isn’t an official site')
  const links = [...page.querySelectorAll('nav a')]
  expect(links.length).toBeGreaterThan(5)
  for (const link of links) expect(page.querySelector(`h2${link.getAttribute('href') ?? ''}`)?.textContent).toBe(link.textContent)
})

test('the help page says where to write for help', () => {
  const mail = helpPage().querySelector<HTMLAnchorElement>('#getting-help + p a')
  expect(mail?.href).toBe('mailto:sacrament.fyi@gmail.com')
  expect(mail?.parentElement?.textContent).toBe('If something doesn’t work, or you have a question, write to sacrament.fyi@gmail.com.')
})
