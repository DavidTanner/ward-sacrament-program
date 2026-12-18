// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'
import { keepCopy, readCopy } from './device-copy'

const SUNDAY = '2027-01-17'
/** Monday morning in Denver, where the made-up ward is. */
const MONDAY = new Date('2027-01-18T16:00:00Z')

afterEach(() => {
  localStorage.clear()
})

function keep() {
  const bishopric = sampleBishopric()
  bishopric.Weeks.set('2027-01-24', [{ id: 'welcome', v: 0, order: 0.4, kind: 'welcome' }]) // not in the sheet yet
  const files = { program: 'program', bishopric: 'bishopric' }
  keepCopy('maple-hollow', { savedAt: 0, files, program: sampleProgram(), bishopric }, new Date('2027-01-17T16:00:00Z'))
}

test('a Sunday\'s copy is deleted the first time the page opens after it', () => {
  keep()
  // Still Sunday night in Denver.
  expect(readCopy('maple-hollow', new Date('2027-01-18T06:00:00Z'))?.bishopric.Weeks.has(SUNDAY)).toBe(true)
  readCopy('maple-hollow', MONDAY)
  const copy = readCopy('maple-hollow', new Date('2027-01-18T06:00:00Z')) // from what is stored now
  expect([...copy?.program.Weeks.keys() ?? [], ...copy?.bishopric.Weeks.keys() ?? []]).toEqual([])
  expect(copy?.bishopric.Scripts.size).toBe(sampleBishopric().Scripts.size)
})

test('a Sunday with edits that aren\'t saved yet stays', () => {
  keep()
  localStorage.setItem(`unsaved bishopric ${JSON.stringify(['Weeks', SUNDAY, 'r1'])}`, '{}')
  const copy = readCopy('maple-hollow', MONDAY)
  expect(copy?.bishopric.Weeks.get(SUNDAY)).toEqual(sampleBishopric().Weeks.get(SUNDAY))
  expect(copy?.program.Weeks.has(SUNDAY)).toBe(true)
})
