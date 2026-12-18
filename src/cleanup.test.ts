// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { askCleanup, cleanupCutoffs } from './cleanup'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'
import { deleteWeeks } from './sheet-store'

vi.mock('./sheet-store', () => ({ deleteWeeks: vi.fn(() => Promise.resolve()) }))

const files = { program: 'program', bishopric: 'bishopric' }
const click = (text: string) => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === text)?.click()

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn() // jsdom has none
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.dispatchEvent(new Event('close'))
  }
})
afterEach(() => {
  document.body.replaceChildren()
  vi.mocked(deleteWeeks).mockClear()
})

test('the cutoffs move on January 1 and July 1, and there are none on a Sunday', () => {
  expect(cleanupCutoffs('2026-12-31')).toEqual({ program: '2021-07-01', conducting: '2025-07-01' })
  expect(cleanupCutoffs('2027-01-01')).toEqual({ program: '2022-01-01', conducting: '2026-01-01' })
  expect(cleanupCutoffs('2027-06-30')).toEqual({ program: '2022-01-01', conducting: '2026-01-01' })
  expect(cleanupCutoffs('2027-07-01')).toEqual({ program: '2022-07-01', conducting: '2026-07-01' })
  expect(cleanupCutoffs('2027-01-03')).toBeUndefined()
})

test('asks with how many weeks and which dates, and deletes only after Delete', async () => {
  const program = sampleProgram()
  program.Weeks = new Map(['2021-06-20', '2021-12-26', '2022-01-02', '2027-01-17'].map(date => [date, []]))
  const bishopric = sampleBishopric()
  bishopric.Weeks = new Map(['2025-12-28', '2026-01-04'].map(date => [date, []]))
  askCleanup(program, bishopric, files, '2027-01-04', 'en-US')
  // Intl puts thin spaces around the dash.
  expect([...document.querySelectorAll('li')].map(({ textContent }) => textContent.replace(/\s/g, ' '))).toEqual([
    'Programs more than five years old: 2 weeks, June 20 – December 26, 2021',
    'Conducting pages more than a year old: 1 week, December 28, 2025',
  ])
  expect(document.querySelector('dialog')?.textContent).toContain('Statistics will then count only the programs that are left.')
  expect(deleteWeeks).not.toHaveBeenCalled()

  click('Delete')
  await vi.waitFor(() => {
    expect(document.querySelector('dialog')).toBeNull()
  })
  expect(vi.mocked(deleteWeeks).mock.calls).toEqual([['program', '2022-01-01'], ['bishopric', '2026-01-01']])
  expect([...program.Weeks.keys()]).toEqual(['2022-01-02', '2027-01-17'])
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
  expect(deleteWeeks).not.toHaveBeenCalled()
})
