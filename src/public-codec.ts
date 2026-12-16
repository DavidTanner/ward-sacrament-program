// Turns the Public document into the cells of column A, and the sheet's CSV export back into the document.
import * as v from 'valibot'
import { isNewerFormat, PublicDocument } from './schema'

/**
 * The cells to write in one request, top to bottom. `sheetRows` is how many rows the sheet has, used or not:
 * rows the document doesn't need are blank. Throws if the document isn't valid.
 */
export function toPublicCells(document: PublicDocument, sheetRows: number): string[] {
  const json = JSON.stringify(v.parse(PublicDocument, document), null, 1) // drops fields that aren't public
  // One cell per line. A line over 30,000 characters is split, but never inside an emoji.
  const cells: string[] = json.match(/[^\n]{0,29999}[^\n\uD800-\uDBFF]/g) ?? []
  while (cells.length < sheetRows) cells.push('')
  return cells
}

/** `empty` is a sheet nothing was published to yet. `newer` needs a newer app: reload. Throws if the data is broken. */
export function readPublicCsv(csv: string): PublicDocument | 'empty' | 'newer' {
  // No cell has \r or \n inside, so each line is one cell. Other line separators, such as U+2028, can be inside a cell.
  const json = csv.split(/\r?\n/).map(line => line.replace(/^"|"$/g, '').replaceAll('""', '"')).join('')
  if (json === '') return 'empty'
  const data: unknown = JSON.parse(json)
  return isNewerFormat(data) ? 'newer' : v.parse(PublicDocument, data)
}
