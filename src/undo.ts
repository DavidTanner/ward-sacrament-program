// Undo and Redo for this visit's changes in the program editor. The rules are in docs/editing.md#undo.
import { isSame, mergeEntry } from './conflict'
import { askConflicts } from './conflict-screen'
import { button, element } from './page-elements'
import type { Entry } from './sheet-store'

/** What the editor saves through, such as autosave. */
interface Store {
  entries(tab: string, key: string): Entry[]
  edit(tab: string, key: string, id: string, entry: Entry | null): void
}

/** One field edit, add, remove or move. `null` is no entry. `box` is where the editor was typing. */
export interface Step { tab: string, key: string, id: string, before: Entry | null, after: Entry | null, box: Element | null }

/** Settings aren't covered, so only the program editor uses this. `onChange` shows the step's entry again. */
export function undoSteps(store: Store, title: (tab: string, entry: Entry) => string, onChange: (step: Step) => Promise<void>) {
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

  return { buttons: [undo, redo, status], edit }

  /** Changes an entry, and keeps the step. Typing in one box is one step. */
  function edit(tab: string, key: string, id: string, entry: Entry | null): void {
    const box = document.activeElement
    const top = done.at(-1)
    const typing = box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement
    if (typing && top?.box === box && top.tab === tab && top.key === key && top.id === id) {
      top.after = entry
      if (isSame(top.before, entry)) done.pop()
    }
    else {
      const before = now(tab, key, id)
      if (!isSame(before, entry)) done.push({ tab, key, id, before, after: entry, box })
    }
    undone.length = 0
    enable()
    store.edit(tab, key, id, entry)
  }

  async function go(back: boolean): Promise<void> {
    const [from, to] = back ? [done, undone] : [undone, done]
    const step = from.pop()
    if (!step) return
    const { tab, key, id } = step
    const [was, is] = back ? [step.before, step.after] : [step.after, step.before]
    // Anything changed since, such as by someone else, is kept or asked about, as when saving.
    const versions = { loaded: is, current: now(tab, key, id), mine: was }
    const entry = was ?? is
    const name = entry ? title(tab, entry) : ''
    const [picks] = await askConflicts([{ title: name, versions }])
    store.edit(tab, key, id, mergeEntry(versions, picks).entry)
    to.push(step)
    enable()
    status.textContent = `${back ? 'Undid' : 'Redid'} ${name}`
    await onChange(step)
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
