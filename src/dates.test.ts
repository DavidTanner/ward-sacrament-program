import { expect, test, vi } from 'vitest'
import { easter, formatDate, toSunday, todayIn, upcomingSunday } from './dates'

// West of UTC, where a plain date read as local time shows the day before. GitHub's machines run in UTC.
vi.stubEnv('TZ', 'America/Los_Angeles')

// December 20, 2026 is a Sunday.
test.each([
  ['Saturday night, already Sunday in UTC', 'America/Denver', '2026-12-20T06:30Z', '2026-12-19', '2026-12-20'],
  ['Sunday night, already Monday in UTC', 'America/Denver', '2026-12-21T06:30Z', '2026-12-20', '2026-12-20'],
  ['Saturday night, just before Sunday', 'Pacific/Auckland', '2026-12-19T10:30Z', '2026-12-19', '2026-12-20'],
  ['Sunday morning, still Saturday in UTC', 'Pacific/Auckland', '2026-12-19T11:30Z', '2026-12-20', '2026-12-20'],
  ['Monday morning, still Sunday in UTC', 'Pacific/Auckland', '2026-12-20T11:30Z', '2026-12-21', '2026-12-27'],
])('%s (%s)', (_, timeZone, now, today, sunday) => {
  expect(todayIn(timeZone, new Date(now))).toBe(today)
  expect(upcomingSunday(timeZone, new Date(now))).toBe(sunday)
})

// Denver moves from UTC-6 to UTC-7 on Sunday, November 1, 2026, and back on Sunday, March 14, 2027.
test.each([
  ['2026-11-01T06:30Z', '2026-11-01'], // 00:30 Sunday
  ['2026-11-02T06:30Z', '2026-11-01'], // 23:30 Sunday
  ['2027-03-14T06:30Z', '2027-03-13'], // 23:30 Saturday
  ['2027-03-15T06:30Z', '2027-03-15'], // 00:30 Monday
])('daylight-saving change at %s', (now, today) => {
  expect(todayIn('America/Denver', new Date(now))).toBe(today)
})

test.each([
  ['2026-12-20', '2026-12-20'],
  ['2026-12-21', '2026-12-27'],
  ['2026-12-26', '2026-12-27'],
  ['2026-12-28', '2027-01-03'],
])('%s moves to Sunday %s', (date, sunday) => {
  expect(toSunday(date)).toBe(sunday)
})

test('a formatted date keeps its day', () => {
  expect(formatDate('2026-12-20', 'en')).toBe('December 20, 2026')
  expect(formatDate('2026-12-20', 'es')).toBe('20 de diciembre de 2026')
})

test.each([
  [2000, '2000-04-23'],
  [2019, '2019-04-21'],
  [2024, '2024-03-31'],
  [2025, '2025-04-20'],
  [2027, '2027-03-28'],
  [2038, '2038-04-25'], // the latest possible
  [2285, '2285-03-22'], // the earliest possible
])('Easter %i is %s', (year, date) => {
  expect(easter(year)).toBe(date)
})
