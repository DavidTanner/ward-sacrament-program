// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { conductPage } from './conduct-page'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'

const scrollIntoView = vi.fn()
const request = vi.fn(() => Promise.resolve({ released: true }))
Element.prototype.scrollIntoView = scrollIntoView
Object.defineProperty(navigator, 'wakeLock', { value: { request } })

beforeEach(() => {
  vi.clearAllMocks()
  history.replaceState(null, '', '/')
})

async function open(date = '2027-01-17', program = sampleProgram(), bishopric = sampleBishopric()): Promise<HTMLElement> {
  const page = await conductPage(program, bishopric, date, '/demo/bishopric')
  document.body.replaceChildren(page)
  return page
}
const now = (page: HTMLElement) => page.querySelector('[aria-current]')
const title = (page: HTMLElement) => now(page)?.querySelector('h2')?.textContent
const next = (page: HTMLElement) => page.querySelector<HTMLButtonElement>('.conduct-bar button') ?? expect.fail('no Next')
const jump = (page: HTMLElement, text: string) => {
  [...page.querySelectorAll<HTMLElement>('.conducting-steps button')].find(({ textContent }) => textContent.startsWith(text))?.click()
}

test('shows one step at a time, and Next moves on', async () => {
  const page = await open()
  expect(page.querySelector('dl')?.textContent).toContain('Sister Lena Marsh')
  expect(title(page)).toBe('Welcome')
  expect(page.querySelectorAll('.say')).toHaveLength(1)
  expect(page.querySelector('.say')?.textContent).toContain('I am Brother Owen Pruitt')

  next(page).focus()
  next(page).click()
  expect(title(page)).toBe('Thank the music')
  expect(page.querySelector('.conduct-place')?.textContent).toBe('Step 2 of 16')
  expect([...page.querySelectorAll('.conducting-steps span')].map(span => span.parentElement?.textContent)).toEqual(['WelcomeDone'])
  expect(document.activeElement).toBe(next(page))
  expect(scrollIntoView).toHaveBeenCalledOnce()
})

test('tapping a step jumps to it, and a calling is on its own line', async () => {
  const page = await open()
  jump(page, 'Sustainings')
  expect([...page.querySelectorAll('ul li')].map(({ textContent }) => textContent)).toEqual(['Sister Hannah Doyle\nPrimary teacher', 'Brother Peter Lindqvist\nSunday School president'])
  expect(document.activeElement).toBe(now(page)?.querySelector('h2'))
  jump(page, 'Benediction')
  expect(next(page).hidden).toBe(true)
})

test('keeps the place through a reload, but not into another week', async () => {
  jump(await open(), 'Sustainings')
  scrollIntoView.mockClear()
  expect(title(await open())).toBe('Sustainings')
  await vi.waitFor(() => {
    expect(scrollIntoView).toHaveBeenCalledOnce()
  })
  expect(title(await open('2027-01-24'))).toBe('Welcome')
})

test('keeps the screen on, again after the page was hidden', async () => {
  await open()
  expect(request).toHaveBeenCalledWith('screen')
  await Promise.resolve()
  request.mockClear()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(request).toHaveBeenCalled()
})

test('a Sunday without a meeting', async () => {
  const page = await open('2027-04-04')
  expect(page.textContent).toContain('No sacrament meeting')
  expect(page.querySelector('button')).toBeNull()
})

test('a meeting with everything removed', async () => {
  const program = sampleProgram()
  const bishopric = sampleBishopric()
  program.Weeks.set('2027-01-17', [{ id: 'week', v: 2, kind: 'week', type: 'regular' }])
  bishopric.Weeks.set('2027-01-17', [])
  expect((await open('2027-01-17', program, bishopric)).textContent).toContain('Nothing has been entered yet.')
})
