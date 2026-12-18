// Undo and Redo for this visit's changes in the program editor. The rules are in docs/editing.md#undo.
import { isSame, mergeEntry } from './conflict'
import { askConflicts } from './conflict-screen'
import { button, element } from './page-elements'
import type { Entry } from './sheet-store'

/** What the editor saves through, such as autosave. */
interface Store {
  entries(tab: string, key: string): Entry[]
  edit(tab: string, key: string, id: string, entry: Entry | null, givesWay?: boolean): void
}

/** One entry's part of a step. `null` is no entry. With `givesWay`, a removal keeps what someone else put there since. */
interface Change { tab: string, key: string, id: string, before: Entry | null, after: Entry | null, givesWay: boolean }

/** One field edit, add, remove, move, week type change or set removal. `box` is where the editor was typing. */
export interface Step { changes: [Change, ...Change[]], box: Element | null }

/** Settings aren't covered, so only the program editor uses this. `onChange` shows the step's entries again. */
export function undoSteps(store: Store, title: (tab: string, entry: Entry) => string, onChange: (change: Change) => Promise<void>) {
  const done: Step[] = []
  const undone: Step[] = []
  const undo = button('Undo', () => void go(true))
  const redo = button('Redo', () => void go(false))
  const status = element('output')
  enable()
  document.addEventListener('keydown', (event) => {
    if (!undo.isConnected || !(event.ctrlKey || event.metaKey) || event.altKey) return
    // While typing, Ctrl/Cmd+Z is the browser's own.
    if (event.target instanceof Element && event.target.closest('input, textarea, dialog')) return
    const key = event.key.toLowerCase()
    if (key !== 'z' && !(key === 'y' && event.ctrlKey)) return
    event.preventDefault()
    void go(key === 'z' && !event.shiftKey)
  })

  return { buttons: [undo, redo, status], edit, editAll }

  /** Changes an entry, and keeps the step. Typing in one box is one step. */
  function edit(tab: string, key: string, id: string, entry: Entry | null): void {
    const box = document.activeElement
    const top = done.at(-1)
    // Only a single edit has a box, so a step typed in has one change.
    const typed = top?.changes[0]
    const typing = box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement
    if (typing && top?.box === box && typed?.tab === tab && typed.key === key && typed.id === id) {
      typed.after = entry
      if (isSame(typed.before, entry)) done.pop()
    }
    else {
      const before = now(tab, key, id)
      if (!isSame(before, entry)) done.push({ changes: [{ tab, key, id, before, after: entry, givesWay: false }], box })
    }
    undone.length = 0
    enable()
    store.edit(tab, key, id, entry)
  }

  /** Changes several entries as one step, such as for a week type change or removing a set. With `givesWay`, its removals give way to anyone who filled the entry in since. */
  function editAll(entries: { tab: string, key: string, id: string, entry: Entry | null }[], givesWay: boolean): void {
    const [first, ...rest] = entries
      .map(({ tab, key, id, entry }) => ({ tab, key, id, before: now(tab, key, id), after: entry, givesWay }))
      .filter(({ before, after }) => !isSame(before, after))
    if (!first) return
    done.push({ changes: [first, ...rest], box: null })
    undone.length = 0
    enable()
    for (const { tab, key, id, after } of [first, ...rest]) store.edit(tab, key, id, after, givesWay)
  }

  async function go(back: boolean): Promise<void> {
    const [from, to] = back ? [done, undone] : [undone, done]
    const step = from.pop()
    if (!step) return
    // Anything changed since, such as by someone else, is kept or asked about, as when saving.
    const conflicts = step.changes.map((change) => {
      const { tab, key, id, before, after, givesWay } = change
      const [was, is] = back ? [before, after] : [after, before]
      const current = now(tab, key, id)
      const entry = was ?? is
      // A type change doesn't add or remove an entry that someone else changed since.
      const mine = givesWay && (!was || !is) && !isSame(current, is) ? current : was
      return { change, title: entry ? title(tab, entry) : '', versions: { loaded: is, current, mine } }
    })
    const picks = await askConflicts(conflicts)
    for (const [index, { change: { tab, key, id, givesWay }, versions }] of conflicts.entries()) {
      store.edit(tab, key, id, mergeEntry(versions, picks[index]).entry, givesWay)
    }
    to.push(step)
    enable()
    status.textContent = `${back ? 'Undid' : 'Redid'} ${conflicts[0]?.title ?? ''}`
    await onChange(step.changes[0])
    // The button or box that had the keyboard may have been drawn again.
    if (document.activeElement === document.body) (back ? undo : redo).focus()
  }

  function now(tab: string, key: string, id: string): Entry | null {
    return store.entries(tab, key).find(entry => entry.id === id) ?? null
  }

  /** Not `disabled`, which would take the keyboard focus away. */
  function enable(): void {
    undo.setAttribute('aria-disabled', String(done.length === 0))
    redo.setAttribute('aria-disabled', String(undone.length === 0))
  }
}
