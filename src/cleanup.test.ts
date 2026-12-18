// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { askCleanup, cleanupCutoffs } from './cleanup'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'
import type { Announcement } from './entries'
import { deleteRows } from './sheet-store'

vi.mock('./sheet-store', () => ({ deleteRows: vi.fn() }))

const files = { program: 'program', bishopric: 'bishopric' }
/** The rows of each file's tab, such as `program Weeks!A:A`, when Delete is clicked. */
let sheets: Record<string, string[][]>
/** What each Delete took away. */
let deleted: string[]
const rows = (keys: Iterable<string>) => [...keys].map(key => [key])
const notice = (id: string, text: string, until?: string): Announcement => ({ id, v: 1, section: 'ward', text, from: '2026-01-04', until })
const click = (text: string) => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === text)?.click()

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn() // jsdom has none
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.dispatchEvent(new Event('close'))
  }
  sheets = {}
  deleted = []
  vi.mocked(deleteRows).mockImplementation((file, range, isOld) => {
    const keys = (sheets[`${file} ${range}`] ?? []).filter(isOld).map(([key = '']) => key)
    deleted.push(...keys.map(key => `${file} ${range} ${key}`))
    return Promise.resolve(keys)
  })
})
afterEach(() => {
  document.body.replaceChildren()
  vi.mocked(deleteRows).mockClear()
})

test('the cutoffs move on January 1 and July 1, and there are none on a Sunday', () => {
  expect(cleanupCutoffs('2026-12-31')).toEqual({ program: '2021-07-01', conducting: '2025-07-01', announcement: '2026-01-01' })
  expect(cleanupCutoffs('2027-01-01')).toEqual({ program: '2022-01-01', conducting: '2026-01-01', announcement: '2026-07-01' })
  expect(cleanupCutoffs('2027-06-30')).toEqual({ program: '2022-01-01', conducting: '2026-01-01', announcement: '2026-07-01' })
  expect(cleanupCutoffs('2027-07-01')).toEqual({ program: '2022-07-01', conducting: '2026-07-01', announcement: '2027-01-01' })
  expect(cleanupCutoffs('2027-01-03')).toBeUndefined()
})

test('asks with how many weeks and which dates, and deletes only after Delete', async () => {
  const program = sampleProgram()
  program.Weeks = new Map(['2021-06-20', '2021-12-26', '2022-01-02', '2027-01-17'].map(date => [date, []]))
  program.Announcements = new Map()
  const bishopric = sampleBishopric()
  bishopric.Weeks = new Map(['2025-12-28', '2026-01-04'].map(date => [date, []]))
  sheets = { 'program Weeks!A:A': rows(program.Weeks.keys()), 'bishopric Weeks!A:A': rows(bishopric.Weeks.keys()) }
  askCleanup(program, bishopric, files, '2027-01-04', 'en-US')
  // Intl puts thin spaces around the dash.
  expect([...document.querySelectorAll('li')].map(({ textContent }) => textContent.replace(/\s/g, ' '))).toEqual([
    'Programs more than five years old: 2 weeks, June 20 – December 26, 2021',
    'Conducting pages more than a year old: 1 week, December 28, 2025',
  ])
  expect(document.querySelector('dialog')?.textContent).toContain('Statistics will then count only the programs that are left.')
  expect(deleteRows).not.toHaveBeenCalled()

  click('Delete')
  await vi.waitFor(() => {
    expect(document.querySelector('dialog')).toBeNull()
  })
  expect(deleted).toEqual(['program Weeks!A:A 2021-06-20', 'program Weeks!A:A 2021-12-26', 'bishopric Weeks!A:A 2025-12-28'])
  expect([...program.Weeks.keys()]).toEqual(['2022-01-02', '2027-01-17'])
})

test('asks for announcements that ended more than six months ago alone, and keeps one extended since', async () => {
  const program = sampleProgram()
  program.Weeks = new Map()
  const announcements = [
    notice('picnic', 'Ward picnic\nBring a chair', '2026-06-30'),
    notice('drive', 'Food drive', '2026-01-10'),
    notice('choir', 'Choir practice', '2026-06-30'), // extended below, after the page loaded
    notice('ended', 'Youth dance', '2026-07-01'), // less than six months
    notice('always', 'Library hours'), // until removed
  ]
  program.Announcements = new Map(announcements.map(entry => [entry.id, [entry]]))
  const bishopric = sampleBishopric()
  bishopric.Weeks = new Map()
  sheets = { 'program Announcements': announcements.map(entry => [entry.id, JSON.stringify(entry.id === 'choir' ? { ...entry, until: '2027-02-01' } : entry)]) }
  askCleanup(program, bishopric, files, '2027-01-04', 'en-US')
  expect([...document.querySelectorAll('li')].map(({ textContent }) => textContent)).toEqual([
    'Announcements that ended more than six months ago: 3 announcements, Ward picnic; Food drive; Choir practice',
  ])
  expect(document.querySelector('dialog')?.textContent).not.toContain('Statistics')

  click('Delete')
  await vi.waitFor(() => {
    expect(document.querySelector('dialog')).toBeNull()
  })
  expect(deleted).toEqual(['program Announcements picnic', 'program Announcements drive'])
  expect([...program.Announcements.keys()]).toEqual(['choir', 'ended', 'always'])

  // Long first lines: only the count.
  program.Announcements.set('long', [notice('long', 'A very long announcement '.repeat(4), '2026-01-10')])
  askCleanup(program, bishopric, files, '2027-01-04', 'en-US')
  expect(document.querySelector('li')?.textContent).toBe('Announcements that ended more than six months ago: 2 announcements')
})

test('"Not now" deletes nothing, and nothing old asks nothing', () => {
  const program = sampleProgram()
  program.Weeks = new Map([['2021-12-26', []]])
  askCleanup(program, sampleBishopric(), files, '2027-01-04', 'en-US')
  click('Not now')
  expect(document.querySelector('dialog')).toBeNull()
  askCleanup(program, sampleBishopric(), files, '2027-01-03', 'en-US') // a Sunday
  askCleanup(sampleProgram(), sampleBishopric(), files, '2027-01-04', 'en-US')
  expect(document.querySelector('dialog')).toBeNull()
  expect(deleteRows).not.toHaveBeenCalled()
})
