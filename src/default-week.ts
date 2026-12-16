import type { ItemEntry, WeekEntry } from './entries'
import type { WeekType } from './schema'

// The same entry has the same order in every type, so changing the type keeps the list in order.

const opening: ItemEntry[] = [
  { id: 'openingHymn', v: 0, order: 1, kind: 'hymn', role: 'opening', title: '' },
  { id: 'openingPrayer', v: 0, order: 2, kind: 'prayer', role: 'opening' },
  { id: 'business', v: 0, order: 3, kind: 'section', name: 'business' },
  { id: 'sacramentHymn', v: 0, order: 4, kind: 'hymn', role: 'sacrament', title: '' },
  { id: 'sacrament', v: 0, order: 5, kind: 'section', name: 'sacrament' },
]

const speakers: ItemEntry[] = [
  { id: 'youthSpeaker', v: 0, order: 6, kind: 'speaker', youth: true, name: '' },
  { id: 'speaker1', v: 0, order: 7, kind: 'speaker', name: '' },
  { id: 'musicalNumber', v: 0, order: 8, kind: 'musicalNumber', performers: '' },
  { id: 'speaker2', v: 0, order: 9, kind: 'speaker', name: '' },
]

const closing: ItemEntry[] = [
  { id: 'closingHymn', v: 0, order: 10, kind: 'hymn', role: 'closing', title: '' },
  { id: 'closingPrayer', v: 0, order: 11, kind: 'prayer', role: 'closing' },
]

const items: Record<WeekType, ItemEntry[]> = {
  regular: [...opening, ...speakers, ...closing],
  fast: [...opening, { id: 'testimonies', v: 0, order: 6, kind: 'section', name: 'testimonies' }, ...closing],
  wardConference: [...opening, ...speakers, ...closing],
  primary: [...opening, { id: 'primaryPresentation', v: 0, order: 6, kind: 'section', name: 'primaryPresentation' }, ...closing],
  noMeeting: [],
}

/** A new week, not saved yet. It has no chorister or accompanist: those come from Settings. */
export function defaultWeek(type: WeekType): WeekEntry[] {
  return structuredClone([
    { id: 'week', v: 0, kind: 'week', type },
    { id: 'presiding', v: 0, kind: 'officer', name: '' },
    { id: 'conducting', v: 0, kind: 'officer', name: '' },
    ...items[type],
  ])
}

/** What a Sunday nobody has edited starts as: General Conference in April and October, and otherwise a fast Sunday first in the month. */
export function startingWeek(date: string): WeekEntry[] {
  const [, month, day] = date.split('-')
  if (Number(day) > 7) return defaultWeek('regular')
  if (month !== '04' && month !== '10') return defaultWeek('fast')
  return defaultWeek('noMeeting').map(entry => entry.kind === 'week' ? { ...entry, reason: 'generalConference' } : entry)
}
