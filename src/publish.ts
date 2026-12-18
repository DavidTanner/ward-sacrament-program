// Publishes a week and rebuilds the Public file. The rules are in "Public file" in docs/storage.md.
import * as v from 'valibot'
import { todayIn } from './dates'
import { startingWeek } from './default-week'
import { config, toDocument, toPublicFile, type Program } from './draft'
import { googleRequest } from './google'
import { toPublicCells } from './public-codec'
import { Snapshot } from './schema'
import { loadEntries, NewerFormatError, PROGRAM, saveEntries } from './sheet-store'

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets'

/** Shown to the editor as it is. */
class PublishError extends Error {}

const Grid = v.object({
  sheets: v.tuple([v.object({ properties: v.object({ sheetId: v.optional(v.number(), 0), gridProperties: v.object({ rowCount: v.number() }) }) })]),
})

/**
 * Publishes the week as the sheet has it, so call it only once the edits are saved. Then rebuilds the Public file.
 * Gives what was published, or why it wasn't.
 */
export async function publishWeek(programId: string, publicId: string | undefined, date: string): Promise<Snapshot | string> {
  try {
    return await publish(programId, publicId, date)
  }
  catch (error) {
    return whyNot(error)
  }
}

/** For the editor, after "Not published." or "Saved, but not on the public page yet." */
export function whyNot(error: unknown): string {
  console.error(error)
  if (error instanceof PublishError) return error.message
  if (error instanceof NewerFormatError) return 'Reload the page to get the newest version of this app.'
  return 'Check your internet connection and try again.'
}

async function publish(programId: string, publicId: string | undefined, date: string): Promise<Snapshot> {
  const program = await readProgram(programId)
  const saved = program.Weeks.get(date)
  const entries = saved ?? startingWeek(date)
  const snapshot = v.parse(Snapshot, toDocument(program, date, entries).weeks[0])
  const loaded = entries.find(entry => entry.kind === 'published')?.v ?? 0
  const entry = { id: 'published', v: loaded, kind: 'published', snapshot }
  // A week nobody has edited yet is saved with its default list, as autosave would.
  const [result] = await saveEntries(programId, PROGRAM, [{ tab: 'Weeks', key: date, id: 'published', loaded, entry }], saved ? [] : [{ date, entries }])
  if (result?.status === 'conflict') throw new PublishError('Someone else published this week at the same moment. Publish it again.')
  if (result?.status === 'tooLong') throw new PublishError('This week is too long to publish. Shorten its announcements or other text.')
  await rebuildPublic(programId, publicId)
  return snapshot
}

/** Writes the Public file again from the saved settings and published weeks, read from the sheet now. */
// shortcut: two rebuilds within about a second can leave out the newer publish, or, if one of them added rows, leave the
// other's tail below its own and break the file, until the next rebuild. Add locks if wards run into this.
export async function rebuildPublic(programId: string, publicId: string | undefined): Promise<void> {
  if (publicId === undefined) throw new PublishError('You can’t open the ward’s Public file. Open the link from your invitation again, and choose all the files.')
  const program = await readProgram(programId)
  const ward = config(program, 'ward')
  if (!ward) throw new Error('The file has no ward')
  const document = toPublicFile(program, todayIn(ward.timeZone, new Date()))

  // Right before writing: someone else may have just added rows.
  const [{ properties }] = v.parse(Grid, await googleRequest(`${SHEETS}/${publicId}?fields=sheets.properties(sheetId,gridProperties.rowCount)`)).sheets
  const { sheetId, gridProperties: { rowCount } } = properties
  const cells = toPublicCells(document, rowCount)
  await googleRequest(`${SHEETS}/${publicId}:batchUpdate`, 'POST', { requests: [
    ...cells.length > rowCount ? [{ appendDimension: { sheetId, dimension: 'ROWS', length: cells.length - rowCount } }] : [],
    { updateCells: {
      start: { sheetId, rowIndex: 0, columnIndex: 0 },
      fields: 'userEnteredValue',
      rows: cells.map(cell => ({ values: [{ userEnteredValue: { stringValue: cell } }] })),
    } },
  ] })
}

async function readProgram(programId: string): Promise<Program> {
  // shortcut: no images until todo 30 adds them, so a cover chosen in the sheet isn't published yet.
  return { ...await loadEntries(programId, PROGRAM), images: [] }
}
