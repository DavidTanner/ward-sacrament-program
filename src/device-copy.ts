// The copy of a ward's conducting page kept on the device, so it opens without internet. See "Without internet" in docs/conducting.md.
import * as v from 'valibot'
import { hasUnsaved } from './autosave'
import type { Bishopric } from './conducting'
import { todayIn } from './dates'
import { config, type Program } from './draft'
import { WardFile } from './public-file'
import { BISHOPRIC, PROGRAM, type Entry } from './sheet-store'

const PREFIX = 'offline '

export interface Copy {
  /** When the files were last read from Google. */
  savedAt: number
  files: { program: string, bishopric: string }
  program: Program
  bishopric: Bishopric
}

const Id = WardFile.entries.publicFileId
const rows = <S extends v.GenericSchema>(schema: S) => v.array(v.tuple([v.string(), v.array(schema)]))
const Stored = v.object({
  savedAt: v.number(),
  files: v.object({ program: Id, bishopric: Id }),
  program: v.object({ Weeks: rows(PROGRAM.Weeks), Config: rows(PROGRAM.Config) }),
  bishopric: v.object({ Weeks: rows(BISHOPRIC.Weeks), Config: rows(BISHOPRIC.Config), Scripts: rows(BISHOPRIC.Scripts) }),
})

/** The ward's copy, after deleting the Sundays that are over. */
export function readCopy(slug: string, now: Date): Copy | undefined {
  const found = readStored(slug)
  if (found) keepCopy(slug, found, now)
  return readStored(slug)
}

/**
 * Keeps the Sundays from today on, and older ones with edits that aren't saved yet. Only entries that are in the sheet:
 * a week's usual blocks are saved with its first edit, and that needs the page to know the week isn't in the sheet.
 * False if the device has no room.
 */
export function keepCopy(slug: string, { savedAt, files, program, bishopric }: Copy, now: Date): boolean {
  const today = todayIn(config(program, 'ward')?.timeZone ?? 'UTC', now)
  const saved = (tab: Map<string, Entry[]>, isWeeks = false) => [...tab].flatMap(([key, entries]) => {
    const inSheet = entries.filter(entry => entry.v > 0)
    const isCurrent = !isWeeks || key >= today || hasUnsaved(files.bishopric, key)
    return inSheet.length > 0 && isCurrent ? [[key, inSheet]] : []
  })
  try {
    localStorage.setItem(PREFIX + slug, JSON.stringify({
      savedAt,
      files,
      program: { Weeks: saved(program.Weeks, true), Config: saved(program.Config) },
      bishopric: { Weeks: saved(bishopric.Weeks, true), Config: saved(bishopric.Config), Scripts: saved(bishopric.Scripts) },
    }))
    return true
  }
  catch {
    return false
  }
}

/** Deletes every ward's copy and the app's files. Edits that aren't saved yet stay until they are. */
export async function removeCopies(): Promise<void> {
  for (const name of Object.keys(localStorage)) {
    if (name.startsWith(PREFIX)) localStorage.removeItem(name)
  }
  if ('serviceWorker' in navigator) {
    for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister()
  }
  if ('caches' in window) {
    for (const name of await caches.keys()) await caches.delete(name)
  }
}

function readStored(slug: string): Copy | undefined {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(PREFIX + slug) ?? 'null')
    // An older app's copy may no longer fit.
    if (!v.is(Stored, stored)) return undefined
    const { program, bishopric } = stored
    return {
      ...stored,
      program: { Weeks: new Map(program.Weeks), Config: new Map(program.Config), Announcements: new Map(), images: [] },
      bishopric: { Weeks: new Map(bishopric.Weeks), Config: new Map(bishopric.Config), Scripts: new Map(bishopric.Scripts) },
    }
  }
  catch {
    return undefined
  }
}
