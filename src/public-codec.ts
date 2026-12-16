// Turns the Public document into the cells of column A, and the sheet's CSV export back into the document.
import * as v from 'valibot'
import { isNewerFormat, PublicDocument } from './schema'

/**
 * The cells to write in one request, top to bottom. `oldRows` is how many rows the sheet uses now:
 * rows the new document doesn't need are blank. Throws if the document isn't valid.
 */
export function toPublicCells(document: PublicDocument, oldRows: number): string[] {
  const json = JSON.stringify(v.parse(PublicDocument, document)) // drops fields that aren't public
  // At most 30,000 characters each, and none ends with the first half of an emoji.
  const cells: string[] = json.match(/[^]{0,29999}[^\uD800-\uDBFF]/g) ?? []
  while (cells.length < oldRows) cells.push('')
  return cells
}

/** `empty` is a sheet nothing was published to yet. `newer` needs a newer app: reload. Throws if the data is broken. */
export function readPublicCsv(csv: string): PublicDocument | 'empty' | 'newer' {
  // JSON has no \r or \n, so each line is one cell. Other line separators, such as U+2028, can be inside a cell.
  const json = csv.split(/\r?\n/).map(line => line.replace(/^"|"$/g, '').replaceAll('""', '"')).join('')
  if (json === '') return 'empty'
  const data: unknown = JSON.parse(json)
  return isNewerFormat(data) ? 'newer' : v.parse(PublicDocument, data)
}
