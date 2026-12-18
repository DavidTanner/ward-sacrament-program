// The Scripts view of the conducting page: the ward's scripts and one set per person. See "Script library" in docs/conducting.md.
import * as v from 'valibot'
import { kindNames, plain, scriptBlanks, unknownBlank, type Bishopric } from './conducting'
import { ScriptKind, type Script, type ScriptSets } from './entries'
import { button, element } from './page-elements'
import { orderBetween } from './week-editor'

/** Edits through Undo, so each one can be taken back. */
interface Editing {
  live: () => Bishopric
  edit: (tab: string, key: string, id: string, entry: Script | ScriptSets | null) => void
  editAll: (entries: { tab: string, key: string, id: string, entry: Script | ScriptSets | null }[], givesWay: boolean) => void
}

const NOTE = 'Everyone in the bishopric can read and change every set, because Google shares the whole file. Please don’t include the sacrament prayers or the words of an ordinance.'

export function scriptLibrary({ live, edit, editAll }: Editing) {
  const page = element('div', 'script-library')
  /** The set shown. Empty is the ward's. */
  let shown = ''
  let open: string | undefined
  /** Words with a blank no week can fill, kept here until it's fixed, because they aren't saved. */
  const drafts = new Map<string, string>()
  return { page, draw, isOpen: (id: string) => id === open }

  function sets(): ScriptSets {
    return live().Config.get('sets')?.[0] ?? { id: 'sets', v: 0, sets: [] }
  }

  function scripts(): Script[] {
    return [...live().Scripts.values()].flat()
  }

  // shortcut: every set is in one cell, so two people adding or renaming sets in the same minute are asked to pick one list, and scripts of a set left out are hidden. Give each set its own entry if wards hit this.
  function changeSets(update: (list: ScriptSets['sets']) => ScriptSets['sets']): void {
    const now = sets()
    edit('Config', 'sets', 'sets', { ...now, sets: update(now.sets) })
  }

  /** Changes a script as it is now: a refresh may have taken in someone else's change since it was drawn. */
  function change(id: string, update: (script: Script) => Script): void {
    const now = scripts().find(script => script.id === id)
    if (now) edit('Scripts', id, id, update(now))
  }

  /** Why a set can't have this name, if it can't. */
  function nameProblem(name: string, id: string): string {
    if (!plain(name)) return 'A set needs a name.'
    return sets().sets.some(set => set.id !== id && plain(set.name) === plain(name)) ? 'Another set has this name.' : ''
  }

  /** Draws the view again, and puts the keyboard on `focus`. */
  function draw(focus?: string): void {
    const all = sets().sets
    if (!all.some(({ id }) => id === shown)) shown = ''
    const list = scripts().filter(({ set }) => set === shown).sort((a, b) => kindAt(a) - kindAt(b) || a.order - b.order)
    if (!list.some(({ id }) => id === open)) open = undefined

    const choice = document.createElement('select')
    for (const { id, name } of [{ id: '', name: 'Ward' }, ...all]) choice.add(new Option(name, id))
    choice.value = shown
    choice.dataset.focus = 'set'
    choice.addEventListener('change', () => {
      shown = choice.value
      draw('[data-focus="set"]')
    })
    const pick = element('div', 'week-add')
    pick.append(labelled('Set', choice))
    const set = all.find(({ id }) => id === shown)

    const steps = element('ol', 'conducting-steps')
    steps.setAttribute('role', 'list')
    for (const [at, script] of list.entries()) {
      const item = element('li')
      const toggle = button(`${kindNames[script.kind]}: ${script.title.trim() || 'No title'}`, () => {
        open = open === script.id ? undefined : script.id
        draw(open ? '.conducting-steps input' : `[data-entry="${CSS.escape(script.id)}"]`)
      })
      toggle.dataset.entry = script.id
      toggle.setAttribute('aria-expanded', String(open === script.id))
      const heading = element('h2')
      heading.append(toggle)
      item.append(heading)
      if (list.findIndex(({ kind }) => kind === script.kind) === at && list.filter(({ kind }) => kind === script.kind).length > 1) item.append(element('p', 'script-note', 'Used first'))
      const draft = drafts.get(script.id)
      if (draft !== undefined) item.append(element('p', 'script-note', 'Not saved until a blank is fixed'))
      item.append(open === script.id ? scriptFields(script, list) : element('p', 'script-text', draft ?? script.text))
      steps.append(item)
    }

    page.replaceChildren(
      element('p', 'conducting-statement', NOTE),
      pick,
      ...set ? [setFields(set)] : [element('p', '', 'Used when no set has the name of who is conducting, and where a set has no script of its own.')],
      steps,
      ...list.length === 0 ? [element('p', '', 'No scripts here yet. Steps without one show only their heading and names.')] : [],
      scriptAdder(),
      setAdder(),
    )
    if (focus) page.querySelector<HTMLElement>(focus)?.focus()
  }

  function setFields(set: ScriptSets['sets'][number]): HTMLElement {
    const box = element('div', 'week-fields')
    const problem = element('output')
    const name = document.createElement('input')
    name.value = set.name
    name.addEventListener('input', () => {
      problem.textContent = nameProblem(name.value, set.id)
      if (!problem.textContent) changeSets(list => list.map(each => each.id === set.id ? { ...each, name: name.value } : each))
    })
    const useWard = document.createElement('input')
    useWard.type = 'checkbox'
    useWard.checked = set.useWard !== false
    useWard.addEventListener('change', () => {
      changeSets(list => list.map(each => each.id === set.id ? { ...each, useWard: useWard.checked } : each))
    })
    const ward = element('label', 'script-check')
    ward.append(useWard, 'Use the ward’s scripts where mine has none')
    const remove = button('Remove set', () => {
      const gone = scripts().filter(script => script.set === set.id)
      const count = gone.length === 1 ? '1 script' : `${String(gone.length)} scripts`
      if (!confirm(`Remove the set “${set.name}” and its ${count}?`)) return
      editAll([
        { tab: 'Config', key: 'sets', id: 'sets', entry: { ...sets(), sets: sets().sets.filter(each => each.id !== set.id) } },
        ...gone.map(({ id }) => ({ tab: 'Scripts', key: id, id, entry: null })),
      ], false)
      draw('[data-focus="set"]')
    })
    box.append(labelled('Name, as the program shows who is conducting', name), problem, ward, remove)
    return box
  }

  function scriptFields(script: Script, list: Script[]): HTMLElement {
    const box = element('div', 'week-fields')
    const title = document.createElement('input')
    title.value = script.title
    title.addEventListener('input', () => {
      change(script.id, now => ({ ...now, title: title.value }))
    })
    const words = document.createElement('textarea')
    words.rows = 6
    words.value = drafts.get(script.id) ?? script.text
    const problem = element('output')
    const check = () => {
      const unknown = unknownBlank(words.value, script.kind)
      problem.textContent = unknown === undefined ? '' : `There is no blank {${unknown}} for this kind of script. These words aren’t saved until it’s fixed.`
      return unknown === undefined
    }
    check()
    // Only these words are held back. Everything else still saves.
    words.addEventListener('input', () => {
      if (!check()) {
        drafts.set(script.id, words.value)
        return
      }
      drafts.delete(script.id)
      change(script.id, now => ({ ...now, text: words.value }))
    })
    const insert = element('div', 'script-blanks')
    insert.append('Insert ')
    for (const name of scriptBlanks(script.kind)) {
      insert.append(button(`{${name}}`, () => {
        // A list of names is always on a line of its own.
        words.setRangeText(name === 'people' ? '\n{people}\n' : `{${name}}`, words.selectionStart, words.selectionEnd, 'end')
        words.focus()
        words.dispatchEvent(new Event('input'))
      }))
    }

    const same = list.filter(({ kind }) => kind === script.kind)
    const at = same.indexOf(script)
    const order = (index: number) => same[index]?.order
    const move = (text: string, to: number) => button(text, () => {
      change(script.id, now => ({ ...now, order: to }))
      draw()
      ;[...page.querySelectorAll<HTMLElement>('.conducting-steps button')].find(({ textContent }) => textContent === text)?.focus()
    })
    const target = document.createElement('select')
    for (const { id, name } of [{ id: '', name: 'Ward' }, ...sets().sets]) target.add(new Option(name, id))
    target.value = script.set
    const copy = button('Copy', () => {
      const id = crypto.randomUUID()
      edit('Scripts', id, id, { id, v: 0, order: nextOrder(), kind: script.kind, title: script.title, text: script.text, set: target.value })
      shown = target.value
      open = id
      draw('.conducting-steps input')
    })
    const copying = element('div', 'week-add')
    copying.append(labelled('Copy to', target), copy)

    box.append(
      labelled('Title, for choosing it', title),
      labelled('Words to say', words),
      problem,
      insert,
      element('p', '', 'Any program item works too, such as {speaker1} or {closingHymn.number}. A line in square brackets, such as [Pause], is a direction and isn’t read aloud.'),
      ...at > 0 ? [move('Move up', orderBetween(order(at - 2), order(at - 1)))] : [],
      ...at < same.length - 1 ? [move('Move down', orderBetween(order(at + 1), order(at + 2)))] : [],
      button('Remove script', () => {
        drafts.delete(script.id)
        edit('Scripts', script.id, script.id, null)
        draw('.script-adder select')
      }),
      copying,
    )
    box.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return
      open = undefined
      draw(`[data-entry="${CSS.escape(script.id)}"]`)
    })
    return box
  }

  function scriptAdder(): HTMLElement {
    const kind = document.createElement('select')
    for (const each of ScriptKind.options) kind.add(new Option(kindNames[each], each))
    const add = button('Add script', () => {
      const id = crypto.randomUUID()
      edit('Scripts', id, id, { id, v: 0, order: nextOrder(), kind: v.parse(ScriptKind, kind.value), title: '', text: '', set: shown })
      open = id
      draw('.conducting-steps input')
    })
    const box = element('div', 'week-add script-adder')
    box.append(labelled('New script for', kind), add)
    return box
  }

  function setAdder(): HTMLElement {
    const name = document.createElement('input')
    const problem = element('output')
    const add = button('Add set', () => {
      problem.textContent = nameProblem(name.value, '')
      if (problem.textContent) return
      const id = crypto.randomUUID()
      changeSets(list => [...list, { id, name: name.value.trim(), useWard: true }])
      shown = id
      draw('[data-focus="set"]')
    })
    name.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) add.click()
    })
    const box = element('div', 'week-add')
    box.append(labelled('New set, for one person', name), problem, add)
    return box
  }

  function nextOrder(): number {
    return Math.max(0, ...scripts().map(({ order }) => order)) + 1
  }
}

/** Kinds in the order the library lists them. */
function kindAt({ kind }: Script): number {
  return ScriptKind.options.indexOf(kind)
}

function labelled(text: string, control: HTMLElement): HTMLElement {
  const label = element('label', '', text)
  label.append(control)
  return label
}
