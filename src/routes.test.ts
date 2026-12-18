import * as v from 'valibot'
import { expect, test } from 'vitest'
import { matchRoute, Slug, unitPage, UnitPageLink } from './routes'

const slug = 'us/ut/maple-hollow-1st-ward'

test.each([
  ['/', { page: 'home' }],
  ['/privacy', { page: 'privacy' }],
  ['/help', { page: 'help' }],
  ['/new', { page: 'new' }],
  ['/demo', { page: 'demo', view: 'sunday' }],
  ['/demo/weekday', { page: 'demo', view: 'weekday' }],
  ['/demo/edit', { page: 'demo', view: 'edit' }],
  ['/demo/bishopric', { page: 'demo', view: 'bishopric' }],
  ['/demo/conduct', { page: 'demo', view: 'conduct' }],
  ['/demo/sunday', { page: 'notFound' }],
  ['/us/ut/maple-hollow-1st-ward', { page: 'ward', slug }],
  ['/us/ut/maple-hollow-1st-ward/edit', { page: 'edit', slug, date: undefined }],
  ['/us/ut/maple-hollow-1st-ward/settings', { page: 'settings', slug }],
  ['/us/ut/maple-hollow-1st-ward/bishopric', { page: 'bishopric', slug, date: undefined }],
])('%s, with a trailing slash or capitals too', (path, route) => {
  expect(matchRoute(path, '')).toEqual(route)
  expect(matchRoute(path.toUpperCase(), '')).toEqual(route)
  if (path !== '/') expect(matchRoute(`${path}/`, '')).toEqual(route)
})

test.each([
  '/us/ut/maple-hollow-1st-ward/unknown',
  '/us/ut/maple-hollow-1st-ward/edit/more',
  '/us/ut/maple-hollow-1st-ward/help',
  '/privacy/more',
  '/demo/settings',
  '/demo/weekday/more',
  '/index.html',
  '//',
  '/us/ut',
  '/maple-hollow',
  '/maple-hollow/edit',
  '/usa/ut/maple-hollow-1st-ward',
  '/us//maple-hollow-1st-ward',
  '/us/ut/maple-hollow-1st-ward/x/edit',
  '//us/ut/maple-hollow-1st-ward',
  '/us/ut/maple-hollow-1st-ward//',
  '/us/ut/maple-hollow-1st-ward//edit',
  '/us/ut/maple%20hollow',
  '/us/ut/maple%2Dhollow',
  '/%',
  '/%E0%A4%A',
  '/us/ut/maple-hollow-1st-ward/%65dit',
  '/constructor/constructor',
])('%s is not found', (path) => {
  expect(matchRoute(path, '')).toEqual({ page: 'notFound' })
})

test.each(['us/ut/maple', 'us/ut/maple-hollow-2', 'ca/on/2nd-ward', 'us/ut/new', 'us/demo/edit'])('%s can be a slug', (text) => {
  expect(v.is(Slug, text)).toBe(true)
})

test.each(['', 'maple-hollow', 'us/ut', 'us/ut/maple/hollow', 'usa/ut/maple', 'u/ut/maple', '1s/ut/maple', 'us/ut/-maple', 'us/ut/maple-', 'us/ut/maple--hollow', 'us/ut/maple_hollow', 'us/ut/maple hollow', 'US/ut/maple', 'us/ut/érable', 'us/ut/maple.json', 'us/ut/maple\n', '/us/ut/maple', 'us/ut/maple/'])('%j can\'t be a slug', (text) => {
  expect(v.is(Slug, text)).toBe(false)
})

test.each([
  ['?date=2027-01-17', '2027-01-17'],
  ['?from=email&date=2027-01-17', '2027-01-17'],
  // Not a Sunday: the next one.
  ['?date=2027-01-18', '2027-01-24'],
  ['?date=2027-02-30', undefined],
  ['?date=9999-12-31', undefined],
  ['?date=tomorrow', undefined],
  ['?date=%E0%A4%A', undefined],
  ['?date=', undefined],
])('the week for %s', (search, date) => {
  expect(matchRoute('/us/ut/maple-hollow-1st-ward/edit', search)).toEqual({ page: 'edit', slug, date })
  expect(matchRoute('/us/ut/maple-hollow-1st-ward/bishopric', search)).toEqual({ page: 'bishopric', slug, date })
  expect(matchRoute('/us/ut/maple-hollow-1st-ward', search)).toEqual({ page: 'ward', slug })
})

test.each([
  ['https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward', 'en'],
  ['https://local.churchofjesuschrist.org/es/units/us/ut/maple-hollow-1st-ward/', 'es'],
  ['  https://local.churchofjesuschrist.org/zh-hant/units/us/ut/maple-hollow-1st-ward ', 'zh-hant'],
])('the address and language from the ward\'s page link %j', (link, language) => {
  expect(v.parse(UnitPageLink, link)).toEqual({ slug, language })
  expect(unitPage(slug, language)).toBe(`https://local.churchofjesuschrist.org/${language}/units/us/ut/maple-hollow-1st-ward`)
})

test.each([
  'local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward',
  'http://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org.example.com/en/units/us/ut/maple-hollow-1st-ward',
  'https://evil.example/local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward',
  'https://user@local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org:8443/en/units/us/ut/maple-hollow-1st-ward',
  'https://www.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/EN/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/e/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/en-/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/en%2F/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/../units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/en/es/units/us/ut/maple-hollow-1st-ward',
  'https://local.churchofjesuschrist.org/en/units/us/ut',
  'https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward/meetings',
  'https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward?lang=eng',
  'https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward?',
  'https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward#top',
  'https://local.churchofjesuschrist.org/en/units/us/ut/Maple-Hollow-1st-Ward',
  'https://local.churchofjesuschrist.org/en/units/us/ut/maple%20hollow',
  'https://local.churchofjesuschrist.org/en/units/us/ut/../maple-hollow-1st-ward',
])('not a ward\'s page link: %j', (link) => {
  expect(v.safeParse(UnitPageLink, link).issues?.map(({ message }) => message)).toEqual([expect.stringContaining('Paste the ward’s page link')])
})
