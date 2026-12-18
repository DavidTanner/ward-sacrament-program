// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { conductPage, type Conduct } from './conduct-page'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'

const scrollIntoView = vi.fn()
const release = vi.fn(() => Promise.resolve())
const request = vi.fn(() => Promise.resolve({ released: true, release }))
Element.prototype.scrollIntoView = scrollIntoView
Object.defineProperty(navigator, 'wakeLock', { value: { request } })

beforeEach(() => {
  vi.clearAllMocks()
  history.replaceState(null, '', '/')
  sessionStorage.clear()
})

let conduct: Conduct
async function open(date = '2027-01-17', program = sampleProgram(), bishopric = sampleBishopric()): Promise<HTMLElement> {
  conduct = await conductPage({ program, bishopric }, date, '/demo/bishopric')
  document.body.replaceChildren(conduct.page)
  return conduct.page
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

test('others\' changes never move the current step, and a removed one stays until Next', async () => {
  const page = await open()
  jump(page, 'Sustainings')
  const program = sampleProgram()
  const bishopric = sampleBishopric()
  const week = bishopric.Weeks.get('2027-01-17') ?? []
  // A new block before it, and a change to the next step.
  bishopric.Weeks.set('2027-01-17', [...week, { id: 'other', v: 1, kind: 'other', order: 0.5, heading: 'Stake news' }])
  program.Weeks.set('2027-01-17', (program.Weeks.get('2027-01-17') ?? []).map(entry => entry.kind === 'speaker' && entry.id === 'speaker1' ? { ...entry, name: 'Sister Iris Moon' } : entry))
  now(page)?.querySelector('h2')?.focus()
  conduct.update({ program, bishopric }, Date.now())
  expect(title(page)).toBe('Sustainings')
  expect(document.activeElement).toBe(now(page)?.querySelector('h2'))
  expect(page.querySelector('.conduct-place')?.textContent).toBe('Step 8 of 17')
  expect([...page.querySelectorAll('.conducting-steps span')].map(span => span.parentElement?.textContent)).toContain('Stake newsDone, Updated')
  expect(page.textContent).toContain('Sister Iris Moon')

  bishopric.Weeks.set('2027-01-17', week.filter(({ id }) => id !== 'r2'))
  conduct.update({ program, bishopric }, Date.now())
  expect(title(page)).toBe('Sustainings')
  expect(now(page)?.querySelector('.conduct-note')?.textContent).toBe('Removed')
  expect(page.querySelector('.conduct-place')?.textContent).toBe('Step 7 of 16')
  expect(page.querySelector('ul.say')?.textContent).toContain('Sister Hannah Doyle')
  next(page).click()
  expect(page.textContent).not.toContain('Sustainings')
  expect(page.querySelector('.conduct-place')?.textContent).toBe('Step 7 of 15')
})

test('library changes arrive until the first step is passed, then the scripts are held, through a reload, but names still change', async () => {
  const changed = () => {
    const bishopric = sampleBishopric()
    bishopric.Scripts.set('s2', [{ id: 's2', v: 2, order: 2, set: 'owen', kind: 'welcome', title: '', text: 'Hi, I am {conducting}.' }])
    bishopric.Scripts.set('s3', [{ id: 's3', v: 2, order: 3, set: '', kind: 'thankMusic', title: '', text: 'Thanks, {chorister}.' }])
    return bishopric
  }
  const program = sampleProgram()
  program.Weeks.set('2027-01-17', [...program.Weeks.get('2027-01-17') ?? [], { id: 'chorister', v: 2, kind: 'officer', name: 'Sister Ada Lund' }])
  const page = await open()
  conduct.update({ program, bishopric: changed() }, Date.now())
  expect(page.querySelector('.say')?.textContent).toBe('Hi, I am Brother Owen Pruitt.')
  conduct.update({ program, bishopric: sampleBishopric() }, Date.now())
  next(page).click()
  // Not even a set that stops using the ward's scripts.
  const noWard = changed()
  noWard.Config.set('sets', [{ id: 'sets', v: 2, sets: [{ id: 'owen', name: 'Brother Owen Pruitt', useWard: false }] }])
  conduct.update({ program, bishopric: noWard }, Date.now())
  expect(page.querySelector('.say')?.textContent).toBe('Thank you to Sister Ada Lund for leading the music and to Brother Theo Vance for accompanying.')

  const reloaded = await open('2027-01-17', program, changed())
  expect(reloaded.querySelector('.say')?.textContent).toContain('Thank you to Sister Ada Lund')
  const back = reloaded.querySelector('a') ?? expect.fail('no Back to Prepare')
  back.addEventListener('click', (event) => {
    event.preventDefault() // jsdom can't leave the page
  })
  back.click()
  expect(sessionStorage.length).toBe(0)
  expect(release).toHaveBeenCalled() // Prepare lets the screen sleep
  expect((await open('2027-01-17', program, changed())).querySelector('.say')?.textContent).toBe('Thanks, Sister Ada Lund.')
})

test('says quietly when updates have stopped', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 17, 9, 10) })
  const page = await open()
  const stale = () => page.querySelector('.conduct-stale')?.textContent
  conduct.update({ program: sampleProgram(), bishopric: sampleBishopric() }, Date.now() - 60_000)
  expect(stale()).toBe('')
  conduct.update({ program: sampleProgram(), bishopric: sampleBishopric() }, new Date(2027, 0, 17, 9, 5).getTime())
  expect(stale()).toBe('Not updated since 9:05 AM')
  expect(title(page)).toBe('Welcome')
  vi.useRealTimers()
})
