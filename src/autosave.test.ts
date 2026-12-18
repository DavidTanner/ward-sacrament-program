// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { autosave } from './autosave'
import { askConflicts } from './conflict-screen'
import { defaultWeek } from './default-week'
import { loadWeek, NewerFormatError, PROGRAM, saveEntries, type Change, type Entry, type Result } from './sheet-store'

vi.mock('./google', () => ({}))
vi.mock('./conflict-screen', () => ({ askConflicts: vi.fn() }))
vi.mock('./sheet-store', async original => ({ ...await original<typeof import('./sheet-store')>(), saveEntries: vi.fn(), loadWeek: vi.fn() }))

const SUNDAY = '2027-01-17'
const speaker = (id: string, v: number, name: string, topic?: string) => ({ id, v, kind: 'speaker' as const, order: 7, name, ...topic && { topic } })

/** The week in the fake sheet, by entry id. */
let sheet: Map<string, Entry>

function saveToSheet(_file: string, _tabs: unknown, changes: Change[], weeks: { entries: Entry[] }[] = []): Promise<Result[]> {
  const ids = new Set(changes.map(({ id }) => id))
  const defaults = sheet.size > 0 ? [] : weeks.flatMap(({ entries }) => entries).filter(({ id }) => !ids.has(id))
  const all = [...changes, ...defaults.map(entry => ({ tab: 'Weeks', key: SUNDAY, id: entry.id, loaded: 0, entry }))]
  return Promise.resolve(all.map((change): Result => {
    const current = sheet.get(change.id)
    if ((current?.v ?? 0) !== change.loaded) return { change, status: 'conflict', current }
    const entry = change.entry && { ...change.entry, v: change.entry.v + 1, changedBy: 'Me' }
    if (entry && JSON.stringify(entry).length > 30_000) return { change, status: 'tooLong' }
    if (entry) sheet.set(change.id, entry)
    else sheet.delete(change.id)
    return { change, status: 'saved', entry }
  }))
}

const onChange = vi.fn()
/** Opens the page with what is in the sheet. */
function open() {
  const loaded = { Weeks: new Map(sheet.size > 0 ? [[SUNDAY, [...sheet.values()]]] : []), Config: new Map(), Announcements: new Map() }
  return autosave({ fileId: 'file', tabs: PROGRAM, loaded, title: (_tab, { id }) => id, onChange })
}
const statusOf = ({ bar }: { bar: HTMLElement }) => bar.querySelector('output')?.textContent
const press = ({ bar }: { bar: HTMLElement }, text: string) => {
  const found = [...bar.querySelectorAll('button')].find(({ textContent, hidden }) => textContent === text && !hidden)
  if (!found) throw new Error(`No button ${text}`)
  found.click()
}
const pause = () => vi.advanceTimersByTimeAsync(2000)

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  sheet = new Map([['k3f', speaker('k3f', 4, 'Miles Anders')]])
  vi.mocked(saveEntries).mockImplementation(saveToSheet)
  vi.mocked(loadWeek).mockImplementation(() => Promise.resolve({ Weeks: new Map([[SUNDAY, [...sheet.values()]]]), Config: new Map(), Announcements: new Map() }))
  vi.mocked(askConflicts).mockImplementation(conflicts => Promise.resolve(conflicts.map(() => ({}))))
})
afterEach(() => {
  vi.useRealTimers()
})

test('two fields of one entry changed quickly are saved together', async () => {
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna Reyes'))
  await vi.advanceTimersByTimeAsync(1500)
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna Reyes', 'Hope'))
  await vi.advanceTimersByTimeAsync(1500)
  expect(saveEntries).not.toHaveBeenCalled()
  expect(statusOf(page)).toBe('Not saved yet')
  await pause()
  expect(saveEntries).toHaveBeenCalledOnce()
  expect(sheet.get('k3f')).toMatchObject({ v: 5, name: 'Joanna Reyes', topic: 'Hope' })
  expect(statusOf(page)).toBe('Saved')
  expect(localStorage).toHaveLength(0)
})

test('an edit made while a save is running is kept, and saved next', async () => {
  let finish: (() => void) | undefined
  vi.mocked(saveEntries).mockImplementationOnce(async (...args) => {
    await new Promise<void>((resolve) => {
      finish = resolve
    })
    return saveToSheet(...args)
  })
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna'))
  await pause()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna Reyes'))
  page.edit('Weeks', SUNDAY, 'new', speaker('new', 0, 'Ward Choir'))
  await pause()
  expect(saveEntries).toHaveBeenCalledOnce() // the second one waits
  finish?.()
  await pause()
  expect(saveEntries).toHaveBeenCalledTimes(2)
  expect(askConflicts).not.toHaveBeenCalled()
  expect([...sheet.values()]).toMatchObject([{ v: 6, name: 'Joanna Reyes' }, { v: 1, name: 'Ward Choir' }])
  expect(page.entries('Weeks', SUNDAY)).toMatchObject([{ v: 6, name: 'Joanna Reyes' }, { v: 1 }])
})

test('a version is never used twice, even if the page passes an old copy', async () => {
  const page = open()
  const old = speaker('k3f', 4, 'Joanna Reyes')
  page.edit('Weeks', SUNDAY, 'k3f', old)
  await page.save()
  page.edit('Weeks', SUNDAY, 'k3f', { ...old, topic: 'Hope' })
  await page.save()
  expect(sheet.get('k3f')).toMatchObject({ v: 6, topic: 'Hope' })
  page.edit('Weeks', SUNDAY, 'k3f', null)
  await page.save()
  page.edit('Weeks', SUNDAY, 'k3f', old) // undo
  await page.save()
  expect(sheet.get('k3f')).toMatchObject({ v: 7 })
})

test('a failed save can be retried', async () => {
  vi.mocked(saveEntries).mockRejectedValueOnce(new Error('offline'))
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', null)
  await pause()
  expect(statusOf(page)).toBe('Not saved')
  press(page, 'Retry')
  await pause()
  expect(sheet.size).toBe(0)
  expect(statusOf(page)).toBe('Saved')
  expect(() => {
    press(page, 'Retry')
  }).toThrow('No button')
})

test('a save that arrived without a reply is not a conflict, even if the edit was put back since', async () => {
  vi.mocked(saveEntries).mockImplementationOnce(async (...args) => {
    await saveToSheet(...args)
    throw new Error('connection lost')
  })
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Typo'))
  expect(await page.save()).toBe(false)
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Miles Anders'))
  expect(await page.save()).toBe(true)
  expect(sheet.get('k3f')).toMatchObject({ v: 6, name: 'Miles Anders' })
})

test('someone else\'s change is combined, or asked about', async () => {
  const page = open()
  sheet.set('k3f', speaker('k3f', 5, 'Theirs', 'Hope'))
  vi.mocked(askConflicts).mockResolvedValueOnce([{ name: 'mine' }])
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Mine'))
  await pause()
  expect(sheet.get('k3f')).toMatchObject({ v: 6, name: 'Mine', topic: 'Hope' })
  expect(page.entries('Weeks', SUNDAY)).toMatchObject([{ topic: 'Hope' }])
  expect(onChange).toHaveBeenCalledOnce()
  expect(statusOf(page)).toBe('Saved')
})

test('a refresh shows others\' changes, but not in the entry the editor has open', async () => {
  const page = open()
  const names = () => page.entries('Weeks', SUNDAY).map(entry => 'name' in entry && entry.name)
  sheet.set('k3f', speaker('k3f', 5, 'Joanna Reyes'))
  sheet.set('k9w', speaker('k9w', 1, 'Ward Choir'))
  expect(await page.refresh(SUNDAY, id => id === 'k3f')).toBe(true)
  expect(names()).toEqual(['Miles Anders', 'Ward Choir'])
  expect(await page.refresh(SUNDAY, () => false)).toBe(true)
  expect(names()).toEqual(['Joanna Reyes', 'Ward Choir'])
  sheet.delete('k9w')
  expect(await page.refresh(SUNDAY, () => false)).toBe(true)
  expect(await page.refresh(SUNDAY, () => false)).toBe(false)
  expect(names()).toEqual(['Joanna Reyes'])

  // Their version is taken, so this isn't a conflict. A week nobody saved yet keeps its list.
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 5, 'Joanna Reyes', 'Hope'))
  page.start('2027-01-24', defaultWeek('regular'))
  await page.refresh('2027-01-24', () => false)
  expect(page.entries('Weeks', '2027-01-24')).toHaveLength(defaultWeek('regular').length)
  await pause()
  expect(sheet.get('k3f')).toMatchObject({ v: 6, topic: 'Hope' })
  expect(askConflicts).not.toHaveBeenCalled()
})

test('a refresh leaves an unsaved edit alone, so saving it still finds their change', async () => {
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Mine'))
  sheet.set('k3f', speaker('k3f', 5, 'Miles Anders', 'Hope'))
  expect(await page.refresh(SUNDAY, () => false)).toBe(false)
  expect(page.entries('Weeks', SUNDAY)).toMatchObject([{ v: 4, name: 'Mine' }])
  await pause()
  expect(askConflicts).toHaveBeenCalledOnce()
  expect(sheet.get('k3f')).toMatchObject({ v: 6, name: 'Mine', topic: 'Hope' })
})

test('unsaved edits are offered after a reload', async () => {
  open().edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna Reyes'))
  sheet.set('k3f', speaker('k3f', 5, 'Miles Anders', 'Hope')) // someone else, meanwhile

  const page = open()
  expect(page.bar.textContent).toContain('Some of your changes from last time weren’t saved.')
  expect(page.entries('Weeks', SUNDAY)).toMatchObject([{ name: 'Miles Anders' }])
  press(page, 'Use them')
  await page.save()
  expect(sheet.get('k3f')).toMatchObject({ v: 6, name: 'Joanna Reyes', topic: 'Hope' })
  expect(localStorage).toHaveLength(0)
  expect(page.bar.textContent).toBe('SavedRetry')
})

test('unsaved edits can be discarded, and broken ones are ignored', () => {
  open().edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna Reyes'))
  press(open(), 'Discard them')
  expect(localStorage).toHaveLength(0)

  localStorage.setItem(`unsaved file ["Weeks","${SUNDAY}","k3f"]`, '{"loaded":null,"mine":{"id":"k3f"},"sent":[]}')
  expect(open().bar.textContent).not.toContain('last time')
})

test('the first edit of a new week saves its whole list, also after a reload', async () => {
  sheet.clear()
  const list = defaultWeek('regular')
  const first = open()
  first.start(SUNDAY, list)
  expect(first.entries('Weeks', SUNDAY)).toHaveLength(list.length)
  first.edit('Weeks', SUNDAY, 'speaker1', speaker('speaker1', 0, 'Joanna Reyes'))

  const page = open() // before it was saved, and without opening that week
  press(page, 'Use them')
  await page.save()
  expect(sheet.size).toBe(list.length)
  page.edit('Weeks', SUNDAY, 'speaker2', speaker('speaker2', 1, 'Ward Choir'))
  await page.save()
  expect(sheet.get('speaker2')).toMatchObject({ v: 2, name: 'Ward Choir' })
  expect(askConflicts).not.toHaveBeenCalled()
})

test('says what could not be saved', async () => {
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'x'.repeat(30_000)))
  expect(await page.save()).toBe(false)
  expect(statusOf(page)).toBe('Not saved: “k3f” is too long')

  vi.mocked(saveEntries).mockRejectedValueOnce(new NewerFormatError())
  expect(await page.save()).toBe(false)
  expect(statusOf(page)).toContain('Reload the page')
})

test('saves at once when the editor leaves the tab', async () => {
  const page = open()
  page.edit('Weeks', SUNDAY, 'k3f', speaker('k3f', 4, 'Joanna Reyes'))
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(0)
  expect(sheet.get('k3f')).toMatchObject({ name: 'Joanna Reyes' })
})
