import { beforeEach, expect, test, vi } from 'vitest'
import { defaultWeek } from './default-week'
import { googleRequest } from './google'
import { sample } from './sample'
import { addImage, deleteRows, loadEntries, loadImages, loadWeek, NewerFormatError, PROGRAM, saveEntries, type Change } from './sheet-store'

vi.mock('./google', () => ({ googleRequest: vi.fn(), userName: () => Promise.resolve('Sister Clara Whitlock') }))

const SUNDAY = '2027-01-17'
const speaker = (id: string, v: number, name: string) => ({ id, v, kind: 'speaker', order: 7, name })
const ward = { id: 'ward', v: 1, formatVersion: 1, ...sample.ward }

/** A fake spreadsheet: the tabs' cells, and how many columns each has. */
let tabs: Record<string, string[][]>
let columns: number
let writes: number
/** Runs between a save's read and its write. */
let meanwhile: () => void

interface Value { userEnteredValue?: { stringValue: string } }
interface Request {
  updateCells?: { start: { sheetId: number, rowIndex: number, columnIndex: number }, rows: { values: Value[] }[] }
  appendCells?: { sheetId: number, rows: { values: Value[] }[] }
  appendDimension?: { length: number }
  deleteDimension?: { range: { sheetId: number, startIndex: number, endIndex: number } }
}

const toText = (value: Value | undefined) => value?.userEnteredValue?.stringValue ?? ''
const tabAt = (sheetId: number) => Object.values(tabs)[sheetId] ?? expect.fail('no such sheet')

function answer(url: string, _method?: string, body?: unknown): Promise<unknown> {
  if (url.includes('/values/Images:append')) {
    tabs.Images?.push(...(body as { values: string[][] }).values)
    return Promise.resolve({})
  }
  if (!url.endsWith(':batchUpdate')) {
    const ranges = new URL(url).searchParams.getAll('ranges')
    const toRow = (row: string[]) => ({ values: row.map(text => text ? { userEnteredValue: { stringValue: text } } : {}) })
    const sheets = Object.entries(tabs).flatMap(([title, cells], sheetId) => {
      // A whole tab, its key column (A:A), or one row (3:3).
      const data = ranges.flatMap((range) => {
        const [name, part = ''] = range.split('!')
        if (name !== title) return []
        if (part === 'A:A') return { rowData: cells.map(row => toRow(row.slice(0, 1))) }
        const row = Number(part.split(':')[0]) - 1
        return part ? { startRow: row, rowData: [toRow(cells[row] ?? [])] } : { rowData: cells.map(toRow) }
      })
      return data.length > 0 ? { properties: { sheetId, title, gridProperties: { columnCount: columns } }, data } : []
    })
    return Promise.resolve({ sheets })
  }
  meanwhile()
  writes++
  for (const { updateCells, appendCells, appendDimension, deleteDimension } of (body as { requests: Request[] }).requests) {
    if (appendDimension) columns += appendDimension.length
    if (deleteDimension) tabAt(deleteDimension.range.sheetId).splice(deleteDimension.range.startIndex, deleteDimension.range.endIndex - deleteDimension.range.startIndex)
    if (updateCells) {
      const { sheetId, rowIndex, columnIndex } = updateCells.start
      if (columnIndex >= columns) throw new Error('outside the sheet')
      const row = tabAt(sheetId)[rowIndex] ?? expect.fail('no such row')
      while (row.length < columnIndex) row.push('')
      row[columnIndex] = toText(updateCells.rows[0]?.values[0])
    }
    for (const { values } of appendCells?.rows ?? []) {
      if (values.length > columns) throw new Error('outside the sheet')
      tabAt(appendCells?.sheetId ?? 0).push(values.map(toText))
    }
  }
  return Promise.resolve({})
}

beforeEach(() => {
  tabs = {
    Weeks: [['2027-01-10', JSON.stringify(speaker('old', 1, 'Elder Jonah Reyes'))], [SUNDAY, JSON.stringify(speaker('k3f', 4, 'Miles Anders'))]],
    Config: [['ward', JSON.stringify(ward)]],
    Announcements: [],
    Images: [],
  }
  columns = 26
  writes = 0
  meanwhile = () => undefined
  vi.mocked(googleRequest).mockImplementation(answer)
})

/** In id order: the order in the sheet means nothing. */
const load = async () => (await loadEntries('file', PROGRAM)).Weeks.get(SUNDAY)?.sort((a, b) => a.id < b.id ? -1 : 1)
const save = (changes: Change[], ...weeks: NonNullable<Parameters<typeof saveEntries>[3]>) => saveEntries('file', PROGRAM, changes, weeks)
const change = (entry: { id: string, v: number }, loaded = entry.v): Change => ({ tab: 'Weeks', key: SUNDAY, id: entry.id, loaded, entry })
const removal = (id: string, loaded: number): Change => ({ tab: 'Weeks', key: SUNDAY, id, loaded })

test('saves an entry with its new version, the time and the name', async () => {
  const entry = { ...speaker('k3f', 4, 'Sister Joanna Reyes'), addedLater: true }
  const [result] = await save([change(entry)])
  expect(result).toMatchObject({ status: 'saved', entry: { v: 5 } })
  expect(await load()).toEqual([{ ...entry, v: 5, changedBy: 'Sister Clara Whitlock', changedAt: expect.stringMatching(/^20.*Z$/) as string }])
})

test('a changed version is a conflict, and the other changes are still saved', async () => {
  const results = await save([change(speaker('k3f', 3, 'Too late')), change(speaker('new', 0, 'Ward Choir'))])
  expect(results).toMatchObject([{ status: 'conflict', current: { v: 4, name: 'Miles Anders' } }, { status: 'saved' }])
  expect(await load()).toMatchObject([{ name: 'Miles Anders' }, { name: 'Ward Choir', v: 1 }])
  expect(writes).toBe(1)
})

test('an entry someone else removed is a conflict', async () => {
  await save([removal('k3f', 4)])
  expect(await save([change(speaker('k3f', 4, 'Too late'))])).toMatchObject([{ status: 'conflict', current: undefined }])
  expect(await load()).toEqual([])
})

test('a removed entry that is put back gets a newer version than before', async () => {
  await save([removal('k3f', 4)])
  await save([change(speaker('k3f', 4, 'Miles Anders'), 0)])
  expect(await load()).toMatchObject([{ v: 5 }])
})

test('finds a row that moved up after a cleanup', async () => {
  await load()
  tabs.Weeks?.shift()
  await save([change(speaker('k3f', 4, 'Sister Joanna Reyes'))])
  expect(tabs.Weeks).toHaveLength(1)
  expect(await load()).toMatchObject([{ name: 'Sister Joanna Reyes' }])
})

test('a cleanup deletes exactly the old rows, apart and as they are now, in one request', async () => {
  const row = (date: string) => [date, JSON.stringify(speaker(date, 1, 'Brother Eli Moss'))]
  tabs.Weeks = ['2026-01-04', '2021-06-27', '2025-12-28', '2021-06-27', '2020-01-05', '2026-01-04'].map(row)
  meanwhile = () => tabs.Weeks?.push(row('2021-01-03')) // a row added after the read goes below the others
  const before = (cutoff: string) => ([date = '']: string[]) => date < cutoff
  expect(await deleteRows('file', 'Weeks!A:A', before('2022-01-01'))).toEqual(['2021-06-27', '2021-06-27', '2020-01-05'])
  expect(tabs.Weeks.map(([date]) => date)).toEqual(['2026-01-04', '2025-12-28', '2026-01-04', '2021-01-03'])
  expect(writes).toBe(1)

  meanwhile = () => undefined
  await deleteRows('file', 'Weeks!A:A', before('2025-01-01'))
  expect(await deleteRows('file', 'Weeks!A:A', before('2025-01-01'))).toEqual([]) // nothing left to delete: no request
  expect(tabs.Weeks.map(([date]) => date)).toEqual(['2026-01-04', '2025-12-28', '2026-01-04'])
  expect(writes).toBe(2)
})

test('a cleanup can pick rows by their entries, and gives their keys', async () => {
  const notice = (id: string, until: string) => [id, JSON.stringify({ id, v: 1, until })]
  tabs.Announcements = [notice('a', '2026-01-01'), notice('b', '2027-03-01'), notice('c', '2026-01-01')]
  expect(await deleteRows('file', 'Announcements', ([, text = '']) => text.includes('2026-01-01'))).toEqual(['a', 'c'])
  expect(tabs.Announcements.map(([id]) => id)).toEqual(['b'])
  expect(writes).toBe(1)
})

test('a refresh reads only one Sunday\'s rows, and reads again if one moved', async () => {
  const reads = vi.mocked(googleRequest).mock.calls.length
  const refresh = async () => (await loadWeek('file', PROGRAM, SUNDAY)).Weeks
  expect(await refresh()).toEqual(new Map([['2027-01-10', []], [SUNDAY, [speaker('k3f', 4, 'Miles Anders')]]]))
  await refresh()
  expect(vi.mocked(googleRequest).mock.calls.length - reads).toBe(3) // the first time, to find the row

  tabs.Weeks?.shift() // a cleanup
  tabs.Weeks?.unshift([SUNDAY, JSON.stringify(speaker('k3f', 5, 'Sister Joanna Reyes'))]) // a second row, the newer copy
  expect((await refresh()).get(SUNDAY)).toEqual([speaker('k3f', 5, 'Sister Joanna Reyes')])
  expect(vi.mocked(googleRequest).mock.calls.length - reads).toBe(5)
})

test('two people add an entry after loading the same week', async () => {
  await save([change(speaker('a', 0, 'A'))])
  await save([change(speaker('b', 0, 'B')), change(speaker('c', 0, 'C'))])
  expect((await load())?.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'k3f'])
})

test('two people start the same week at the same moment', async () => {
  tabs.Weeks = []
  const week = { date: SUNDAY, entries: defaultWeek('regular') }
  meanwhile = () => {
    tabs.Weeks?.push([SUNDAY, ...week.entries.map(entry => JSON.stringify({ ...entry, v: entry.id === 'speaker2' ? 2 : 1, ...entry.id === 'speaker2' && { name: 'Theirs' } }))])
    meanwhile = () => undefined
  }
  await save([change(speaker('speaker1', 0, 'Mine'))], week)
  expect(tabs.Weeks).toHaveLength(2)
  const entries = await load()
  expect(entries).toHaveLength(week.entries.length)
  expect(entries).toContainEqual(expect.objectContaining({ id: 'speaker2', name: 'Theirs' }))

  // Removing it blanks it in both rows, and an edit leaves one version on top.
  await save([removal('speaker2', 2)])
  expect((await load())?.some(({ id }) => id === 'speaker2')).toBe(false)
})

test('of two copies with the same version, loading and saving use the same one', async () => {
  tabs.Weeks = ['First', 'Last'].map(name => [SUNDAY, JSON.stringify(speaker('k3f', 1, name))])
  const loaded = await load()
  const [result] = await save([removal('k3f', 9)])
  expect(result).toMatchObject({ status: 'conflict', current: loaded?.[0] })
})

test('the first save of a week writes its default list, without what was removed', async () => {
  tabs.Weeks = []
  const week = { date: SUNDAY, entries: defaultWeek('regular') }
  const results = await save([change(speaker('speaker1', 0, 'Sister Joanna Reyes')), removal('musicalNumber', 0)], week)
  const entries = await load()
  expect(entries?.map(({ id }) => id).sort()).toEqual(week.entries.map(({ id }) => id).filter(id => id !== 'musicalNumber').sort())
  expect(entries?.every(entry => entry.v === 1)).toBe(true)
  expect(results).toHaveLength(week.entries.length)

  // Someone else has started the week since, so only the change is saved.
  expect(await save([change(speaker('late', 0, 'Late'))], week)).toHaveLength(1)
})

test('reuses an empty cell, and widens a full sheet', async () => {
  columns = 3
  tabs.Weeks = [[SUNDAY, '', JSON.stringify(speaker('k3f', 4, 'Miles Anders'))]]
  await save([change(speaker('a', 0, 'A')), change(speaker('b', 0, 'B'))])
  expect(tabs.Weeks[0]?.map(text => text && text !== SUNDAY ? (JSON.parse(text) as { id: string }).id : '')).toEqual(['', 'a', 'k3f', 'b'])
  expect(columns).toBe(4)
})

test('other tabs have one entry in each row', async () => {
  const announcement = { id: 'a1', v: 0, section: 'events', text: '=Temple night', from: SUNDAY }
  await save([{ tab: 'Announcements', key: 'a1', id: 'a1', loaded: 0, entry: announcement }])
  await save([{ tab: 'Config', key: 'ward', id: 'ward', loaded: 1, entry: ward }])
  const loaded = await loadEntries('file', PROGRAM)
  expect(loaded.Announcements.get('a1')).toMatchObject([{ v: 1, text: '=Temple night' }])
  expect(loaded.Config.get('ward')).toMatchObject([{ v: 2 }])
})

test('refuses to load or save data from a newer format', async () => {
  tabs.Config = [['ward', JSON.stringify({ ...ward, formatVersion: 2 })]]
  await expect(load()).rejects.toThrow(NewerFormatError)
  await expect(save([change(speaker('k3f', 4, 'A'))])).rejects.toThrow(NewerFormatError)
  expect(writes).toBe(0)
})

test('an entry that is too long is not saved, and the others are', async () => {
  const results = await save([change(speaker('k3f', 4, 'x'.repeat(30_000))), change(speaker('a', 0, 'A'))])
  expect(results.map(({ status }) => status)).toEqual(['tooLong', 'saved'])
  expect(await load()).toMatchObject([{ id: 'a' }, { id: 'k3f', v: 4 }])
})

test('an entry that could not be read back is never written', async () => {
  await expect(save([change(Object.assign(speaker('k3f', 4, 'A'), { order: Number.NaN }))])).rejects.toThrow()
  expect(writes).toBe(0)
})

test('an image is split across cells and joined again', async () => {
  const data = `data:image/webp;base64,${'A'.repeat(70_000)}`
  const id = await addImage('file', { data })
  expect(tabs.Images?.[0]?.map(cell => cell.length)).toEqual([id.length, 30_000, 30_000, 10_023])
  expect(await loadImages('file')).toEqual([{ id, data }])
})

test('a linked picture keeps its address, page and credit in a cell each', async () => {
  const image = {
    data: 'https://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default',
    page: 'https://www.churchofjesuschrist.org/media/image/an-example-picture',
    credit: 'An Example Picture, by A. Painter',
  }
  const id = await addImage('file', image)
  expect(tabs.Images?.[0]).toEqual([id, image.data, image.page, image.credit])
  expect(await loadImages('file')).toEqual([{ id, ...image }])
})
