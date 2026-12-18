import * as v from 'valibot'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { sampleProgram } from './demo/sample-program'
import { toDocument, type Program } from './draft'
import type { WeekEntry } from './entries'
import { googleRequest } from './google'
import { publishWeek, rebuildPublic } from './publish'
import { PublicDocument, Snapshot } from './schema'

vi.mock('./google', () => ({ googleRequest: vi.fn(), userName: () => Promise.resolve('Sister Clara Whitlock') }))

const SUNDAY = '2027-01-17'
const NEXT = '2027-01-24'

/** The Program file's tabs, by row, and the Public file's column A and size. */
let tabs: Record<string, string[][]>
let rowCount: number
let column: string[]

interface Request {
  appendDimension?: { dimension: string, length: number }
  updateCells?: { start: { sheetId?: number, rowIndex: number, columnIndex: number }, rows: { values: { userEnteredValue?: { stringValue?: string | null } }[] }[] }
  appendCells?: { sheetId: number, rows: { values: { userEnteredValue?: { stringValue: string } }[] }[] }
}

function answer(url: string, _method?: string, body?: unknown): Promise<unknown> {
  const { requests = [] } = (body ?? {}) as { requests?: Request[] }
  if (url.includes('/public')) {
    if (!url.endsWith(':batchUpdate')) return Promise.resolve({ sheets: [{ properties: { gridProperties: { rowCount } } }] })
    for (const { appendDimension, updateCells } of requests) {
      if (appendDimension?.dimension === 'ROWS') rowCount += appendDimension.length
      if (!updateCells) continue
      const texts = updateCells.rows.map(({ values }) => values[0]?.userEnteredValue?.stringValue)
      // Every row to the bottom, so no old tail is left, and never null, which Google skips.
      if (updateCells.start.rowIndex !== 0 || texts.length !== rowCount || !texts.every(text => typeof text === 'string')) throw new Error('not the whole column')
      column = texts
    }
    return Promise.resolve({})
  }
  if (!url.endsWith(':batchUpdate')) {
    const titles = new URL(url).searchParams.getAll('ranges')
    return Promise.resolve({ sheets: Object.entries(tabs).flatMap(([title, rows], sheetId) => titles.includes(title)
      ? { properties: { sheetId, title, gridProperties: { columnCount: 26 } }, data: [{ rowData: rows.map(row => ({ values: row.map(text => ({ userEnteredValue: { stringValue: text } })) })) }] }
      : []) })
  }
  for (const { updateCells, appendCells } of requests) {
    if (updateCells) {
      const { sheetId = 0, rowIndex, columnIndex } = updateCells.start
      const row = Object.values(tabs)[sheetId]?.[rowIndex] ?? expect.fail('no such row')
      row[columnIndex] = updateCells.rows[0]?.values[0]?.userEnteredValue?.stringValue ?? ''
    }
    for (const { values } of appendCells?.rows ?? []) Object.values(tabs)[appendCells?.sheetId ?? 0]?.push(values.map(value => value.userEnteredValue?.stringValue ?? ''))
  }
  return Promise.resolve({})
}

function toTabs({ Weeks, Config, Announcements, images }: Program): Record<string, string[][]> {
  const rows = (entries: Map<string, object[]>) => [...entries].map(([key, list]) => [key, ...list.map(entry => JSON.stringify(entry))])
  return { Weeks: rows(Weeks), Config: rows(Config), Announcements: rows(Announcements), Images: images.map(({ id, data }) => [id, data]) }
}

const rename = (entries: WeekEntry[], name: string) => entries.map(entry => entry.id === 'speaker1' && entry.kind === 'speaker' ? { ...entry, name } : entry)

/** The sample week, published, and then the speaker changed in the draft. */
function published(): Program {
  const program = sampleProgram()
  const entries = program.Weeks.get(SUNDAY) ?? expect.fail('no week')
  const snapshot = v.parse(Snapshot, toDocument(program, SUNDAY, entries).weeks[0])
  program.Weeks.set(SUNDAY, [
    ...rename(entries, 'Brother Owen Park'),
    { id: 'published', v: 1, kind: 'published', snapshot },
  ])
  return program
}

const publicFile = () => v.parse(PublicDocument, JSON.parse(column.join('')))
const speaker = (document: PublicDocument, date: string) => document.weeks.find(week => week.date === date)?.items.find(({ id }) => id === 'speaker1')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime('2027-01-14T12:00:00Z') // a Thursday
  rowCount = 1000
  column = []
  vi.mocked(googleRequest).mockImplementation(answer)
})
afterEach(() => {
  vi.useRealTimers()
})

test('saving contacts publishes them and the cover, but not a draft edit made after publishing or an image not in use', async () => {
  const program = published()
  const contacts = [{ label: 'Ward Clerk', unit: '1234567', orgId: '00000000-0000-4000-8000-000000000009' }]
  program.Config.set('contacts', [{ id: 'contacts', v: 2, contacts }])
  const cover = program.images[0] ?? expect.fail('no cover')
  program.images = [...program.images, { ...cover, id: 'replaced' }]
  tabs = toTabs(program)

  await rebuildPublic('program', 'public')
  expect(publicFile().contacts).toEqual(contacts)
  expect(publicFile().images).toEqual([cover])
  expect(speaker(publicFile(), SUNDAY)).toMatchObject({ name: 'Sister Joanna Reyes' })
})

test('publishing one week keeps a newer version of another week that someone else published', async () => {
  const program = published()
  const entries = rename(program.Weeks.get(SUNDAY) ?? [], 'Sister Ada Lin')
  // Published since this page loaded the sheet.
  const theirs = v.parse(Snapshot, toDocument(program, NEXT, entries).weeks[0])
  program.Weeks.set(NEXT, [{ id: 'published', v: 3, kind: 'published', snapshot: theirs }])
  tabs = toTabs(program)

  expect(await publishWeek('program', 'public', SUNDAY)).toMatchObject({ date: SUNDAY })
  expect(publicFile().weeks.map(({ date }) => date)).toEqual([SUNDAY, NEXT])
  expect(speaker(publicFile(), SUNDAY)).toMatchObject({ name: 'Brother Owen Park' })
  expect(speaker(publicFile(), NEXT)).toMatchObject({ name: 'Sister Ada Lin' })
})

test('adds rows when the document needs more than the sheet has', async () => {
  tabs = toTabs(published())
  rowCount = 5
  await rebuildPublic('program', 'public')
  expect(rowCount).toBeGreaterThan(100)
  expect(publicFile().weeks).toHaveLength(1)
})
