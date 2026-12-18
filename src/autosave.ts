// Keeps a file's entries in memory and saves edits by itself. The rules are in docs/editing.md.
import * as v from 'valibot'
import { isSame, mergeEntry } from './conflict'
import { askConflicts } from './conflict-screen'
import { button } from './page-elements'
import { NewerFormatError, saveEntries, type Entry, type Tabs } from './sheet-store'

const PAUSE = 2000

interface Place { tab: string, key: string, id: string }

/** One entry. `null` is none, such as after removing it. */
interface Slot extends Place {
  /** As it was last seen in the sheet, or in the default list of a week that isn't in the sheet yet. */
  loaded: Entry | null
  /** What the editor has now. */
  mine: Entry | null
  /** Saves that got no reply, so they may have arrived. */
  sent: (Entry | null)[]
  /** The highest version seen. The page may pass an older copy, and using a version twice would hide a conflict. */
  highest: number
}

interface Options<T extends Tabs> {
  fileId: string
  tabs: T
  /** From `loadEntries`. */
  loaded: Record<keyof T, Map<string, Entry[]>>
  /** What the editor knows an entry as, such as "Opening Hymn". */
  title: (tab: string, entry: Entry) => string
  /** Entries changed other than by `edit`, so the page has to show them again. */
  onChange: () => void
}

export function autosave<T extends Tabs>({ fileId, tabs, loaded, title, onChange }: Options<T>) {
  const slots = new Map<string, Slot>()
  /** The default lists of weeks that aren't in the sheet yet. */
  const newWeeks = new Map<string, Entry[]>()
  const prefix = `unsaved ${fileId} `
  let timer: ReturnType<typeof setTimeout> | undefined
  let queue = Promise.resolve(true)

  const bar = document.createElement('div')
  const status = document.createElement('output')
  const retry = button('Retry', () => void save())
  retry.hidden = true
  bar.append(status, retry)

  for (const [tab, rows] of Object.entries<Map<string, Entry[]>>(loaded)) {
    for (const [key, entries] of rows) {
      for (const entry of entries) addSlot({ tab, key, id: entry.id }, entry)
    }
  }
  offerUnsaved()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && changedSlots().length > 0) void save()
  })

  return { bar, rows, entries, start, edit, save }

  /** A tab's entries by row key, with the edits, as `loadEntries` gives them. */
  function rows<Title extends keyof T & string>(tab: Title): Map<string, v.InferInput<T[Title]>[]> {
    const found = new Map<string, v.InferInput<T[Title]>[]>()
    for (const { tab: each, key, mine } of slots.values()) {
      if (each !== tab || !mine) continue
      const list = found.get(key)
      if (list) list.push(mine)
      else found.set(key, [mine])
    }
    return found
  }

  function entries<Title extends keyof T & string>(tab: Title, key: string): v.InferInput<T[Title]>[] {
    return [...slots.values()].flatMap(slot => slot.tab === tab && slot.key === key && slot.mine ? slot.mine : [])
  }

  /** Shows a week that isn't in the sheet yet. The list is saved with the week's first edit. */
  function start(date: string, list: Entry[]): void {
    if ([...slots.values()].some(({ tab, key }) => tab === 'Weeks' && key === date)) return
    newWeeks.set(date, list)
    for (const entry of list) addSlot({ tab: 'Weeks', key: date, id: entry.id }, entry)
  }

  /** Adds, changes or, with `null`, removes an entry. */
  function edit<Title extends keyof T & string>(tab: Title, key: string, id: string, entry: v.InferInput<T[Title]> | null): void {
    const slot = slots.get(slotKey({ tab, key, id })) ?? addSlot({ tab, key, id }, null)
    slot.mine = entry && { ...entry, v: Math.max(entry.v, slot.highest) }
    keepOnDevice(slot)
    saveSoon()
  }

  /** Saves now, after any save that is running. False if something could not be saved. */
  function save(): Promise<boolean> {
    clearTimeout(timer)
    // One at a time, or two new entries could pick the same empty cell.
    queue = queue.then(run)
    return queue
  }

  function saveSoon(): void {
    show('Not saved yet')
    clearTimeout(timer)
    timer = setTimeout(() => void save(), PAUSE)
  }

  async function run(): Promise<boolean> {
    try {
      let result = 'again'
      while (result === 'again') result = await saveOnce()
      if (result !== 'done') {
        show(result, true)
        return false
      }
      show(changedSlots().length > 0 ? 'Not saved yet' : 'Saved')
      return true
    }
    catch (error) {
      console.error(error)
      if (error instanceof NewerFormatError) show('Not saved. Reload the page to get the newest version of this app.')
      else show('Not saved', true)
      return false
    }
  }

  /** `again` after a conflict was settled. Anything but `again` and `done` is a message for the editor. */
  async function saveOnce(): Promise<string> {
    const batch = changedSlots()
    if (batch.length === 0) return 'done'
    show('Saving…')
    for (const slot of batch) {
      slot.sent.push(slot.mine)
      keepOnDevice(slot)
    }
    const dates = new Set(batch.filter(({ tab }) => tab === 'Weeks').map(({ key }) => key))
    const weeks = [...newWeeks].filter(([date]) => dates.has(date)).map(([date, list]) => ({ date, entries: list }))
    const changes = batch.map(({ tab, key, id, loaded, mine }) => ({ tab, key, id, loaded: loaded?.v ?? 0, ...mine && { entry: mine } }))
    const results = await saveEntries(fileId, tabs, changes, weeks)
    for (const { date } of weeks) newWeeks.delete(date)

    const conflicts = []
    let message = 'done'
    for (const result of results) {
      const slot = slots.get(slotKey(result.change))
      if (!slot) continue
      if (result.status === 'saved') {
        settle(slot, result.entry ?? null, slot.mine)
      }
      else if (result.status === 'tooLong') {
        slot.sent.pop()
        message = `Not saved: “${titleOf(slot)}” is too long`
      }
      else {
        conflicts.push({ slot, title: titleOf(slot), versions: { ...slot, current: result.current ?? null } })
      }
    }
    if (conflicts.length === 0) return message
    const picks = await askConflicts(conflicts)
    for (const [index, { slot, versions }] of conflicts.entries()) settle(slot, versions.current, mergeEntry(versions, picks[index]).entry)
    onChange()
    return 'again'
  }

  /** Only the version comes from the sheet: the editor may have typed more since. */
  function settle(slot: Slot, inSheet: Entry | null, mine: Entry | null): void {
    slot.loaded = inSheet
    slot.highest = Math.max(slot.highest, mine?.v ?? 0, inSheet?.v ?? 0)
    slot.mine = mine && { ...mine, v: slot.highest }
    slot.sent = []
    keepOnDevice(slot)
  }

  function changedSlots(): Slot[] {
    return [...slots.values()].filter(isChanged)
  }

  function addSlot({ tab, key, id }: Place, entry: Entry | null): Slot {
    const slot = { tab, key, id, loaded: entry, mine: entry, sent: [], highest: entry?.v ?? 0 }
    slots.set(slotKey(slot), slot)
    return slot
  }

  function titleOf({ tab, loaded, mine }: Slot): string {
    const entry = mine ?? loaded
    return entry ? title(tab, entry) : ''
  }

  function show(text: string, canRetry = false): void {
    status.textContent = text
    retry.hidden = !canRetry
  }

  function keepOnDevice(slot: Slot): void {
    const { key, loaded, mine, sent } = slot
    try {
      if (isChanged(slot)) localStorage.setItem(prefix + slotKey(slot), JSON.stringify({ loaded, mine, sent, week: newWeeks.get(key) }))
      else localStorage.removeItem(prefix + slotKey(slot))
    }
    catch {
      // Storage is full or turned off. The edit is still saved to the sheet.
    }
  }

  /** Edits from an earlier visit that never reached the sheet. */
  function offerUnsaved(): void {
    const unsaved = readDevice()
    if (unsaved.length === 0) return
    const offer = document.createElement('p')
    offer.append(
      'Some of your changes from last time weren’t saved. ',
      button('Use them', () => {
        for (const { place, week, ...kept } of unsaved) {
          if (week) start(place.key, week)
          const slot = slots.get(slotKey(place)) ?? addSlot(place, null)
          // Not over what was typed since. The version check finds what others changed.
          if (!isChanged(slot)) Object.assign(slot, kept)
        }
        offer.remove()
        onChange()
        void save()
      }),
      button('Discard them', () => {
        for (const { place } of unsaved) {
          const slot = slots.get(slotKey(place))
          if (!slot || !isChanged(slot)) localStorage.removeItem(prefix + slotKey(place))
        }
        offer.remove()
      }),
    )
    bar.append(offer)
  }

  function readDevice() {
    try {
      return Object.keys(localStorage).filter(name => name.startsWith(prefix)).flatMap((name) => {
        const [tab = '', key = '', id = ''] = JSON.parse(name.slice(prefix.length)) as string[]
        const schema = tabs[tab]
        if (!schema) return []
        const kept: unknown = JSON.parse(localStorage.getItem(name) ?? '')
        const Kept = v.object({ loaded: v.nullable(schema), mine: v.nullable(schema), sent: v.array(v.nullable(schema)), week: v.optional(v.array(schema)) })
        // An older app's entry may no longer be valid, and would keep everything else from being saved.
        return v.is(Kept, kept) ? { place: { tab, key, id }, ...kept } : []
      })
    }
    catch {
      return []
    }
  }
}

/** Also when a save got no reply and the editor has since put everything back: the sheet may hold that save. */
function isChanged({ loaded, mine, sent }: Slot): boolean {
  return sent.length > 0 || !isSame(loaded, mine)
}

function slotKey({ tab, key, id }: Place): string {
  return JSON.stringify([tab, key, id])
}
