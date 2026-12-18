import { expect, test } from 'vitest'
import type { WeekEntry } from './entries'
import { ago, speakingHistory } from './statistics'

const week = (...items: [string, string][]): WeekEntry[] => items.map(([kind, name], order) => kind === 'youth'
  ? { id: `s${String(order)}`, v: 1, order, kind: 'speaker', youth: true, name }
  : kind === 'prayer'
    ? { id: `p${String(order)}`, v: 1, order, kind: 'prayer', role: 'opening', name }
    : { id: `s${String(order)}`, v: 1, order, kind: 'speaker', name })

test('names match ignoring case and spaces, titles are kept, and a week without a meeting doesn\'t count', () => {
  const weeks = new Map([
    ['2026-01-04', week(['speaker', 'Sister Mary  Evans'], ['prayer', 'Bishop Jones'])],
    ['2026-03-01', week(['speaker', ' sister mary evans'], ['youth', 'Brother Jones'], ['prayer', ''])],
    ['2026-03-08', [{ id: 'week', v: 1, kind: 'week', type: 'noMeeting' }, ...week(['speaker', 'Sister Mary Evans'])] as WeekEntry[]],
  ])
  expect(speakingHistory(weeks, [])).toEqual([
    { name: 'sister mary evans', since: '2026-01-04', dates: { speaker: ['2026-01-04', '2026-03-01'], youthSpeaker: [], prayer: [], musicalNumber: [] } },
    { name: 'Bishop Jones', since: '2026-01-04', dates: { speaker: [], youthSpeaker: [], prayer: ['2026-01-04'], musicalNumber: [] } },
    { name: 'Brother Jones', since: '2026-01-04', dates: { speaker: [], youthSpeaker: ['2026-03-01'], prayer: [], musicalNumber: [] } },
  ])
})

test('a removed name counts only after the day it was removed, so it shows again when used later', () => {
  const weeks = new Map([
    ['2026-01-04', week(['speaker', 'Brother Theo Vance'])],
    ['2026-02-01', week(['speaker', 'Brother Theo Vance'])],
    ['2026-06-07', week(['prayer', 'Brother Theo Vance'])],
  ])
  expect(speakingHistory(weeks, [{ name: 'brother theo vance', hiddenAt: '2026-02-01' }])).toEqual([
    { name: 'Brother Theo Vance', since: '2026-02-01', dates: { speaker: [], youthSpeaker: [], prayer: ['2026-06-07'], musicalNumber: [] } },
  ])
  expect(speakingHistory(weeks, [{ name: 'Brother Theo Vance', hiddenAt: '2026-12-01' }])).toEqual([])
})

test.each([
  ['2027-01-10', 'last week'],
  ['2027-01-24', 'next week'],
  ['2025-11-16', '14 months ago'],
])('%s is %s', (date, text) => {
  expect(ago(date, '2027-01-17', 'en')).toBe(text)
})
