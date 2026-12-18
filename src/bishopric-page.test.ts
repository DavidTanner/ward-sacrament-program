// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { bishopricPage } from './bishopric-page'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'
import type { WeekEntry } from './entries'
import { BISHOPRIC, loadEntries, loadWeek, saveEntries, type Change, type Entry } from './sheet-store'
import { wardFiles } from './ward-access'

const SUNDAY = '2027-01-17'
Element.prototype.scrollIntoView = vi.fn() // not in jsdom

vi.mock('./google', () => ({})) // any request that isn't faked here fails
vi.mock('./ward-access', () => ({ wardFiles: vi.fn(() => Promise.resolve({ program: 'program', public: 'public', bishopric: 'bishopric' })) }))
vi.mock('./sheet-store', async original => ({
  ...await original<typeof import('./sheet-store')>(),
  loadEntries: vi.fn((fileId: string) => Promise.resolve(fileId === 'program' ? program() : sampleBishopric())),
  loadWeek: vi.fn(),
  saveEntries: vi.fn((_file: string, _tabs: unknown, changes: Change[]) => Promise.resolve(changes.map(change => ({ change, status: 'saved', entry: change.entry })))),
}))

/** The sample, with officers hidden on the program and a substitute chorister saved but not published. */
function program(chorister = 'Sister Ada Lund') {
  const loaded = sampleProgram()
  const display = loaded.Config.get('display')?.[0]
  if (display?.id === 'display') loaded.Config.set('display', [{ ...display, officers: [] }])
  const week: WeekEntry[] = [...(loaded.Weeks.get(SUNDAY) ?? []).filter(({ kind }) => kind !== 'published'), { id: 'chorister', v: 1, kind: 'officer', name: chorister }]
  loaded.Weeks.set(SUNDAY, week)
  return loaded
}

afterEach(() => {
  history.replaceState(null, '', '/')
  document.body.replaceChildren()
  localStorage.clear()
  vi.mocked(saveEntries).mockClear()
})

async function open() {
  document.body.append(bishopricPage('us/ut/maple-hollow-1st-ward', SUNDAY))
  await vi.waitFor(() => {
    expect(document.querySelector('.conducting-steps')).not.toBeNull()
  })
  return document.body
}

const officers = () => [...document.querySelectorAll('dd')].map(({ textContent }) => textContent)
const steps = () => [...document.querySelectorAll('.conducting-steps h2')].map(({ textContent }) => textContent)
const press = (key: string) => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
const click = (text: string) => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === text)?.click()
function type(text: string) {
  const box = document.activeElement
  if (!(box instanceof HTMLInputElement)) throw new Error('Not in a box')
  box.value = text
  box.dispatchEvent(new Event('input'))
}
/** With the control at the end of the page, as when nothing is open. */
function addBlock(kind: string) {
  const choice = document.querySelector<HTMLSelectElement>('.conducting-page > .week-add select') ?? expect.fail('no New block')
  choice.value = [...choice.options].find(({ text }) => text === kind)?.value ?? ''
  click('Add')
}
function saveNow() {
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
}

test('a program editor without access gets a clear message', async () => {
  vi.mocked(wardFiles).mockResolvedValueOnce({ program: 'program', public: 'public' })
  document.body.append(bishopricPage('us/ut/maple-hollow-1st-ward', undefined))
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain('Only the bishopric can open this page.')
  })
  expect(loadEntries).not.toHaveBeenCalledWith('bishopric', BISHOPRIC)
})

test('who presides and a substitute chorister show without publishing, even when the ward hides them, and others\' changes show', async () => {
  await open()
  expect(officers()).toEqual(['Bishop Daniel Hartwell', 'Sister Ada Lund', 'Brother Theo Vance'])
  expect(document.body.textContent).toContain('please leave out sensitive details')

  const { Weeks, Config, Announcements } = program('Brother Omar Diaz')
  vi.mocked(loadWeek).mockImplementation(fileId => Promise.resolve<Record<string, Map<string, Entry[]>>>(fileId === 'program' ? { Weeks, Config, Announcements } : { ...sampleBishopric() }))
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.waitFor(() => {
    expect(officers()).toContain('Brother Omar Diaz')
  })
})

test('a block is added, filled in from the keyboard, moved and removed, and saved only to the Bishopric file', async () => {
  await open()
  addBlock('Ordinations')
  type('Deacon') // the office
  ;(document.querySelector<HTMLElement>('[data-row="0"] input'))?.focus()
  type('Brother Eli Park')
  press('Enter') // the next person
  type('Brother Sam Lee')
  press('Enter')
  press('Enter') // on an empty row, closes the block
  expect(steps().at(-1)).toBe('Ordinations: Deacon')
  expect(document.querySelector('[aria-expanded="true"]')).toBeNull()

  click('Ordinations: Deacon')
  click('Move block up')
  expect(steps().at(-2)).toBe('Ordinations: Deacon')
  expect(document.activeElement?.textContent).toBe('Move block up')

  saveNow()
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalled()
  })
  const saved = vi.mocked(saveEntries).mock.calls[0]?.[2].find(({ id }) => id === 'ordinations')?.entry
  expect(saved).toMatchObject({ kind: 'ordinations', office: 'Deacon', people: [{ name: 'Brother Eli Park' }, { name: 'Brother Sam Lee' }, { name: '' }] })

  click('Remove block')
  expect(steps()).not.toContain('Ordinations: Deacon')
  click('Undo')
  await vi.waitFor(() => {
    expect(steps()).toContain('Ordinations: Deacon')
  })

  // Enter in a name goes on to its calling. Undo takes away an open block, and adding still works.
  addBlock('Releases')
  type('Sister Mia Cole')
  press('Enter')
  expect(document.activeElement?.closest('label')?.textContent).toBe('Calling')
  click('Undo') // the name
  await vi.waitFor(() => {
    expect(document.activeElement?.textContent).toBe('Undo')
  })
  click('Undo') // the block
  await vi.waitFor(() => {
    expect(steps().filter(title => title === 'Releases')).toHaveLength(1) // the sample's own
  })
  expect(document.querySelector('.conducting-page > .week-add')).not.toBeNull()
  for (const [file, tabs, changes] of vi.mocked(saveEntries).mock.calls) {
    expect([file, tabs]).toEqual(['bishopric', BISHOPRIC])
    expect(changes.every(({ tab }) => tab === 'Weeks')).toBe(true)
  }
})

test('the library: sets and scripts are added and changed, an unknown blank holds back only its words, and Undo puts back a removed set', async () => {
  await open()
  click('Script library')
  const field = (text: string) => [...document.querySelectorAll('label')].find(({ firstChild }) => firstChild?.textContent === text)?.querySelector<HTMLInputElement>('input, textarea, select') ?? expect.fail(`no ${text}`)
  const sets = () => document.querySelector<HTMLSelectElement>('.script-library select') ?? expect.fail('no Set')
  const fill = (text: string, value: string) => {
    const box = field(text)
    box.value = value
    box.dispatchEvent(new Event('input'))
  }
  fill('New set, for one person', ' brother owen  PRUITT')
  click('Add set')
  expect(document.querySelector('.script-library')?.textContent).toContain('Another set has this name.')
  fill('New set, for one person', 'Bishop Daniel Hartwell')
  click('Add set')
  expect(sets().selectedOptions[0]?.text).toBe('Bishop Daniel Hartwell')

  field('New script for').value = 'speaker'
  click('Add script')
  type('Short') // the title, which has the keyboard
  fill('Words to say', '{nmae} will speak.')
  expect(document.querySelector('.script-library')?.textContent).toContain('There is no blank {nmae}')
  fill('Title, for choosing it', 'Short intro')
  saveNow()
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalled()
  })
  const saved = vi.mocked(saveEntries).mock.calls.flatMap(([, , changes]) => changes)
  expect(saved.find(({ tab }) => tab === 'Scripts')?.entry).toMatchObject({ kind: 'speaker', title: 'Short intro', text: '' })
  expect(saved.find(({ tab }) => tab === 'Config')?.entry).toMatchObject({ sets: [{ name: 'Brother Owen Pruitt' }, { name: 'Bishop Daniel Hartwell', useWard: true }] })
  fill('Words to say', '{name} will speak.')
  expect(document.querySelector('.script-library output')?.textContent).toBe('')

  const ask = vi.spyOn(window, 'confirm').mockReturnValue(true)
  click('Remove set')
  expect(ask).toHaveBeenCalledWith('Remove the set “Bishop Daniel Hartwell” and its 1 script?')
  expect([...sets().options].map(({ text }) => text)).toEqual(['Ward', 'Brother Owen Pruitt'])
  click('Undo')
  await vi.waitFor(() => {
    expect([...sets().options].map(({ text }) => text)).toContain('Bishop Daniel Hartwell')
  })
  sets().value = [...sets().options].find(({ text }) => text === 'Bishop Daniel Hartwell')?.value ?? ''
  sets().dispatchEvent(new Event('change'))
  expect(document.querySelector('.script-text')?.textContent).toBe('{name} will speak.')
  ask.mockRestore()
})

test('the week\'s set and a step\'s script are saved, follow others\' changes, fall back when removed, and undo', async () => {
  await open()
  const say = (step: string) => [...document.querySelectorAll('.conducting-steps li')].find(li => li.querySelector('h2')?.textContent.startsWith(step))?.querySelector('.say')?.textContent
  const choose = (list: HTMLSelectElement, text: string) => {
    list.value = [...list.options].find(option => option.text === text)?.value ?? expect.fail(`no ${text}`)
    list.dispatchEvent(new Event('change'))
  }
  const weekSet = () => document.querySelector<HTMLSelectElement>('.week-bar label select') ?? expect.fail('no Scripts')
  expect(say('Welcome')).toContain('I am Brother Owen Pruitt')
  choose(weekSet(), 'Ward')
  expect(say('Welcome')).toContain('Welcome to sacrament meeting')
  click('Undo')
  await vi.waitFor(() => {
    expect(say('Welcome')).toContain('I am Brother Owen Pruitt')
  })
  choose(weekSet(), 'Ward')
  saveNow()
  await vi.waitFor(() => {
    expect(vi.mocked(saveEntries).mock.calls.flatMap(([, , changes]) => changes).find(({ id }) => id === 'set')?.entry).toMatchObject({ kind: 'set', set: '' })
  })

  // Someone else chooses Brother Owen Pruitt's set again.
  const theirs = sampleBishopric()
  theirs.Weeks.get(SUNDAY)?.push({ id: 'set', v: 5, kind: 'set', set: 'owen' })
  const { Weeks, Config, Announcements } = program()
  vi.mocked(loadWeek).mockImplementation(fileId => Promise.resolve<Record<string, Map<string, Entry[]>>>(fileId === 'program' ? { Weeks, Config, Announcements } : { ...theirs }))
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.waitFor(() => {
    expect(weekSet().selectedOptions[0]?.text).toBe('Brother Owen Pruitt')
  })
  vi.mocked(loadWeek).mockReset()

  // The ward's welcome for this week only, then the library removes it.
  click('Welcome')
  choose(document.querySelector<HTMLSelectElement>('.week-fields select') ?? expect.fail('no Script'), 'Ward: Welcome')
  expect(say('Welcome')).toContain('Welcome to sacrament meeting')
  click('Script library')
  click('Welcome: Welcome')
  click('Remove script')
  click('Script library')
  expect(say('Welcome')).toContain('I am Brother Owen Pruitt')
  click('Undo')
  await vi.waitFor(() => {
    expect(document.querySelector('.script-library')).not.toBeNull()
  })
  click('Script library')
  expect(say('Welcome')).toContain('Welcome to sacrament meeting')
  click('Undo') // the choice
  await vi.waitFor(() => {
    expect(say('Welcome')).toContain('I am Brother Owen Pruitt')
  })
})

test('opens in Conduct on the Sunday itself, keeps the step when the sign-in expires, and switches to Prepare and back', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval'], now: new Date('2027-01-17T17:00:00Z') })
  vi.mocked(loadWeek).mockReturnValue(new Promise(() => undefined)) // waits for a sign-in that expired
  document.body.append(bishopricPage('us/ut/maple-hollow-1st-ward', undefined))
  await vi.waitFor(() => {
    expect(document.querySelector('.conduct')).not.toBeNull()
  })
  const current = () => document.querySelector('[aria-current] h2')?.textContent
  click('Next')
  expect(current()).toBe('Thank the music')
  vi.advanceTimersByTime(3 * 60_000)
  expect(current()).toBe('Thank the music')
  expect(document.querySelector('.conduct-stale')?.textContent).toMatch(/^Not updated since /)

  const link = (text: string) => [...document.querySelectorAll('a')].find(({ textContent }) => textContent === text) ?? expect.fail(`no ${text}`)
  link('Back to Prepare').click()
  expect(location.search).toBe(`?date=${SUNDAY}`)
  expect(document.querySelector('.week-bar')).not.toBeNull()
  link('Conduct').click()
  await vi.waitFor(() => {
    expect(current()).toBe('Thank the music')
  })
  vi.mocked(loadWeek).mockReset()
  vi.useRealTimers()
})

test('statistics: by role, longest ago first, a typed name shows everyone it matches, and a removed name is saved to the Program file', async () => {
  vi.mocked(loadEntries).mockImplementationOnce(() => {
    const loaded = program()
    loaded.Weeks.set('2025-11-16', [{ id: 'speaker1', v: 1, order: 1, kind: 'speaker', name: 'Sister Ada Lund' }])
    return Promise.resolve(loaded) as never
  })
  await open()
  click('Statistics')
  const names = () => [...document.querySelectorAll('.statistics li strong')].map(({ textContent }) => textContent)
  const choose = (field: string, value: string) => {
    const control = [...document.querySelectorAll('.statistics label')].find(({ firstChild }) => firstChild?.textContent === field)?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select') ?? expect.fail(field)
    control.value = value
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input'))
  }
  expect(names()).toEqual(['Sister Ada Lund', 'Brother Samuel Okoro', 'Sister Joanna Reyes'])
  expect(document.querySelector('.statistics li')?.textContent).toContain('months ago')
  choose('Role', 'prayer')
  expect(names()).toEqual(['Sister Clara Whitlock'])
  choose('Name', 'ADA')
  expect(document.querySelector('.statistics li')?.textContent).toContain('Sister Ada LundNot in any program since November 16, 2025')

  document.querySelector<HTMLElement>('[aria-label="Remove Sister Ada Lund from statistics"]')?.click()
  expect(names()).toEqual([])
  expect(document.querySelector('.statistics')?.textContent).toContain('Removed Sister Ada Lund. Settings can put it back.')
  saveNow()
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalledWith('program', expect.anything(), expect.anything(), [])
  })
  const [change] = vi.mocked(saveEntries).mock.calls.find(([file]) => file === 'program')?.[2] ?? []
  expect(change).toMatchObject({ tab: 'Config', id: 'hiddenNames', entry: { names: [{ name: 'Sister Ada Lund' }] } })
})

test('with a connection that never answers, the copy on the device shows after 3 seconds, and "Remove from this device" deletes it', async () => {
  await open()
  click('Welcome')
  type('President Ana Ruiz') // visiting leaders
  saveNow() // hidden, so the copy has the edit
  document.body.replaceChildren()
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  vi.mocked(wardFiles).mockReturnValueOnce(new Promise(() => undefined))
  document.body.append(bishopricPage('us/ut/maple-hollow-1st-ward', SUNDAY))
  await vi.advanceTimersByTimeAsync(2900)
  expect(document.body.textContent).toContain('Loading…')
  await vi.advanceTimersByTimeAsync(100)
  vi.useRealTimers()
  await vi.waitFor(() => {
    expect(officers()).toEqual(['Bishop Daniel Hartwell', 'Sister Ada Lund', 'Brother Theo Vance'])
  })
  expect(steps()).toContain('Sustainings')
  expect(document.body.textContent).not.toContain('Statistics') // the copy has no past weeks
  click('Welcome')
  expect(document.querySelector<HTMLInputElement>('.week-fields input')?.value).toBe('President Ana Ruiz')
  expect(document.body.textContent).toContain('Not ready to use without internet') // no service worker in tests

  click('Remove from this device')
  expect(localStorage.getItem('offline us/ut/maple-hollow-1st-ward')).toBeNull()
  expect(document.body.textContent).toContain('Removed from this device')
})
