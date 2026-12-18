import * as v from 'valibot'
import { toSunday } from './dates'
import { PlainDate, Sunday } from './schema'

const DEMO_VIEWS = ['weekday', 'edit', 'bishopric', 'conduct'] as const

const PART = '[a-z0-9]+(?:-[a-z0-9]+)*'
const SLUG_PART = `[a-z]{2}/${PART}/${PART}`
const SLUG = new RegExp(`^${SLUG_PART}$`)
// Such as en, es or zh-hant.
const LANGUAGE = '[a-z]{2,3}(?:-[a-z0-9]{2,8})?'
const LINK = new RegExp(`^https://local\\.churchofjesuschrist\\.org/(${LANGUAGE})/units/(${SLUG_PART})/?$`)

/**
 * A ward's part of the address, the same as on its page at local.churchofjesuschrist.org: country, state and name, such
 * as `us/ut/maple-hollow-1st-ward`. With three parts it can't be any other page of the site.
 */
// shortcut: assumes every country's unit pages have a two-letter country and then two parts; widen it when a ward's page doesn't.
export const Slug = v.pipe(
  v.string(),
  v.regex(SLUG, 'Use a country, a state and a name, such as us/ut/maple-hollow-1st-ward: lowercase letters and digits, with single hyphens between them'),
)

/** The language of the ward's page on the Church's site, which has the page in that one language only. It goes into an address. */
export const UnitPageLanguage = v.pipe(v.string(), v.regex(new RegExp(`^${LANGUAGE}$`)))

/** The ward's page on the Church's site. */
export function unitPage(slug: string, language: string): string {
  return `https://local.churchofjesuschrist.org/${language}/units/${slug}`
}

/** The slug and language in a link to the ward's page on the Church's site. Only that exact form, so nothing else can slip in. */
export const UnitPageLink = v.pipe(
  v.string(),
  v.trim(),
  v.regex(LINK, 'Paste the ward’s page link, such as https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward'),
  v.transform((text) => {
    const [, language = '', slug = ''] = LINK.exec(text) ?? []
    return { slug, language }
  }),
)

// Checked again at the end, because the Sunday after 9999-12-31 has no plain date.
const DateParameter = v.pipe(PlainDate, v.transform(toSunday), Sunday)

export type Route =
  | { page: 'home' | 'privacy' | 'terms' | 'help' | 'new' | 'notFound' }
  | { page: 'demo', view: 'sunday' | typeof DEMO_VIEWS[number] }
  | { page: 'ward' | 'settings' | 'manage', slug: string }
  /** Without a date, the page chooses the week. */
  | { page: 'edit' | 'bishopric', slug: string, date: string | undefined }

/** Takes `location.pathname` and `location.search`. Nothing is decoded: no address of ours needs percent-encoding. */
export function matchRoute(path: string, search: string): Route {
  const parts = path.toLowerCase().replace(/\/$/, '').split('/').slice(1)
  const [first, second, ...extra] = parts
  if (first === undefined) return { page: 'home' }
  if (second === undefined && (first === 'privacy' || first === 'terms' || first === 'help' || first === 'new')) return { page: first }
  if (first === 'demo' && extra.length === 0) {
    const view = second === undefined ? 'sunday' : DEMO_VIEWS.find(name => name === second)
    if (view) return { page: 'demo', view }
  }
  const slug = parts.slice(0, 3).join('/')
  const [view, ...more] = parts.slice(3)
  if (more.length > 0 || !v.is(Slug, slug)) return { page: 'notFound' }
  switch (view) {
    case undefined:
      return { page: 'ward', slug }
    case 'settings':
    case 'manage':
      return { page: view, slug }
    case 'edit':
    case 'bishopric': {
      const date = v.safeParse(DateParameter, new URLSearchParams(search).get('date'))
      return { page: view, slug, date: date.success ? date.output : undefined }
    }
    default:
      return { page: 'notFound' }
  }
}
