// What the public page reads. Types for data only editors see are in entries.ts, to keep the public page small.
import * as v from 'valibot'
import { parseUrl } from './announcement-text'

export const FORMAT_VERSION = 1

/** Check this before validating: data from a newer app may not fit these schemas. */
export function isNewerFormat(data: unknown): boolean {
  return v.is(v.object({ formatVersion: v.pipe(v.number(), v.gtValue(FORMAT_VERSION)) }), data)
}

/** For values that make an Intl constructor throw. */
function isAccepted(use: (value: string) => unknown) {
  return (value: string) => {
    try {
      use(value)
      return true
    }
    catch {
      return false
    }
  }
}

// Some browsers read 2026-02-30 as March 2, others as an invalid date.
function isRealDate(date: string): boolean {
  const day = new Date(date)
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(date)
}

export const PlainDate = v.pipe(v.string(), v.isoDate(), v.check(isRealDate, 'Not a real date'))
export const Sunday = v.pipe(PlainDate, v.check(date => new Date(date).getUTCDay() === 0, 'Not a Sunday'))

export const Id = v.pipe(v.string(), v.nonEmpty())

// Names and titles may be empty: an entry is saved before it is filled in.

export const WeekType = v.picklist(['regular', 'fast', 'wardConference', 'primary', 'noMeeting'])
export type WeekType = v.InferOutput<typeof WeekType>

export const SectionName = v.picklist(['business', 'sacrament', 'testimonies', 'primaryPresentation'])

export const Item = v.variant('kind', [
  v.object({
    id: Id,
    kind: v.literal('hymn'),
    role: v.picklist(['opening', 'sacrament', 'intermediate', 'closing']),
    number: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
    title: v.string(),
  }),
  v.object({
    id: Id,
    kind: v.literal('prayer'),
    role: v.picklist(['opening', 'closing']),
    name: v.optional(v.string()),
  }),
  v.object({
    id: Id,
    kind: v.literal('speaker'),
    youth: v.optional(v.boolean()),
    name: v.string(),
    topic: v.optional(v.string()),
  }),
  v.object({
    id: Id,
    kind: v.literal('musicalNumber'),
    performers: v.string(),
    title: v.optional(v.string()),
  }),
  v.object({
    id: Id,
    kind: v.literal('section'),
    name: SectionName,
  }),
  v.object({
    id: Id,
    kind: v.literal('custom'),
    label: v.string(),
    text: v.string(),
  }),
])
export type Item = v.InferOutput<typeof Item>

export const OfficerRole = v.picklist(['presiding', 'conducting', 'chorister', 'accompanist'])
export type OfficerRole = v.InferOutput<typeof OfficerRole>

/** Why there is no meeting. `reasonText` is for `other`, such as snow. */
export const noMeetingReason = {
  reason: v.optional(v.picklist(['generalConference', 'stakeConference', 'other'])),
  reasonText: v.optional(v.string()),
}

export const Section = v.object({ id: Id, heading: v.optional(v.string()) })
export type Section = v.InferOutput<typeof Section>

/** The week's own look: a seasonal look's id, or empty for the ward's usual one. Without it, the ward's rules choose. */
export const weekLook = { look: v.optional(v.string()) }

/** A week as it was published, ready to display. */
export const Snapshot = v.object({
  date: Sunday,
  type: WeekType,
  ...noMeetingReason,
  ...weekLook,
  officers: v.object({
    presiding: v.optional(v.string()),
    conducting: v.optional(v.string()),
    chorister: v.optional(v.string()),
    accompanist: v.optional(v.string()),
  }),
  items: v.array(Item),
  sections: v.array(v.object({
    ...Section.entries,
    announcements: v.array(v.object({ id: Id, text: v.string(), until: v.optional(PlainDate) })),
  })),
})
export type Snapshot = v.InferOutput<typeof Snapshot>

export const Ward = v.object({
  name: v.string(),
  timeZone: v.pipe(v.string(), v.check(isAccepted(timeZone => new Intl.DateTimeFormat('en', { timeZone })), 'Unknown timezone')),
  language: v.pipe(v.string(), v.check(isAccepted(language => new Intl.DateTimeFormat(language)), 'Unknown language')),
})
export type Ward = v.InferOutput<typeof Ward>

export const Theme = v.object({
  preset: v.picklist(['classic']),
  fonts: v.picklist(['garamond', 'lora']),
  accent: v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i)),
  divider: v.picklist(['none', 'flourish', 'star']),
  rows: v.picklist(['dots', 'columns']),
  coverShape: v.picklist(['banner', 'arch']),
  // Optional, so looks saved before these existed still fit. Unset: picture first, centered.
  coverOrder: v.optional(v.picklist(['pictureFirst', 'titleFirst'])),
  /** Where the cover is cut to fit, which part shows: 0 its top, 100 its bottom. */
  coverY: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100))),
  announcements: v.picklist(['sections', 'centered', 'leadIn']),
  // Image ids.
  cover: v.optional(Id),
  extraPage: v.optional(Id),
})
export type Theme = v.InferOutput<typeof Theme>

export const Display = v.object({
  officers: v.array(OfficerRole),
  hymns: v.picklist(['numberAndTitle', 'number', 'title']),
  emptyPrayer: v.optional(v.string()),
  coverSubtitle: v.optional(v.string()),
  coverCaption: v.optional(v.string()),
  // The extra page's text for screen readers.
  extraPageText: v.optional(v.string()),
})
export type Display = v.InferOutput<typeof Display>

/** The ward's own wording, by label key. */
export const Labels = v.record(v.string(), v.string())
export type Labels = v.InferOutput<typeof Labels>

/** The parts of a Church directory link: /organizations/<unit>/<orgId> */
export const Contact = v.object({
  label: v.string(),
  unit: v.pipe(v.string(), v.regex(/^\d+$/)),
  orgId: v.pipe(v.string(), v.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)),
  note: v.optional(v.string()),
})
export type Contact = v.InferOutput<typeof Contact>

export const Missionary = v.object({ name: v.string(), mission: v.string(), details: v.optional(v.string()) })
export type Missionary = v.InferOutput<typeof Missionary>

/** An address on the Church's site, kept as pasted, so it must already be in the form the browser would use. */
function isChurchLink(path: string) {
  return (text: string) => {
    const url = parseUrl(text)
    // The origin also checks the scheme and the port. Spaces, backslashes and `..` change the href.
    return url?.origin === 'https://www.churchofjesuschrist.org' && url.pathname.startsWith(path) && !url.username && !url.password && url.href === text
  }
}

/** A picture from the Church's Media Library, by its image address. */
export const ChurchImage = v.pipe(v.string(), v.check(isChurchLink('/imgs/')))
/** That picture's page in the Media Library. */
export const ChurchPage = v.pipe(v.string(), v.check(isChurchLink('/')))

export const ImageUrl = v.union([v.pipe(v.string(), v.regex(/^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)), ChurchImage])

/** An upload, or a linked picture with its page and credit. "Images" in docs/templates.md. */
export const Image = v.object({
  id: Id,
  data: ImageUrl,
  page: v.optional(ChurchPage),
  credit: v.optional(v.pipe(v.string(), v.maxLength(1000))),
})
export type Image = v.InferOutput<typeof Image>

/**
 * The Public file. Build and read it with `v.parse`, which drops every field not listed here,
 * so nothing private reaches the file by accident.
 */
export const PublicDocument = v.object({
  formatVersion: v.literal(FORMAT_VERSION),
  ward: Ward,
  labels: Labels,
  display: Display,
  contacts: v.array(Contact),
  missionaries: v.array(Missionary),
  images: v.array(Image),
  weeks: v.array(v.object({ ...Snapshot.entries, theme: Theme })),
})
export type PublicDocument = v.InferOutput<typeof PublicDocument>
