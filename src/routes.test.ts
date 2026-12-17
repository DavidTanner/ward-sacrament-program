import * as v from 'valibot'
import { expect, test } from 'vitest'
import { matchRoute, Slug } from './routes'

const slug = 'maple-hollow'
const reserved = ['new', 'help', 'privacy', 'about', 'assets', 'wards', 'templates', 'request', 'demo', 'edit', 'settings', 'bishopric']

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
  ['/maple-hollow', { page: 'ward', slug }],
  ['/maple-hollow/edit', { page: 'edit', slug, date: undefined }],
  ['/maple-hollow/settings', { page: 'settings', slug }],
  ['/maple-hollow/bishopric', { page: 'bishopric', slug, date: undefined }],
])('%s, with a trailing slash or capitals too', (path, route) => {
  expect(matchRoute(path, '')).toEqual(route)
  expect(matchRoute(path.toUpperCase(), '')).toEqual(route)
  if (path !== '/') expect(matchRoute(`${path}/`, '')).toEqual(route)
})

test.each([
  '/maple-hollow/unknown',
  '/maple-hollow/edit/more',
  '/maple-hollow/help',
  '/privacy/more',
  '/demo/settings',
  '/demo/weekday/more',
  '/index.html',
  '//',
  '//maple-hollow',
  '/maple-hollow//',
  '/maple-hollow//edit',
  '/maple%20hollow',
  '/maple%2Dhollow',
  '/%',
  '/%E0%A4%A',
  '/maple-hollow/%65dit',
  '/constructor/constructor',
])('%s is not found', (path) => {
  expect(matchRoute(path, '')).toEqual({ page: 'notFound' })
})

test.each(reserved)('%s can\'t be a ward', (word) => {
  expect(v.is(Slug, word)).toBe(false)
  expect(matchRoute(`/${word}`, '').page).not.toBe('ward')
  expect(matchRoute(`/${word}/edit`, '').page).not.toBe('edit')
})

test.each(['maple', 'maple-hollow-2', '2nd-ward', 'new-hope'])('%s can be a slug', (text) => {
  expect(v.is(Slug, text)).toBe(true)
})

test.each(['', '-maple', 'maple-', 'maple--hollow', 'maple_hollow', 'maple hollow', 'Maple', 'érable', 'maple.json', 'maple/hollow', 'maple\n'])('%j can\'t be a slug', (text) => {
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
  expect(matchRoute('/maple-hollow/edit', search)).toEqual({ page: 'edit', slug, date })
  expect(matchRoute('/maple-hollow/bishopric', search)).toEqual({ page: 'bishopric', slug, date })
  expect(matchRoute('/maple-hollow', search)).toEqual({ page: 'ward', slug })
})
