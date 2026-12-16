import { expect, test } from 'vitest'
import { startingWeek } from './default-week'
import { sampleProgram } from './demo/sample-program'
import { findMissing, toDocument, type Program } from './draft'
import type { WeekEntry } from './entries'
import { chooseLabels } from './labels'
import { sample } from './sample'

const SUNDAY = '2027-01-17'
const labels = chooseLabels({}, {})
const entriesOf = (program: Program) => program.Weeks.get(SUNDAY) ?? expect.fail('no such week')
const weekOf = (program: Program, entries = entriesOf(program)) => toDocument(program, SUNDAY, entries).weeks[0]
const officer = (id: 'presiding' | 'chorister', name: string): WeekEntry => ({ id, v: 1, kind: 'officer', name })

test('the entries make the published document, without who changed them', () => {
  const program = sampleProgram()
  const document = toDocument(program, SUNDAY, entriesOf(program))
  expect(document).toEqual(sample)
  expect(JSON.stringify(document)).not.toMatch(/changedBy|changedAt|"v"|"order"/)
})

test('items are in their own order, whatever their place in the sheet', () => {
  const program = sampleProgram()
  expect(weekOf(program, entriesOf(program).toReversed())?.items).toEqual(sample.weeks[0]?.items)
})

test('the chorister is the usual one, another one, or nobody', () => {
  const program = sampleProgram()
  const entries = entriesOf(program)
  expect(weekOf(program)?.officers.chorister).toBe('Sister Lena Marsh')
  expect(weekOf(program, [...entries, officer('chorister', 'Sister Ida Bloom')])?.officers.chorister).toBe('Sister Ida Bloom')
  const nobody = [...entries, officer('chorister', '')]
  expect(weekOf(program, nobody)?.officers.chorister).toBe('')
  expect(findMissing(program, nobody, labels)).toEqual([{ id: 'closingPrayer', title: 'Closing Prayer' }])
  program.Config.delete('officers')
  expect(findMissing(program, entries, labels).map(({ id }) => id)).toEqual(['chorister', 'accompanist', 'closingPrayer'])
})

test('a ward that has chosen nothing yet still gets a program', () => {
  const program = sampleProgram()
  program.Config = new Map([['ward', program.Config.get('ward') ?? []]])
  program.Announcements.clear()
  const entries = startingWeek('2027-01-24')
  expect(toDocument(program, '2027-01-24', entries)).toMatchObject({ contacts: [], weeks: [{ type: 'regular', sections: [], theme: { preset: 'classic' } }] })
  expect(findMissing(program, entries, labels).map(({ title }) => title)).toEqual([
    'Presiding',
    'Conducting',
    'Chorister',
    'Accompanist',
    'Opening Hymn',
    'Opening Prayer',
    'Sacrament Hymn',
    'Youth Speaker',
    'Speaker',
    'Musical Number',
    'Speaker',
    'Closing Hymn',
    'Closing Prayer',
  ])
})

test('what a Sunday starts as', () => {
  const start = (date: string) => startingWeek(date).find(({ kind }) => kind === 'week')
  expect(start('2027-02-07')).toMatchObject({ type: 'fast' })
  expect(start('2027-02-14')).toMatchObject({ type: 'regular' })
  expect(start('2027-04-04')).toMatchObject({ type: 'noMeeting', reason: 'generalConference' })
  expect(start('2027-10-03')).toMatchObject({ type: 'noMeeting', reason: 'generalConference' })
  expect(findMissing(sampleProgram(), startingWeek('2027-04-04'), labels)).toEqual([])
})
