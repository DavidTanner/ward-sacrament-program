import { expect, test } from 'vitest'
import { readPublicCsv, toPublicCells } from './public-codec'
import { sample } from './sample'
import type { PublicDocument } from './schema'

/** What we expect Google's export to give for column A. Half of a surrogate pair turns into U+FFFD. */
function toCsv(cells: string[]): string {
  return cells
    .map(cell => cell.toWellFormed())
    .map(cell => /[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)
    .join('\r\n')
}

function withCaption(coverCaption: string): PublicDocument {
  return { ...sample, display: { ...sample.display, coverCaption } }
}

const captionStart = '  "coverCaption": "'.length

/** Puts `text` so that its second character is the first one past the 30,000 limit of its line. */
function acrossBoundary(text: string): PublicDocument {
  return withCaption('x'.repeat(29_999 - captionStart) + text + 'x'.repeat(40_000))
}

test.each([
  'quotes " "" \\" and, commas,',
  'line breaks \n \r\n \r and \t',
  'separators \u2028 \u2029 \u0085 \v \f',
  'Zoë 👩‍👩‍👧 \uD83D alone',
  '"',
  '""',
  '\\',
  '',
])('text survives the round trip: %j', (text) => {
  expect(readPublicCsv(toCsv(toPublicCells(withCaption(text), 0)))).toEqual(withCaption(text))
})

test.each(['🎵', '""', '",', ',"', '  ', '==', '\'\'', '\n', '\\"', '\u2028\u2028', '12'])('a chunk boundary inside %j', (text) => {
  const document = acrossBoundary(text)
  const cells = toPublicCells(document, 0)
  expect(cells.length).toBe(toPublicCells(sample, 0).length + 2)
  expect(cells.every(cell => cell.length <= 30_000 && cell.isWellFormed())).toBe(true)
  expect(readPublicCsv(toCsv(cells))).toEqual(document)
})

test('each element has its own cell', () => {
  expect(toPublicCells(sample, 0)).toContain('     "name": "Sister Joanna Reyes",')
})

test('a chunk that needs no quotes', () => {
  const document = acrossBoundary('x'.repeat(60_000))
  const csv = toCsv(toPublicCells(document, 0))
  expect(csv).toMatch(/^x+\r$/m)
  expect(readPublicCsv(csv)).toEqual(document)
  expect(readPublicCsv(csv.replaceAll('\r\n', '\n'))).toEqual(document)
})

test('a short document replaces a longer one', () => {
  const sheet = toPublicCells(acrossBoundary(''), 0)
  const cells = toPublicCells(sample, sheet.length)
  expect(cells.slice(-3)).toEqual(['}', '', ''])
  sheet.splice(0, cells.length, ...cells)
  expect(readPublicCsv(toCsv(sheet))).toEqual(sample)
  expect(readPublicCsv(`${toCsv(sheet)}\r\n`)).toEqual(sample)
})

test('only public fields are written', () => {
  const entry = { ...sample, hiddenNames: ['Sister Clara Whitlock'], ward: { ...sample.ward, changedBy: 'Brother Theo Vance' } }
  expect(toPublicCells(entry, 0)).toEqual(toPublicCells(sample, 0))
})

test('a bad document is not written', () => {
  expect(() => toPublicCells({ ...sample, ward: { ...sample.ward, timeZone: 'America/Nowhere' } }, 0)).toThrow()
})

test.each(['', '\r\n', '\r\n\r\n', '""\n'])('nothing is published yet: %j', (csv) => {
  expect(readPublicCsv(csv)).toBe('empty')
})

test('a newer format is reported, even if the rest changed', () => {
  expect(readPublicCsv(toCsv(['{"formatVersion":2,"weeks":"changed"}']))).toBe('newer')
})

test.each([
  ['a missing end', toCsv(toPublicCells(sample, 0).slice(0, -1))],
  ['a web page', '<!DOCTYPE html><html></html>'],
  ['not a document', 'null'],
  ['a bad value', toCsv([JSON.stringify({ ...sample, images: [{ id: 'x', data: 'https://example.com/a.jpg' }] })])],
])('broken data throws: %s', (_name, csv) => {
  expect(() => readPublicCsv(csv)).toThrow()
})
