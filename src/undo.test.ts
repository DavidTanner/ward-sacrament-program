// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { autosave } from './autosave'
import { mergeEntry } from './conflict'
import { askConflicts } from './conflict-screen'
import { PROGRAM, saveEntries, type Entry, type Result } from './sheet-store'
import { undoSteps } from './undo'

vi.mock('./google', () => ({}))
vi.mock('./conflict-screen', () => ({ askConflicts: vi.fn() }))
vi.mock('./sheet-store', async original => ({ ...await original<typeof import('./sheet-store')>(), saveEntries: vi.fn() }))

const SUNDAY = '2027-01-17'
const speaker = (id: string, v: number, name: string, more: { order?: number, topic?: string } = {}) => ({ id, v, kind: 'speaker' as const, order: 7, name, ...more })

/** The week in the fake sheet, by entry id. */
let sheet: Map<string, Entry>

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  localStorage.clear()
  sheet = new Map([['speaker1', speaker('speaker1', 4, 'Miles Anders')]])
  vi.mocked(saveEntries).mockImplementation((_file, _tabs, changes) => Promise.resolve(changes.map((change): Result => {
    const current = sheet.get(change.id)
    if ((current?.v ?? 0) !== change.loaded) return { change, status: 'conflict', current }
    const entry = change.entry && { ...change.entry, v: change.entry.v + 1 }
    if (entry) sheet.set(change.id, entry)
    else sheet.delete(change.id)
    return { change, status: 'saved', entry }
  })))
  vi.mocked(askConflicts).mockImplementation(conflicts => Promise.resolve(conflicts.map(() => ({}))))
})
afterEach(() => {
  vi.useRealTimers()
  document.body.replaceChildren()
})

function open() {
  const loaded = { Weeks: new Map([[SUNDAY, [...sheet.values()]]]), Config: new Map(), Announcements: new Map() }
  const store = autosave({ fileId: 'file', tabs: PROGRAM, loaded, title: (_tab, { id }) => id, onChange: () => undefined })
  const steps = undoSteps(store, (_tab, { id }) => id, () => Promise.resolve())
  const [undo, redo] = steps.buttons
  return { store, steps, undo, redo }
}
/** Waits past the typing pause, so autosave saves. */
const pause = () => vi.advanceTimersByTimeAsync(2000)

test('undoes and redoes an edit, an add, a move and a remove, saved as usual', async () => {
  const { steps, undo, redo } = open()
  steps.edit('Weeks', SUNDAY, 'speaker1', speaker('speaker1', 4, 'Joanna Reyes'))
  await pause()
  steps.edit('Weeks', SUNDAY, 'speaker2', speaker('speaker2', 0, 'Ward Choir', { order: 8 }))
  await pause()
  steps.edit('Weeks', SUNDAY, 'speaker2', speaker('speaker2', 1, 'Ward Choir', { order: 6 }))
  await pause()
  steps.edit('Weeks', SUNDAY, 'speaker1', null)
  await pause()
  expect([...sheet.keys()]).toEqual(['speaker2'])

  undo?.click()
  await pause()
  expect(sheet.get('speaker1')).toMatchObject({ v: 6, name: 'Joanna Reyes' }) // continues from its old version
  undo?.click()
  await pause()
  expect(sheet.get('speaker2')).toMatchObject({ order: 8 })
  undo?.click()
  await pause()
  expect(sheet.has('speaker2')).toBe(false)
  undo?.click()
  await pause()
  expect(sheet.get('speaker1')).toMatchObject({ name: 'Miles Anders' })
  expect(undo?.getAttribute('aria-disabled')).toBe('true')

  redo?.click()
  await pause()
  expect(sheet.get('speaker1')).toMatchObject({ name: 'Joanna Reyes' })
  expect(redo?.getAttribute('aria-disabled')).toBe('false')
})

test('typing in one box is one step, and one undone before it was saved is never sent', async () => {
  const { store, steps, undo } = open()
  const box = document.createElement('input')
  document.body.append(box)
  box.focus()
  steps.edit('Weeks', SUNDAY, 'speaker1', speaker('speaker1', 4, 'J'))
  steps.edit('Weeks', SUNDAY, 'speaker1', speaker('speaker1', 4, 'Jo'))
  undo?.click()
  await pause()
  expect(saveEntries).not.toHaveBeenCalled()
  expect(store.entries('Weeks', SUNDAY)).toMatchObject([{ name: 'Miles Anders' }])
  expect(undo?.getAttribute('aria-disabled')).toBe('true')
})

test('keeps a field someone else changed since, or asks before replacing it', async () => {
  const { steps, undo } = open()
  steps.edit('Weeks', SUNDAY, 'speaker1', speaker('speaker1', 4, 'Joanna Reyes'))
  await pause()
  sheet.set('speaker1', speaker('speaker1', 6, 'Theo Park')) // someone else
  steps.edit('Weeks', SUNDAY, 'speaker1', speaker('speaker1', 5, 'Joanna Reyes', { topic: 'Hope' }))
  await pause()
  expect(sheet.get('speaker1')).toMatchObject({ name: 'Theo Park', topic: 'Hope' }) // combined by autosave

  undo?.click() // the topic, which nobody else changed
  await pause()
  expect(sheet.get('speaker1')).toMatchObject({ name: 'Theo Park', topic: undefined })

  vi.mocked(askConflicts).mockResolvedValueOnce([{ name: 'current' }])
  undo?.click() // the name, which someone else changed
  await pause()
  const [[asked] = []] = vi.mocked(askConflicts).mock.lastCall ?? []
  expect(asked && mergeEntry(asked.versions).ask).toEqual(['name'])
  expect(sheet.get('speaker1')).toMatchObject({ name: 'Theo Park' })
})

test('a type change is one step, and its removal keeps what someone else filled in meanwhile', async () => {
  sheet.set('speaker2', speaker('speaker2', 2, '', { order: 9 }))
  const { steps, undo } = open()
  steps.editAll([{ tab: 'Weeks', key: SUNDAY, id: 'speaker1', entry: speaker('speaker1', 4, 'Miles Anders', { order: 8 }) }, { tab: 'Weeks', key: SUNDAY, id: 'speaker2', entry: null }], true)
  sheet.set('speaker2', speaker('speaker2', 3, 'Theo Park', { order: 9 })) // someone else, before the save
  await pause()
  const [[asked] = []] = vi.mocked(askConflicts).mock.lastCall ?? []
  expect(asked && mergeEntry(asked.versions).ask).toEqual([]) // not asked
  expect(sheet.get('speaker2')).toMatchObject({ name: 'Theo Park' })
  expect(sheet.get('speaker1')).toMatchObject({ order: 8 })

  undo?.click()
  await pause()
  expect(sheet.get('speaker1')).toMatchObject({ order: 7 })
  expect(sheet.get('speaker2')).toMatchObject({ name: 'Theo Park' })
  expect(vi.mocked(askConflicts).mock.lastCall?.[0].every(({ versions }) => mergeEntry(versions).ask.length === 0)).toBe(true)
  expect(undo?.getAttribute('aria-disabled')).toBe('true')
})
