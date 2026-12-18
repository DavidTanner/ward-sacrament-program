// What the Program and Bishopric files hold: one entry per cell. Never import this from the public page.
import * as v from 'valibot'
import { Contact, Display, FORMAT_VERSION, Id, Item, Labels, Missionary, noMeetingReason, OfficerRole, PlainDate, Section, SectionName, Snapshot, Sunday, Theme, Ward, weekLook, WeekType } from './schema'

/**
 * Reads one cell, and throws if it isn't valid. The entry keeps fields this app doesn't know.
 * `v.parse` would drop them, and the next save would then erase what a newer app wrote.
 */
export function readEntry<S extends v.GenericSchema>(schema: S, cell: string): v.InferInput<S> {
  const entry: unknown = JSON.parse(cell)
  v.assert(schema, entry)
  return entry
}

const saved = {
  id: Id,
  v: v.pipe(v.number(), v.integer(), v.minValue(0)), // 0 is not saved yet
  changedAt: v.optional(v.pipe(v.string(), v.isoTimestamp(), v.check(time => v.is(PlainDate, time.slice(0, 10)), 'Not a real date'))),
  changedBy: v.optional(v.string()),
}
const Saved = v.object(saved)
const Ordered = v.object({ ...saved, order: v.pipe(v.number(), v.finite()) })

// Program file, Weeks tab

export const ItemEntry = v.intersect([Ordered, Item])
export type ItemEntry = v.InferOutput<typeof ItemEntry>

export const WeekEntry = v.union([
  ItemEntry,
  v.intersect([Saved, v.variant('kind', [
    v.object({ id: v.literal('week'), kind: v.literal('week'), type: WeekType, ...noMeetingReason, ...weekLook }),
    v.object({ id: OfficerRole, kind: v.literal('officer'), name: v.string() }),
    v.object({ id: v.literal('published'), kind: v.literal('published'), snapshot: Snapshot }),
  ])]),
])
export type WeekEntry = v.InferOutput<typeof WeekEntry>

// Program file, Config and Announcements tabs

/** A look for some Sundays. See "Seasonal looks" in docs/templates.md. */
export const Season = v.object({
  id: Id,
  name: v.string(),
  // When yearly, only the month and day count, and `to` before `from` crosses New Year.
  from: PlainDate,
  to: PlainDate,
  yearly: v.boolean(),
  // shortcut: an Easter look is yearly and only Easter Sunday; add a year or days around it if a ward asks.
  easter: v.optional(v.boolean()), // in place of the dates
  theme: Theme,
})
export type Season = v.InferOutput<typeof Season>

export const ConfigEntry = v.intersect([Saved, v.variant('id', [
  v.object({ id: v.literal('ward'), formatVersion: v.literal(FORMAT_VERSION), ...Ward.entries }),
  v.object({ id: v.literal('theme'), ...Theme.entries }),
  v.object({ id: v.literal('labels'), labels: Labels }),
  v.object({ id: v.literal('display'), ...Display.entries }),
  v.object({ id: v.literal('sections'), sections: v.array(Section) }),
  v.object({ id: v.literal('contacts'), contacts: v.array(Contact) }),
  v.object({ id: v.literal('missionaries'), missionaries: v.array(Missionary) }),
  v.object({ id: v.literal('officers'), chorister: v.optional(v.string()), accompanist: v.optional(v.string()) }),
  v.object({ id: v.literal('seasons'), seasons: v.array(Season) }),
  v.object({ id: v.literal('hiddenNames'), names: v.array(v.object({ name: v.string(), hiddenAt: PlainDate })) }),
])])
export type ConfigEntry = v.InferOutput<typeof ConfigEntry>

export const Announcement = v.object({
  ...saved,
  section: v.string(), // a section's id
  text: v.string(),
  from: Sunday,
  until: v.optional(PlainDate),
})
export type Announcement = v.InferOutput<typeof Announcement>

// Bishopric file, Weeks tab

const scriptChoice = {
  script: v.optional(Id),
  wording: v.optional(v.string()), // for this week only; used before `script`
}

const PeopleKind = v.picklist(['releases', 'sustainings', 'newMembers'])
const People = v.array(v.object({ name: v.string(), calling: v.optional(v.string()) }))
const OrdinanceKind = v.picklist(['babyBlessing', 'confirmation'])
const WordingKind = v.picklist(['thankMusic', 'fastSunday', 'holiday'])

export const Block = v.intersect([Ordered, v.variant('kind', [
  v.object({ kind: v.literal('welcome'), visitors: v.optional(v.string()), ...scriptChoice }),
  v.object({
    kind: PeopleKind,
    people: People,
    ...scriptChoice,
  }),
  // One block per office, such as deacon, so a script can say the office once for everyone in it.
  v.object({ kind: v.literal('ordinations'), office: v.optional(v.string()), people: People, ...scriptChoice }),
  v.object({ kind: OrdinanceKind, name: v.string(), givenBy: v.optional(v.string()), ...scriptChoice }),
  v.object({ kind: WordingKind, ...scriptChoice }),
  v.object({ kind: v.literal('other'), heading: v.string(), ...scriptChoice }), // its text is `wording`
])])
export type Block = v.InferOutput<typeof Block>

export const ConductingEntry = v.union([
  Block,
  v.intersect([Saved, v.variant('kind', [
    v.object({ kind: v.literal('itemScript'), ...scriptChoice }), // its id is the program item's id
    v.object({ id: v.literal('set'), kind: v.literal('set'), set: v.string() }), // chosen for the week; empty is the ward's
  ])]),
])
export type ConductingEntry = v.InferOutput<typeof ConductingEntry>

// Bishopric file, Scripts and Config tabs

/** A script is for one kind of block or program item. Each section has its own kind, because they need different words. */
export const ScriptKind = v.picklist([
  'welcome',
  ...PeopleKind.options,
  'ordinations',
  ...OrdinanceKind.options,
  ...WordingKind.options,
  'other',
  'hymn',
  'prayer',
  'speaker',
  'musicalNumber',
  'custom',
  ...SectionName.options,
])
export type ScriptKind = v.InferOutput<typeof ScriptKind>

export const Script = v.object({
  ...Ordered.entries,
  kind: ScriptKind,
  title: v.string(),
  text: v.string(),
  set: v.string(), // empty is the ward's
})
export type Script = v.InferOutput<typeof Script>

export const ScriptSets = v.object({
  ...saved,
  id: v.literal('sets'),
  // A set uses the ward’s scripts where it has none, unless `useWard` is false.
  sets: v.array(v.object({ id: Id, name: v.string(), useWard: v.optional(v.boolean()) })),
})
export type ScriptSets = v.InferOutput<typeof ScriptSets>
