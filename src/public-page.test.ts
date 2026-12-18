// @vitest-environment jsdom
import * as v from 'valibot'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { toPublicCells } from './public-codec'
import { choosePage, chooseWeek, publicPage, refreshOnNewDay } from './public-page'
import { renderProgram } from './render'
import { UnitPageLink } from './routes'
import { sample } from './sample'
import type { PublicDocument } from './schema'

vi.mock('./render', { spy: true })

const googleUrl = 'https://docs.google.com/spreadsheets/d/made-up_ID/export?format=csv'
const wardFile = () => Response.json({ publicFileId: 'made-up_ID', unitPageLanguage: 'en' })
const webPage = (status: number) => new Response('<!doctype html><title>A page</title>', { status, headers: { 'content-type': 'text/html; charset=utf-8' } })
const csv = (text: string) => new Response(text, { headers: { 'content-type': 'text/csv' } })

/** The sample with another ward name and Sundays, as Google sends it. */
function sheet(name: string, dates: string[] = ['2027-01-17']): string {
  const [week] = sample.weeks
  if (!week) throw new Error('The sample has no week')
  const data: PublicDocument = { ...sample, ward: { ...sample.ward, name }, weeks: dates.map(date => ({ ...week, date })) }
  return toPublicCells(data, 0).map(cell => `"${cell.replaceAll('"', '""')}"`).join('\r\n')
}

type Answer = (signal: AbortSignal) => Response | Promise<Response>
let ward: Answer
let google: Answer
let stored: Map<string, string>
const request = vi.fn((url: string, { signal }: { signal: AbortSignal }) => Promise.resolve(url.startsWith('/') ? ward(signal) : google(signal)))
const timeout = vi.spyOn(AbortSignal, 'timeout')

beforeEach(() => {
  ward = wardFile
  google = () => csv(sheet('Maple Hollow Ward'))
  stored = new Map()
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
  vi.useFakeTimers({ now: new Date('2027-01-13T18:00Z'), toFake: ['Date'] })
})

afterEach(() => {
  vi.clearAllMocks()
  timeout.mockReset()
})

async function open(slug = 'us/ut/maple-hollow-1st-ward') {
  document.title = ''
  document.body.replaceChildren(await publicPage(slug))
  const text = (selector: string) => document.querySelector(selector)?.textContent
  return { title: document.title, message: text('.message h1'), note: text('p.message'), ward: text('.ward'), date: text('.date') }
}

const program = (name: string, date = 'January 17, 2027') =>
  ({ title: `${name} - Sacrament Meeting Program`, message: undefined, note: undefined, ward: name, date })
const copyNote = expect.stringContaining('may be out of date') as string

test.each([
  ['before the Sunday', '2027-01-16', '2027-01-17'],
  ['on the Sunday', '2027-01-17', '2027-01-17'],
  ['after it, with the next one published', '2027-01-18', '2027-01-24'],
  ['only later weeks', '2026-12-01', '2027-01-10'],
  ['only past weeks', '2027-02-02', '2027-01-24'],
])('which week: %s', (_name, today, date) => {
  expect(chooseWeek([{ date: '2027-01-17' }, { date: '2027-01-24' }, { date: '2027-01-10' }], today)).toEqual({ date })
})

// The sample Sunday is January 17. Its announcements last until Wednesday the 20th, Friday the 22nd, February 6, and no end.
const [week = expect.fail('The sample has no week')] = sample.weeks
const next = { ...week, date: '2027-01-24', sections: week.sections.filter(({ id }) => id === 'dates') }
const onlyWednesday = { ...week, sections: [{ id: 'events', announcements: [{ id: 'a1', text: 'Youth activity', until: '2027-01-20' }] }] }

test.each([
  ['Sunday', [week, next], '2027-01-17', '2027-01-17'],
  ['Monday', [week], '2027-01-18', 'This Week 2027-01-17'],
  ['next Sunday published: what is left above it, once', [week, next], '2027-01-21', '2027-01-24 a2'],
  ['nothing left to list', [onlyWednesday], '2027-01-21', '2027-01-17'],
  ['a Sunday passed without a program', [week], '2027-01-26', '2027-01-17'],
])('which page: %s', (_name, weeks, today, shown) => {
  const page = choosePage(weeks, today)
  if (!page) return expect.fail('no page')
  const above = 'thisWeek' in page ? [] : page.above.flatMap(({ announcements }) => announcements.map(({ id }) => id))
  expect('thisWeek' in page ? `This Week ${page.thisWeek.date}` : [page.program.date, ...above].join(' ')).toBe(shown)
})

test('a tab left open moves on when the day changes where the ward is', async () => {
  vi.useFakeTimers({ now: new Date('2027-01-18T06:30Z'), toFake: ['Date', 'setInterval'] }) // Sunday night in Denver
  google = () => csv(sheet('Maple Hollow Ward', ['2027-01-24', '2027-01-17']))
  document.body.innerHTML = '<div id="app"></div>'
  document.querySelector('#app')?.replaceChildren(await publicPage('us/ut/maple-hollow-1st-ward'))
  refreshOnNewDay('us/ut/maple-hollow-1st-ward')
  const date = () => document.querySelector('.date')?.textContent
  document.dispatchEvent(new Event('visibilitychange'))
  expect(date()).toBe('January 17, 2027')

  vi.setSystemTime('2027-01-18T07:30Z')
  vi.advanceTimersByTime(60_000)
  await vi.waitFor(() => {
    expect(date()).toBe('January 24, 2027')
  })
})

test('the program, with only the two documented requests', async () => {
  expect(await open()).toEqual(program('Maple Hollow Ward'))
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/wards/us/ut/maple-hollow-1st-ward.json', googleUrl])
})

test('the footer links to the ward’s page on the Church’s site, in a new tab', async () => {
  await open()
  const link = document.querySelector<HTMLAnchorElement>('footer .ward-page a')
  expect(link?.href).toBe('https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward')
  expect(link?.textContent).toBe('Maple Hollow Ward')
  expect([link?.target, link?.rel]).toEqual(['_blank', 'noreferrer'])
})

test('a Spanish ward’s page is linked in Spanish, the one language the Church’s site has it in', async () => {
  const { slug, language } = v.parse(UnitPageLink, 'https://local.churchofjesuschrist.org/es/units/us/ut/maple-hollow-3rd-ward-spanish')
  expect(language).toBe('es')
  ward = () => Response.json({ publicFileId: 'made-up_ID', unitPageLanguage: language })
  await open(slug)
  expect(document.querySelector<HTMLAnchorElement>('footer .ward-page a')?.href).toBe('https://local.churchofjesuschrist.org/es/units/us/ut/maple-hollow-3rd-ward-spanish')
})

test.each([
  ['Sunday night in Denver, Monday in UTC', '2027-01-18T06:30Z', 'January 17, 2027'],
  ['Monday morning in Denver', '2027-01-18T07:30Z', 'January 24, 2027'],
])('the week is the ward\'s: %s', async (_name, now, date) => {
  vi.setSystemTime(now)
  google = () => csv(sheet('Maple Hollow Ward', ['2027-01-24', '2027-01-17']))
  expect(await open()).toEqual(program('Maple Hollow Ward', date))
})

test.each([
  ['status 404', () => new Response('', { status: 404 })],
  ['the hosting\'s index.html', () => webPage(200)],
])('an unknown ward: %s', async (_name, answer) => {
  ward = answer
  expect(await open()).toMatchObject({ title: 'Ward not found - Sacrament Meeting Program', message: 'Ward not found' })
  expect(request).toHaveBeenCalledTimes(1)
})

test.each([['an empty sheet', ''], ['no weeks', sheet('Maple Hollow Ward', [])]])('nothing published yet: %s', async (_name, text) => {
  google = () => csv(text)
  expect(await open()).toMatchObject({ message: 'No program yet' })
  expect(stored.size).toBe(0)
})

test('a newer format asks to reload and keeps the saved copy', async () => {
  await open()
  const before = new Map(stored)
  google = () => csv('{"formatVersion":2}')
  expect(await open()).toMatchObject({ message: 'Please reload this page' })
  expect(stored).toEqual(before)
})

const never: Answer = signal => new Promise((_resolve, reject) => {
  signal.addEventListener('abort', () => {
    reject(new Error('Too slow'))
  })
})

const failures: [string, { ward?: Answer, google?: Answer }][] = [
  ['no connection', { ward: () => Promise.reject(new TypeError('Failed to fetch')) }],
  ['the hosting has an error', { ward: () => webPage(503) }],
  ['a file id that isn\'t one', { ward: () => Response.json({ publicFileId: '../../evil?', unitPageLanguage: 'en' }) }],
  ['a language that isn\'t one', { ward: () => Response.json({ publicFileId: 'made-up_ID', unitPageLanguage: '../evil' }) }],
  ['no language', { ward: () => Response.json({ publicFileId: 'made-up_ID' }) }],
  ['Google can\'t be reached', { google: () => Promise.reject(new TypeError('Failed to fetch')) }],
  ['Google has an error', { google: () => new Response(sheet('Wrong Ward'), { status: 500 }) }],
  ['Google answers with a web page', { google: () => webPage(200) }],
  ['an empty web page', { google: () => new Response('', { headers: { 'content-type': 'text/html' } }) }],
  ['broken data', { google: () => csv(sheet('Wrong Ward').slice(0, 500)) }],
  ['Google never answers', { google: never }],
]

test.each(failures)('%s: the saved copy, or else a message', async (_name, answers) => {
  timeout.mockImplementation(() => {
    const controller = new AbortController()
    setTimeout(() => {
      controller.abort()
    }, 100)
    return controller.signal
  })
  const working = google
  const fail = () => {
    ward = answers.ward ?? wardFile
    google = answers.google ?? working
  }
  fail()
  expect(await open()).toMatchObject({ message: 'Can’t load the program' })
  expect(timeout).toHaveBeenLastCalledWith(30_000)

  ward = wardFile
  google = working
  await open()
  const before = new Map(stored)

  fail()
  expect(await open()).toEqual({ ...program('Maple Hollow Ward'), note: copyNote })
  expect(document.querySelector<HTMLAnchorElement>('.ward-page a')?.href).toBe('https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward')
  expect(timeout).toHaveBeenLastCalledWith(8_000)
  expect(stored).toEqual(before)

  // Another ward's copy is never shown.
  expect(await open('cedar-grove')).toMatchObject({ message: 'Can’t load the program' })
})

test.each(['{"formatVersion":2}', '{"formatVersion":0}', '<html>', 'null', '', sheet('Maple Hollow Ward').slice(0, 500)])('a saved copy that can\'t be used: %j', async (text) => {
  await open()
  for (const key of stored.keys()) stored.set(key, text)
  google = () => Promise.reject(new TypeError('Failed to fetch'))
  expect(await open()).toMatchObject({ message: 'Can’t load the program' })
})

test('the page works when storage is blocked or full', async () => {
  const fail = () => {
    throw new DOMException('No', 'QuotaExceededError')
  }
  vi.stubGlobal('localStorage', { getItem: fail, setItem: fail })
  expect(await open()).toEqual(program('Maple Hollow Ward'))
})

test('a new program replaces the saved copy', async () => {
  await open()
  google = () => csv(sheet('Cedar Grove Ward'))
  await open()
  google = () => Promise.reject(new TypeError('Failed to fetch'))
  expect(await open()).toMatchObject({ ward: 'Cedar Grove Ward', note: copyNote })
})

test('a part of the app that doesn\'t download gives a message, not an endless "Loading…"', async () => {
  await open()
  vi.mocked(renderProgram).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  expect(await open()).toMatchObject({ message: 'Can’t load the program' })
})
