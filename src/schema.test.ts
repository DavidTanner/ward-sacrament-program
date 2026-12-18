import * as v from 'valibot'
import { expect, test } from 'vitest'
import { sample } from './sample'
import { ChurchPage, Contact, ImageUrl, isNewerFormat, Item, PlainDate, PublicDocument, Sunday, Theme, Ward } from './schema'

const [contact] = sample.contacts
const [week] = sample.weeks
const theme = week?.theme

test('the sample passes and loses nothing', () => {
  expect(v.parse(PublicDocument, JSON.parse(JSON.stringify(sample)))).toEqual(sample)
})

test('fields that are not public are left out', () => {
  const items = week?.items.map(item => ({ ...item, v: 2, changedBy: 'Sister Clara Whitlock' }))
  expect(v.parse(PublicDocument, { ...sample, hiddenNames: [], weeks: [{ ...week, items }] })).toEqual(sample)
})

test.each([
  ['2026-12-20', true, true],
  ['2028-02-29', true, false],
  ['2026-12-21', true, false],
  ['2026-02-30', false, false],
  ['2027-02-29', false, false],
  ['2026-2-1', false, false],
  ['2026-12-20T00:00:00Z', false, false],
  ['soon', false, false],
  ['', false, false],
])('date %j: real %s, Sunday %s', (date, real, sunday) => {
  expect(v.is(PlainDate, date)).toBe(real)
  expect(v.is(Sunday, date)).toBe(sunday)
})

test.each([
  { unit: '123/456' },
  { unit: '' },
  { unit: 1234567 },
  { orgId: '../../evil' },
  { orgId: '00000000-0000-4000-8000-000000000001/more' },
  { orgId: '00000000-0000-4000-8000-000000000001\n' },
  { orgId: 'javascript:alert(1)' },
  { orgId: undefined },
])('a bad directory link is rejected: %j', (bad) => {
  expect(v.is(Contact, contact)).toBe(true)
  expect(v.is(Contact, { ...contact, ...bad })).toBe(false)
})

test.each([
  { accent: 'red' },
  { accent: '#2F544' },
  { accent: '#2F5447;background:url(https://example.com)' },
  { preset: 'mine' },
  { fonts: 'Comic Sans' },
  { divider: 'line' },
  { rows: 'table' },
  { coverShape: 'circle' },
  { announcements: 'cards' },
])('a bad theme value is rejected: %j', (bad) => {
  expect(v.is(Theme, theme)).toBe(true)
  expect(v.is(Theme, { ...theme, ...bad })).toBe(false)
})

test.each([
  ['data:image/jpeg;base64,/9j/4A==', true],
  ['data:image/svg+xml;base64,PHN2Zz4=', false],
  ['data:image/png;base64,iVBORw0=', false],
  ['data:text/html;base64,PHA+', false],
  ['data:image/jpeg;base64,/9j/" onerror="alert(1)', false],
  ['https://example.com/cover.jpg', false],
  ['https://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default', true],
  ['https://churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default', false],
  ['https://www.churchofjesuschrist.org.example.com/imgs/0123abcd/full/!1200,/0/default', false],
  ['http://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default', false],
  ['https://www.churchofjesuschrist.org/media/image/0123abcd', false],
  ['https://www.churchofjesuschrist.org/imgs/../media/0123abcd', false],
  ['https://someone@www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default', false],
  ['https://www.churchofjesuschrist.org:8443/imgs/0123abcd/full/!1200,/0/default', false],
  [' https://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default', false],
])('image %s: %s', (url, valid) => {
  expect(v.is(ImageUrl, url)).toBe(valid)
})

test.each([
  ['https://www.churchofjesuschrist.org/media/image/an-example-picture-0123abcd?lang=eng', true],
  ['https://example.com/media/image/an-example-picture', false],
  ['javascript:alert(1)', false],
])('Media Library page %s: %s', (url, valid) => {
  expect(v.is(ChurchPage, url)).toBe(valid)
})

test('a large image passes', () => {
  expect(v.is(ImageUrl, `data:image/webp;base64,${'A'.repeat(1_000_000)}`)).toBe(true)
})

test.each([{ timeZone: 'America/Nowhere' }, { timeZone: '' }, { language: 'not a language' }, { language: '' }])('a bad ward is rejected: %j', (bad) => {
  expect(v.is(Ward, { ...sample.ward, ...bad })).toBe(false)
})

test.each([
  { id: 'x', kind: 'hymn', role: 'opening', title: '', number: 0 },
  { id: 'x', kind: 'hymn', role: 'opening', title: '', number: '2' },
  { id: 'x', kind: 'hymn', role: 'final', title: '' },
  { id: '', kind: 'speaker', name: '' },
  { id: 'x', kind: 'speaker' },
  { id: 'x', kind: 'section', name: 'other' },
  { id: 'x', kind: 'poem', text: '' },
])('a bad item is rejected: %j', (item) => {
  expect(v.is(Item, item)).toBe(false)
})

test('a newer format is recognized and never accepted', () => {
  const newer = { ...sample, formatVersion: 2 }
  expect(isNewerFormat(newer)).toBe(true)
  expect(v.is(PublicDocument, newer)).toBe(false)
  expect(isNewerFormat({ formatVersion: 2, everythingElse: 'changed' })).toBe(true)
  expect(isNewerFormat(sample)).toBe(false)
  expect(isNewerFormat({})).toBe(false)
  expect(isNewerFormat(null)).toBe(false)
})
