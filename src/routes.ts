import * as v from 'valibot'
import { toSunday } from './dates'
import { PlainDate, Sunday } from './schema'

const RESERVED = ['new', 'help', 'privacy', 'about', 'assets', 'wards', 'templates', 'request', 'demo', 'edit', 'settings', 'bishopric']

const DEMO_VIEWS = ['weekday', 'edit', 'bishopric', 'conduct'] as const

/** A ward's part of the address, such as `maple-hollow`. */
export const Slug = v.pipe(
  v.string(),
  v.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters and digits, with single hyphens between them'),
  v.check(slug => !RESERVED.includes(slug), 'The site uses this word itself'),
)

// Checked again at the end, because the Sunday after 9999-12-31 has no plain date.
const DateParameter = v.pipe(PlainDate, v.transform(toSunday), Sunday)

export type Route =
  | { page: 'home' | 'privacy' | 'help' | 'new' | 'notFound' }
  | { page: 'demo', view: 'sunday' | typeof DEMO_VIEWS[number] }
  | { page: 'ward' | 'settings', slug: string }
  /** Without a date, the page chooses the week. */
  | { page: 'edit' | 'bishopric', slug: string, date: string | undefined }

/** Takes `location.pathname` and `location.search`. Nothing is decoded: no address of ours needs percent-encoding. */
export function matchRoute(path: string, search: string): Route {
  const [first, second, ...extra] = path.toLowerCase().replace(/\/$/, '').split('/').slice(1)
  if (first === undefined) return { page: 'home' }
  if (second === undefined && (first === 'privacy' || first === 'help' || first === 'new')) return { page: first }
  if (first === 'demo' && extra.length === 0) {
    const view = second === undefined ? 'sunday' : DEMO_VIEWS.find(name => name === second)
    if (view) return { page: 'demo', view }
  }
  if (extra.length > 0 || !v.is(Slug, first)) return { page: 'notFound' }
  switch (second) {
    case undefined:
      return { page: 'ward', slug: first }
    case 'settings':
      return { page: second, slug: first }
    case 'edit':
    case 'bishopric': {
      const date = v.safeParse(DateParameter, new URLSearchParams(search).get('date'))
      return { page: second, slug: first, date: date.success ? date.output : undefined }
    }
    default:
      return { page: 'notFound' }
  }
}
