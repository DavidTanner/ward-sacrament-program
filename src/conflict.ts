// Combines two people's changes to one entry. The rules are in docs/storage.md.
import type { Entry } from './sheet-store'

/** `null` is an entry that isn't there, such as a removed one. */
export interface Versions {
  /** What the page loaded, or for a new week the default entry. */
  loaded: Entry | null
  /** What is in the sheet now. */
  current: Entry | null
  /** What the editor has now. */
  mine: Entry | null
  /** What this page tried to save without getting a reply. Any one of these may have arrived. */
  sent?: (Entry | null)[]
}

/** The whole entry, when one person changed it and the other removed it. */
export const WHOLE = 'whole entry'

/** By field name, or `WHOLE`. */
export type Picks = Partial<Record<string, 'mine' | 'current'>>

// Asking about these makes no sense to a person. `order` is a number such as 2.5, and a snapshot is a whole program.
const LATER_WINS = ['order', 'snapshot']

/**
 * `ask` has the fields that both changed and that have no pick yet. Once it is empty, `entry` is the result,
 * to be saved with `loaded` as the version in the sheet, unless `save` is false: then the sheet has it already.
 */
export function mergeEntry({ loaded, current, mine, sent = [] }: Versions, picks: Picks = {}) {
  const ask: string[] = []
  const entry = combine()
  return {
    ask,
    loaded: current?.v ?? 0,
    // Never lower than any version of this entry, so an old copy elsewhere can't pass the version check.
    entry: entry && { ...entry, v: Math.max(...[loaded, current, mine].map(version => version?.v ?? 0)) },
    save: !isSame(entry, current),
  }

  function combine(): Entry | null {
    // If one of our saves did arrive, the entry in the sheet is where the editor continued from.
    const before = sent.some(version => isSame(version, current)) ? current : loaded
    if (isSame(before, current)) return mine
    if (isSame(before, mine)) return current
    if (!current || !mine) {
      if (current === mine) return null
      if (!picks[WHOLE]) ask.push(WHOLE)
      return picks[WHOLE] === 'current' ? current : mine
    }
    const [was, theirs, ours] = [before ?? {}, current, mine].map(version => new Map<string, unknown>(Object.entries(version)))
    const result = new Map(theirs)
    for (const field of fieldsOf(before, current, mine)) {
      const value = ours?.get(field)
      if (isEqual(value, theirs?.get(field)) || isEqual(value, was?.get(field))) continue
      const onlyOurs = isEqual(theirs?.get(field), was?.get(field))
      if (onlyOurs || LATER_WINS.includes(field) || picks[field] === 'mine') result.set(field, value)
      else if (!picks[field]) ask.push(field)
    }
    return { ...Object.fromEntries(result), id: mine.id, v: 0 }
  }
}

/** Every field except those that change with each save. */
function fieldsOf(...versions: (Entry | null)[]): string[] {
  const fields = new Set(versions.flatMap(version => Object.keys(version ?? {})))
  return [...fields].filter(field => !['v', 'changedAt', 'changedBy'].includes(field))
}

export function isSame(a: Entry | null, b: Entry | null): boolean {
  if (!a || !b) return a === b
  return fieldsOf(a, b).every(field => isEqual(a[field as keyof Entry], b[field as keyof Entry]))
}

/** As the sheet stores them, where `undefined` is no field at all. */
function isEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
