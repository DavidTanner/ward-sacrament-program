import { expect, test } from 'vitest'
import { startingWeek } from './default-week'
import { sampleProgram } from './demo/sample-program'
import { findMissing, seasonFor, toDocument, toPublicFile, type Program } from './draft'
import type { Season, WeekEntry } from './entries'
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
  expect(start('2027-03-07')).toMatchObject({ type: 'fast' })
  expect(start('2027-04-04')).toMatchObject({ type: 'noMeeting', reason: 'generalConference' })
  expect(start('2027-10-03')).toMatchObject({ type: 'noMeeting', reason: 'generalConference' })
  expect(findMissing(sampleProgram(), startingWeek('2027-04-04'), labels)).toEqual([])
})

const look = (id: string, from: string, to: string, yearly = true, easter?: boolean): Season =>
  ({ id, name: id, from, to, yearly, ...easter ? { easter } : {}, theme: { ...sample.weeks[0]?.theme ?? expect.fail('no theme'), accent: '#aa0000', cover: id } })

test.each([
  ['the shorter of two overlapping looks', '2026-12-20', 'christmas'],
  ['a yearly look in another year', '2031-12-21', 'christmas'],
  ['a look across New Year, before it', '2026-12-27', 'winter'],
  ['a look across New Year, after it', '2027-01-03', 'winter'],
  ['a look for one year only, that year', '2027-07-04', 'reunion'],
  ['a look for one year only, another year', '2028-07-02', undefined],
  ['Easter over a longer look', '2027-03-28', 'easter'],
  ['Easter in another year', '2028-04-16', 'easter'],
  ['no look', '2027-09-05', undefined],
])('%s', (_, date, id) => {
  const seasons = [
    look('winter', '2026-11-15', '2027-02-15'),
    look('christmas', '2026-12-01', '2026-12-25'),
    look('reunion', '2027-07-01', '2027-07-10', false),
    look('spring', '2027-03-01', '2027-04-30'),
    look('easter', '2026-01-01', '2026-01-01', true, true),
  ]
  expect(seasonFor(seasons, date)?.id).toBe(id)
})

test('a week can choose its own look, or the usual one, and each published week gets its look', () => {
  const program = sampleProgram()
  const seasons = [look('christmas', '2026-12-01', '2026-12-25'), look('easter', '2026-01-01', '2026-01-01', true, true)]
  expect(seasonFor(seasons, '2026-12-20', 'easter')?.id).toBe('easter')
  expect(seasonFor(seasons, '2026-12-20', '')).toBeUndefined()
  expect(seasonFor(seasons, '2026-12-20', 'removed')?.id).toBe('christmas')

  program.Config.set('seasons', [{ id: 'seasons', v: 1, seasons }])
  program.images = [{ id: 'christmas', data: 'data:image/webp;base64,AAAA' }]
  const week = (date: string, look?: string): WeekEntry => ({ id: 'published', v: 1, kind: 'published', snapshot: { ...sample.weeks[0] ?? expect.fail('no week'), date, look } })
  program.Weeks = new Map([['2026-12-20', [week('2026-12-20')]], ['2026-12-27', [week('2026-12-27', 'christmas')]], ['2027-01-03', [week('2027-01-03')]]])
  const { weeks, images } = toPublicFile(program, '2026-12-14')
  expect(weeks.map(({ theme }) => theme.cover)).toEqual(['christmas', 'christmas', sample.weeks[0]?.theme.cover])
  expect(images.map(({ id }) => id)).toContain('christmas')
})
