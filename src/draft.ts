// Turns a ward's entries, as the Program file holds them, into the program as it would be published.
import * as v from 'valibot'
import { chooseAnnouncements } from './announcements'
import { ItemEntry, type Announcement, type ConfigEntry, type WeekEntry } from './entries'
import type { LabelKey } from './labels'
import { FORMAT_VERSION, OfficerRole, PublicDocument, type Display, type Item, type Theme } from './schema'

/** From `loadEntries`, with the images. */
export interface Program {
  Weeks: Map<string, WeekEntry[]>
  Config: Map<string, ConfigEntry[]>
  Announcements: Map<string, Announcement[]>
  images: PublicDocument['images']
}

/** Until the ward chooses its own in Settings. */
export const defaultTheme: Theme = { preset: 'classic', fonts: 'garamond', accent: '#2F5447', divider: 'flourish', rows: 'dots', coverShape: 'banner', announcements: 'sections' }
export const defaultDisplay: Display = { officers: OfficerRole.options, hymns: 'numberAndTitle', coverSubtitle: 'Sacrament Meeting' }

export function config<Id extends ConfigEntry['id']>(program: Program, id: Id): Extract<ConfigEntry, { id: Id }> | undefined {
  return program.Config.get(id)?.[0] as Extract<ConfigEntry, { id: Id }> | undefined
}

/** One week as a Public document. Private fields, such as who changed an entry, are left out. */
export function toDocument(program: Program, date: string, entries: WeekEntry[]): PublicDocument {
  const week = entries.find(entry => entry.kind === 'week')
  const officers: Record<string, string | undefined> = Object.fromEntries(OfficerRole.options.map(role => [role, officerName(program, entries, role)]))
  return publicDocument(program, [{
    ...week,
    date,
    officers,
    items: sortItems(entries),
    sections: chooseAnnouncements([...program.Announcements.values()].flat(), config(program, 'sections')?.sections ?? [], date),
  }])
}

/** The Public file: the latest published week before `today`, and every one from `today` on. Drafts are left out. */
export function toPublicFile(program: Program, today: string): PublicDocument {
  const published = [...program.Weeks.values()].flat().flatMap(entry => entry.kind === 'published' ? entry.snapshot : [])
  const weeks = published.sort((a, b) => a.date.localeCompare(b.date))
  const before = weeks.filter(({ date }) => date < today).at(-1)
  return publicDocument(program, weeks.filter(week => week === before || week.date >= today))
}

/** The ward's settings, with today's theme on every week. */
function publicDocument(program: Program, weeks: object[]): PublicDocument {
  const theme = config(program, 'theme') ?? defaultTheme
  return v.parse(PublicDocument, {
    formatVersion: FORMAT_VERSION,
    ward: config(program, 'ward'),
    labels: config(program, 'labels')?.labels ?? {},
    display: config(program, 'display') ?? defaultDisplay,
    contacts: config(program, 'contacts')?.contacts ?? [],
    missionaries: config(program, 'missionaries')?.missionaries ?? [],
    images: program.images.filter(({ id }) => id === theme.cover || id === theme.extraPage),
    weeks: weeks.map(week => ({ ...week, theme })),
  })
}

export function sortItems(entries: WeekEntry[]): ItemEntry[] {
  return entries.filter(entry => v.is(ItemEntry, entry)).sort((a, b) => a.order - b.order)
}

/** The week's own name, or else the ward's usual chorister or accompanist. An empty name is nobody this week. */
export function officerName(program: Program, entries: WeekEntry[], role: OfficerRole): string | undefined {
  const own = entries.find(entry => entry.kind === 'officer' && entry.id === role)
  if (own?.kind === 'officer') return own.name
  return role === 'chorister' || role === 'accompanist' ? config(program, 'officers')?.[role] : undefined
}

/** What a person knows an item as, such as "Opening Hymn". */
export function itemTitle(item: Item, labels: Record<LabelKey, string>): string {
  switch (item.kind) {
    case 'hymn':
      return labels[`${item.role}Hymn`]
    case 'prayer':
      return labels[`${item.role}Prayer`]
    case 'speaker':
      return item.youth ? labels.youthSpeaker : labels.speaker
    case 'musicalNumber':
      return labels.musicalNumber
    case 'section':
      return labels[item.name]
    case 'custom':
      return item.label
  }
}

/** The entries nobody has filled in yet, in program order. Only a reminder. */
export function findMissing(program: Program, entries: WeekEntry[], labels: Record<LabelKey, string>): { id: string, title: string }[] {
  if (entries.some(entry => entry.kind === 'week' && entry.type === 'noMeeting')) return []
  const officers = OfficerRole.options.filter((role) => {
    const name = officerName(program, entries, role)
    // For the music, an empty name means nobody this week.
    return role === 'presiding' || role === 'conducting' ? !name?.trim() : name === undefined
  })
  return [
    ...officers.map(role => ({ id: role, title: labels[role] })),
    ...sortItems(entries).filter(isEmpty).map(item => ({ id: item.id, title: itemTitle(item, labels) })),
  ]
}

function isEmpty(item: ItemEntry): boolean {
  switch (item.kind) {
    case 'hymn':
      return !item.number && !item.title.trim()
    case 'prayer':
    case 'speaker':
      return !item.name?.trim()
    case 'musicalNumber':
      return !item.performers.trim()
    case 'custom':
      return !item.text.trim()
    case 'section':
      return false
  }
}
