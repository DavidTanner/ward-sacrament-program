import * as v from 'valibot'
import { expect, test } from 'vitest'
import { chooseAnnouncements, thisWeekOnly } from './announcements'
import type { Announcement } from './entries'
import { Snapshot } from './schema'

const sections = [{ id: 'events', heading: 'Events This Week' }, { id: 'plain' }]

function announcement(id: string, from: string, until?: string, section = 'events'): Announcement {
  return { id, v: 3, changedBy: 'Sister Clara Whitlock', section, text: `Text of ${id}`, from, until }
}

/** The ids chosen, by section. */
function chosen(announcements: Announcement[], sunday = '2027-01-17') {
  return chooseAnnouncements(announcements, sections, sunday).map(section => [section.id, ...section.announcements.map(({ id }) => id)])
}

// January 17, 2027 is a Sunday.
test.each([
  ['the Sunday before the first', '2027-01-17', '2027-01-31', '2027-01-10', false],
  ['the first Sunday', '2027-01-17', '2027-01-31', '2027-01-17', true],
  ['the last Sunday', '2027-01-17', '2027-01-31', '2027-01-31', true],
  ['the Sunday after the last', '2027-01-17', '2027-01-31', '2027-02-07', false],
  ['the Sunday before a weekday until', '2027-01-10', '2027-01-20', '2027-01-17', true],
  ['the Sunday after a weekday until', '2027-01-10', '2027-01-20', '2027-01-24', false],
  ['a much later Sunday without until', '2027-01-17', undefined, '2031-01-05', true],
  ['the Sunday before the first without until', '2027-01-17', undefined, '2027-01-10', false],
])('%s', (_, from, until, sunday, shows) => {
  expect(chosen([announcement('a', from, until)], sunday)).toEqual(shows ? [['events', 'a']] : [])
})

test('sorts by until, then from, then the order given', () => {
  expect(chosen([
    announcement('none, later from', '2027-01-10'),
    announcement('none', '2027-01-03'),
    announcement('late', '2027-01-03', '2027-02-06'),
    announcement('soon, later from', '2027-01-17', '2027-01-20'),
    announcement('soon', '2027-01-10', '2027-01-20'),
    announcement('a tie with soon', '2027-01-10', '2027-01-20'),
  ])).toEqual([['events', 'soon', 'a tie with soon', 'soon, later from', 'late', 'none', 'none, later from']])
})

test('keeps the order of the sections and leaves out empty ones', () => {
  const plain = announcement('b', '2027-01-17', undefined, 'plain')
  expect(chosen([plain, announcement('a', '2027-01-17')])).toEqual([['events', 'a'], ['plain', 'b']])
  expect(chosen([plain, announcement('expired', '2027-01-03', '2027-01-09')])).toEqual([['plain', 'b']])
})

test('announcements of a deleted section come first, without a heading', () => {
  const choice = chooseAnnouncements([announcement('a', '2027-01-17'), announcement('b', '2027-01-17', undefined, 'deleted')], sections, '2027-01-17')
  expect(choice.map(section => [section.heading, section.announcements.length])).toEqual([[undefined, 1], ['Events This Week', 1]])
  expect(choice[0]?.announcements[0]?.id).toBe('b')
})

test('the result fits a snapshot and has nothing private', () => {
  const choice = chooseAnnouncements([announcement('a', '2027-01-17', '2027-01-20'), announcement('b', '2027-01-17', undefined, 'deleted')], sections, '2027-01-17')
  // v.parse drops fields a snapshot doesn't list.
  expect(v.parse(Snapshot.entries.sections, choice)).toStrictEqual(choice)
  expect(choice[1]).toStrictEqual({
    id: 'events',
    heading: 'Events This Week',
    announcements: [{ id: 'a', text: 'Text of a', until: '2027-01-20' }],
  })
})

test('"this week only" lasts through Saturday but not the next Sunday', () => {
  const until = thisWeekOnly('2027-01-17')
  expect(new Date(until).getUTCDay()).toBe(6) // the This Week page lists it while `until` hasn't passed
  expect(chosen([announcement('a', '2027-01-17', until)], '2027-01-17')).toEqual([['events', 'a']])
  expect(chosen([announcement('a', '2027-01-17', until)], '2027-01-24')).toEqual([])
})

test('an announcement with no text is never published', () => {
  expect(chosen([{ ...announcement('a', '2027-01-17'), text: ' \n ' }])).toEqual([])
})
