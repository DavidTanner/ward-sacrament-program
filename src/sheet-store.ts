// Reads and saves the entries of the Program and Bishopric files. The layout and the rules are in docs/storage.md.
import * as v from 'valibot'
import { Announcement, ConductingEntry, ConfigEntry, readEntry, Script, ScriptSets, WeekEntry } from './entries'
import { googleRequest, userName } from './google'
import { Image, isNewerFormat } from './schema'

export interface Entry { id: string, v: number, changedAt?: string | undefined, changedBy?: string | undefined }
export type Tabs = Record<string, v.GenericSchema<Entry>>

/** What each tab holds. */
export const PROGRAM = { Weeks: WeekEntry, Config: ConfigEntry, Announcements: Announcement }
export const BISHOPRIC = { Weeks: ConductingEntry, Config: ScriptSets, Scripts: Script }

/** Excel backups cut off cells at 32,767 characters. */
const MAX_CELL = 30_000

/** The file was saved by a newer version of the app. Saving could damage it, so the page has to be reloaded. */
export class NewerFormatError extends Error {}

/** The entries of each tab by row key, such as `2026-12-20`. Throws if one is broken. */
export async function loadEntries<T extends Tabs>(fileId: string, tabs: T) {
  return toEntries(await readSheets(fileId, Object.keys(tabs)), tabs)
}

/** The rows of each Sunday at its last refresh, by file and Sunday, so the next refresh reads only those. */
const weekRows = new Map<string, string>()

/**
 * As `loadEntries`, but of the Weeks tab only the rows of `date`. The same request reads the key column, to check that
 * they are still those rows. If one moved, or the Sunday has a new row, it reads again.
 */
export async function loadWeek<T extends Tabs>(fileId: string, tabs: T, date: string) {
  const others = Object.keys(tabs).filter(title => title !== 'Weeks')
  const place = `${fileId} ${date}`
  // Twice is enough unless a row moves between two reads a second apart.
  for (let tries = 0; tries < 3; tries++) {
    const rows = weekRows.get(place) ?? ''
    const ranges = rows.split(' ').filter(Boolean).map(row => `Weeks!${row}:${row}`)
    const sheets = await readSheets(fileId, [...others, 'Weeks!A:A', ...ranges])
    const found = getSheet(sheets, 'Weeks').cells.flatMap(([key], row) => key === date ? String(row + 1) : []).join(' ')
    if (found === rows) return toEntries(sheets, tabs)
    weekRows.set(place, found)
  }
  throw new Error(`The rows of ${date} keep moving`)
}

function toEntries<T extends Tabs>(sheets: Map<string, Sheet>, tabs: T) {
  return Object.fromEntries(Object.entries(tabs).map(([title, schema]) => {
    const rows = new Map<string, Entry[]>()
    const { cells } = getSheet(sheets, title)
    for (const [key] of cells) {
      if (!key || rows.has(key)) continue
      // The newest is the one that stays in the map.
      const byId = new Map(byVersion(findCells(cells, key)).map(cell => [cell.id, cell.text]))
      rows.set(key, [...byId.values()].map(text => readEntry(schema, text)))
    }
    return [title, rows]
  })) as { [Title in keyof T]: Map<string, v.InferInput<T[Title]>[]> }
}

/**
 * Deletes the rows of `range`, such as `Weeks!A:A`, that `isOld` picks from their cells, key first, and gives their keys.
 * Reads the rows again first, because they may have moved or changed since the page loaded, then deletes from the bottom
 * up in one request, so each deletion leaves the rows above it in place.
 */
// shortcut: two cleanups confirmed within about a second would both delete by the same row numbers, and an entry saved in
// that second can be deleted with its row. Add locks if wards run into this.
export async function deleteRows(fileId: string, range: string, isOld: (cells: string[]) => boolean): Promise<string[]> {
  const { sheetId, cells } = getSheet(await readSheets(fileId, [range]), range.split('!')[0] ?? range)
  const rows = cells.flatMap((row, index) => row[0] && isOld(row) ? { key: row[0], index } : [])
  const requests = rows.map(({ index }) => ({ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: index, endIndex: index + 1 } } })).reverse()
  if (requests.length > 0) await googleRequest(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}:batchUpdate`, 'POST', { requests })
  return rows.map(({ key }) => key)
}

/** Every image in the Images tab: an upload joined from its cells, or a link, its page and its credit. Throws if one is broken. */
// shortcut: reads images that were replaced too. Delete unused ones in a cleanup if the tab grows.
export async function loadImages(fileId: string): Promise<Image[]> {
  const { cells } = getSheet(await readSheets(fileId, ['Images']), 'Images')
  return cells.flatMap(([id, ...parts]) => {
    if (!id) return []
    const [data = '', page, credit] = parts
    return v.parse(Image, data.startsWith('data:') ? { id, data: parts.join('') } : { id, data, page, credit })
  })
}

/** Adds an image in a row of its own and gives its new id: an upload split into cells, or a link, its page and its credit. An image is never changed. */
export async function addImage(fileId: string, image: Omit<Image, 'id'>): Promise<string> {
  const id = crypto.randomUUID()
  const { data, page = '', credit = '' } = v.parse(Image, { id, ...image })
  const parts = data.startsWith('data:')
    ? Array.from({ length: Math.ceil(data.length / MAX_CELL) }, (_, index) => data.slice(index * MAX_CELL, (index + 1) * MAX_CELL))
    : [data, page, credit]
  // RAW, so nothing in the text is taken for a formula. Google adds the row below whatever is there by then.
  await googleRequest(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values/Images:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, 'POST', { values: [[id, ...parts]] })
  return id
}

export interface Change {
  tab: string
  /** The row: a Sunday in a Weeks tab, otherwise the entry's id. */
  key: string
  id: string
  /** The version the page believes is in the sheet. 0 is none. */
  loaded: number
  /** Nothing removes the entry. To undo a removal, `loaded` is 0 and the entry still has its old version. */
  entry?: Entry
}

export type Result = { change: Change } & (
  | { status: 'saved', entry: Entry | undefined }
  /** Someone else changed it first. `current` is what is in the sheet now, or nothing if they removed it. */
  | { status: 'conflict', current: Entry | undefined }
  | { status: 'tooLong' }
)

/**
 * Saves all changes that don't conflict, in one request. `weeks` are Sundays that weren't in the sheet when the page loaded:
 * the whole default list is saved with the first change, unless someone else has done that since.
 */
// shortcut: two people can both pass the check within about a second. If they changed the same entry, or each added one to
// the same week, the later save wins. A cleanup in that second can move the row. Add locks if wards run into this.
export async function saveEntries(fileId: string, tabs: Tabs, changes: Change[], weeks: { date: string, entries: Entry[] }[] = []): Promise<Result[]> {
  const changed = { changedAt: new Date().toISOString(), changedBy: await userName() }
  const sheets = await readSheets(fileId, changes.map(({ tab }) => tab))
  const all = [...changes]
  for (const { date, entries } of weeks) {
    if (getSheet(sheets, 'Weeks').cells.some(([key]) => key === date)) continue
    const ids = new Set(changes.filter(({ tab, key }) => tab === 'Weeks' && key === date).map(({ id }) => id))
    all.push(...entries.filter(({ id }) => !ids.has(id)).map(entry => ({ tab: 'Weeks', key: date, id: entry.id, loaded: 0, entry })))
  }

  const updates: object[] = []
  const results = all.map((change): Result => {
    const { tab, key, id, loaded } = change
    const schema = tabs[tab]
    if (!schema) throw new Error(`Unknown tab ${tab}`)
    const sheet = getSheet(sheets, tab)
    const places = findCells(sheet.cells, key, id)
    const current = byVersion(places).at(-1)
    if ((current?.v ?? 0) !== loaded) return { change, status: 'conflict', current: current && readEntry(schema, current.text) }

    if (!change.entry) {
      // Also from a second row for the same Sunday, or it would come back.
      for (const place of places) updates.push(setCell(sheet, place.row, place.column, ''))
      return { change, status: 'saved', entry: undefined }
    }
    const entry = { ...change.entry, ...changed, v: change.entry.v + 1 }
    v.assert(schema, entry)
    const text = JSON.stringify(entry)
    if (text.length > MAX_CELL) return { change, status: 'tooLong' }

    const row = current?.row ?? sheet.cells.findIndex(cells => cells[0] === key)
    const cells = sheet.cells[row]
    if (cells) {
      const empty = cells.indexOf('', 1)
      updates.push(setCell(sheet, row, current?.column ?? (empty < 0 ? cells.length : empty), text))
    }
    else {
      const added = sheet.added.get(key) ?? [key]
      added.push(text)
      sheet.added.set(key, added)
    }
    return { change, status: 'saved', entry }
  })

  // Google adds new rows below whatever is there by then, so two people can't write over each other's.
  const rows = [...sheets.values()].flatMap(({ sheetId, added }) => added.size === 0
    ? []
    : { appendCells: { sheetId, fields: 'userEnteredValue', rows: [...added.values()].map(cells => ({ values: cells.map(toCell) })) } })
  const requests = [...[...sheets.values()].flatMap(addColumns), ...updates, ...rows]
  if (requests.length > 0) await googleRequest(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}:batchUpdate`, 'POST', { requests })
  return results
}

interface Sheet {
  sheetId: number
  columns: number
  /** By row, then column. Column A is the key. An empty cell is ''. */
  cells: string[][]
  /** New rows, by key. */
  added: Map<string, string[]>
}

const Answer = v.object({
  sheets: v.array(v.object({
    properties: v.object({
      sheetId: v.optional(v.number(), 0),
      title: v.string(),
      gridProperties: v.object({ columnCount: v.number() }),
    }),
    data: v.optional(v.array(v.object({
      startRow: v.optional(v.number(), 0),
      rowData: v.optional(v.array(v.object({
        values: v.optional(v.array(v.object({
          userEnteredValue: v.optional(v.object({ stringValue: v.optional(v.string(), '') }), {}),
        })), []),
      })), []),
    })), []),
  })),
})

/** Whole tabs, or ranges such as `Weeks!A:A`. Config is always read too: its `ward` entry has the format version. */
async function readSheets(fileId: string, titles: string[]): Promise<Map<string, Sheet>> {
  const ranges = [...new Set([...titles, 'Config'])].map(title => `ranges=${title}`).join('&')
  const fields = 'sheets(properties(sheetId,title,gridProperties.columnCount),data(startRow,rowData.values.userEnteredValue.stringValue))'
  const answer = v.parse(Answer, await googleRequest(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}?${ranges}&fields=${fields}`))
  const sheets = new Map(answer.sheets.map(({ properties, data }) => {
    // A tab's ranges in one grid, such as its key column and a few whole rows. A whole row has more cells than its key.
    const cells: string[][] = []
    for (const { startRow, rowData } of data) {
      for (const [index, { values }] of rowData.entries()) {
        const row = values.map(({ userEnteredValue }) => userEnteredValue.stringValue)
        if (row.length >= (cells[startRow + index]?.length ?? 0)) cells[startRow + index] = row
      }
    }
    return [properties.title, {
      sheetId: properties.sheetId,
      columns: properties.gridProperties.columnCount,
      cells,
      added: new Map<string, string[]>(),
    }]
  }))
  const ward = getSheet(sheets, 'Config').cells.find(([key]) => key === 'ward')?.find((cell, column) => column > 0 && cell)
  if (ward && isNewerFormat(JSON.parse(ward))) throw new NewerFormatError('This ward was saved by a newer version of the app')
  return sheets
}

function getSheet(sheets: Map<string, Sheet>, title: string): Sheet {
  const sheet = sheets.get(title)
  if (!sheet) throw new Error(`The file has no tab ${title}`)
  return sheet
}

interface Cell { row: number, column: number, id: string, v: number, text: string }

const Saved = v.object({ id: v.string(), v: v.number() })

/** The cells with an entry in the rows for `key`, or only those with the entry `id`. A Sunday can have two rows. */
function findCells(cells: string[][], key: string, id?: string): Cell[] {
  return cells.flatMap((texts, row) => texts[0] !== key
    ? []
    : texts.flatMap((text, column) => {
        if (column === 0 || !text) return []
        const entry = v.parse(Saved, JSON.parse(text))
        return id === undefined || entry.id === id ? { row, column, text, ...entry } : []
      }))
}

/** Newest last. Of two with the same version, the one lower in the sheet counts as newer. */
function byVersion(cells: Cell[]): Cell[] {
  return cells.toSorted((a, b) => a.v - b.v)
}

/** Also sets it in `sheet`, so the next change in the same save sees it. */
function setCell(sheet: Sheet, row: number, column: number, text: string): object {
  const cells = sheet.cells[row] ?? []
  cells[column] = text
  return { updateCells: { start: { sheetId: sheet.sheetId, rowIndex: row, columnIndex: column }, fields: 'userEnteredValue', rows: [{ values: [toCell(text)] }] } }
}

function toCell(text: string): object {
  return text ? { userEnteredValue: { stringValue: text } } : {}
}

/** A new sheet has 26 columns, and a long program needs more. */
function addColumns({ sheetId, columns, cells, added }: Sheet): object[] {
  const missing = Math.max(0, ...[...cells, ...added.values()].map(row => row.length)) - columns
  return missing > 0 ? [{ appendDimension: { sheetId, dimension: 'COLUMNS', length: missing } }] : []
}
