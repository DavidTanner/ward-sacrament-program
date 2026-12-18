// Prepare: what the person conducting will say, between the items of the program. See docs/conducting.md.
import * as v from 'valibot'
import type { autosave } from './autosave'
import type { Conduct } from './conduct-page'
import { blockTitle, kindNames, officerText, startingBlocks, toSteps, weekSet, type Bishopric, type Line, type Step } from './conducting'
import './conducting-view.css'
import { toSunday } from './dates'
import { startingWeek } from './default-week'
import { sortItems, toDocument, type Program } from './draft'
import { Block, Script, type ConductingEntry, type WeekEntry } from './entries'
import { chooseLabels, loadLanguage, type LabelKey } from './labels'
import { button, element, sundaySelect } from './page-elements'
import { matchRoute } from './routes'
import { scriptLibrary } from './script-library'
import type { BISHOPRIC, Entry } from './sheet-store'
import { undoSteps } from './undo'
import { nextId, orderBetween } from './week-editor'
import './week-editor.css'

/** Starts saving to the Bishopric file. The page makes it, because the page knows the file. */
export type StartSaving = (title: (tab: string, entry: Entry) => string, onChange: () => void) => ReturnType<typeof autosave<typeof BISHOPRIC>>

/** What the page needs to change blocks. The Program file is only read. */
interface Editing {
  save: StartSaving
  /** Reads a Sunday again from the Program file, as `loadWeek` does. */
  readProgram: (date: string) => Promise<Pick<Program, 'Weeks' | 'Config'>>
  date: string | undefined
  /** When the files were read, earlier than now for the copy on the device. */
  readAt: number
  /** The Statistics view. Not from the copy on the device, which has no past weeks. */
  statistics?: { page: HTMLElement, draw: () => void } | undefined
}

/** What can be added, in the order of docs/conducting.md. An added block's id starts from its kind. */
const NEW_BLOCKS: Block[] = [
  { id: 'welcome', v: 0, order: 0, kind: 'welcome' },
  { id: 'thankMusic', v: 0, order: 0, kind: 'thankMusic' },
  { id: 'releases', v: 0, order: 0, kind: 'releases', people: [] },
  { id: 'sustainings', v: 0, order: 0, kind: 'sustainings', people: [] },
  { id: 'ordinations', v: 0, order: 0, kind: 'ordinations', people: [] },
  { id: 'newMembers', v: 0, order: 0, kind: 'newMembers', people: [] },
  { id: 'babyBlessing', v: 0, order: 0, kind: 'babyBlessing', name: '' },
  { id: 'confirmation', v: 0, order: 0, kind: 'confirmation', name: '' },
  { id: 'fastSunday', v: 0, order: 0, kind: 'fastSunday' },
  { id: 'holiday', v: 0, order: 0, kind: 'holiday' },
  { id: 'other', v: 0, order: 0, kind: 'other', heading: '' },
]

/** From docs/google.md#statement-to-wards. */
const STATEMENT = 'Your ward’s files are stored in the Google account that runs this site. We won’t open or read them unless you ask for help. Routine backups copy them without anyone reading them. Because we could technically open them, please leave out sensitive details, such as why someone was released or declined.'

/** From docs/conducting.md#without-internet. */
const ON_DEVICE = 'So this page opens without internet, a copy of the coming weeks and the scripts stays on this device. Anyone who can unlock the device can read it, even after you’re removed from the ward’s files. “Remove from this device” deletes it.'

/** How often others' changes are read while the tab is visible, as in the program editor. */
const REFRESH = 60_000

/** `today` is the date where the ward is. Without `editing`, as in the demo, nothing can be changed. On the Sunday itself, or with a step in the address, it opens in Conduct. */
export async function conductingView(program: Program, bishopric: Bishopric, today: string, editing?: Editing): Promise<HTMLElement> {
  const first = toSunday(today)
  let date = editing?.date ?? first
  /** Showing the Scripts view. */
  let library = false
  /** Showing the Statistics view. */
  let counting = false
  const { ward, labels: own } = toDocument(program, first, startingWeek(first))
  const labels = chooseLabels(own, await loadLanguage(ward.language))
  const store = editing?.save(nameOf, () => {
    draw()
  })
  // Undo in another week shows that week, and in the library the library.
  const undo = store && undoSteps(store, nameOf, ({ tab, key }) => {
    library = tab !== 'Weeks'
    counting = false
    if (library || key === date) draw()
    else changeWeek(key)
    return Promise.resolve()
  })
  const scripts = undo && scriptLibrary({ live, edit: undo.edit, editAll: undo.editAll })
  let open: string | undefined
  /** The opened block as it was, for Escape. */
  let original: ConductingEntry | null = null
  let touched = false
  /** Others' changes that aren't drawn yet. */
  let stale = false
  /** Shown instead of Prepare while conducting. */
  let conduct: Conduct | undefined
  /** When the Program file was last read. */
  let readAt = editing?.readAt ?? Date.now()
  /** The step left for Prepare, to come back to it. */
  let conductAt = ''

  const view = element('div', 'week-editor conducting')
  view.lang = ward.language
  const bar = element('div', 'week-bar')
  const page = element('div', 'conducting-page')
  view.append(bar, page)
  const dates = sundaySelect([...program.Weeks.keys(), date], first, ward.language)
  dates.value = date
  const sets = document.createElement('select')
  const setLabel = element('label', '', 'Scripts ')
  setLabel.append(sets)
  const toLibrary = button('Script library', () => {
    library = !library
    counting = false
    open = undefined
    draw()
  })
  const statistics = editing?.statistics
  const toStatistics = button('Statistics', () => {
    counting = !counting
    library = false
    open = undefined
    draw()
  })
  const toConduct = document.createElement('a')
  toConduct.textContent = 'Conduct'
  toConduct.addEventListener('click', (event) => {
    event.preventDefault() // leaving the page would lose the sign-in
    history.pushState(null, '', toConduct.href)
    showAddress(date)
  })
  bar.append(element('strong', '', ward.name), dates, setLabel, ...store ? [toLibrary, ...statistics ? [toStatistics] : [], toConduct, store.bar, ...undo?.buttons ?? []] : [])

  dates.addEventListener('change', () => {
    changeWeek(dates.value)
  })
  // Saved for the week. In the demo it only changes the view.
  sets.addEventListener('change', () => {
    if (store) edit('set', { ...conductingEntries().find(entry => entry.kind === 'set') ?? { id: 'set', v: 0, kind: 'set' }, set: sets.value })
    draw()
  })
  if (store) {
    window.addEventListener('popstate', () => {
      const route = matchRoute(location.pathname, location.search)
      showAddress(route.page === 'bishopric' ? route.date ?? first : first)
    })
    setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void refresh()
      // Shows "Not updated since" while a read waits, such as for a sign-in that expired.
      conduct?.update(files(), readAt)
    }, REFRESH)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void refresh()
    })
  }
  draw(true)
  if (store && (location.hash || (editing?.date === undefined && first === today))) await showConduct()
  return conduct?.page ?? view

  function changeWeek(sunday: string): void {
    if (store) {
      void store.save()
      history.pushState(null, '', `?date=${sunday}`)
    }
    showAddress(sunday)
  }

  /** Conduct when the address has a step, Prepare when not. */
  function showAddress(sunday: string): void {
    date = sunday
    dates.value = sunday
    open = undefined
    library = false
    counting = false
    if (location.hash) {
      void showConduct()
      return
    }
    conduct?.page.replaceWith(view)
    conduct = undefined
    draw(true)
  }

  // shortcut: a save conflict from Prepare that settles after switching still asks in Conduct. Hold it back if that happens.
  async function showConduct(): Promise<void> {
    const { conductPage } = await import('./conduct-page')
    const shown = await conductPage(files(), date, `?date=${date}`, () => {
      conductAt = location.hash
      history.pushState(null, '', `?date=${date}`)
      showAddress(date)
    })
    ;(conduct?.page ?? view).replaceWith(shown.page)
    conduct = shown
  }

  function files() {
    return { program, bishopric: live() }
  }

  /** The Bishopric file with the edits. */
  function live(): Bishopric {
    return store ? { Weeks: store.rows('Weeks'), Scripts: store.rows('Scripts'), Config: store.rows('Config') } : bishopric
  }

  function programWeek(): WeekEntry[] {
    return program.Weeks.get(date) ?? startingWeek(date)
  }

  /** The week's blocks and script choices, with the edits. A week that isn't in the sheet starts with the usual blocks. */
  // shortcut: a week type change after the bishopric saved the week doesn't add or remove usual blocks; editors do. Change it if wards miss a Fast Sunday block.
  function conductingEntries(): ConductingEntry[] {
    const type = programWeek().find(entry => entry.kind === 'week')?.type ?? 'regular'
    if (!store) return bishopric.Weeks.get(date) ?? startingBlocks(type)
    store.start(date, startingBlocks(type))
    return store.entries('Weeks', date)
  }

  function blocks(): Block[] {
    return conductingEntries().filter(entry => v.is(Block, entry))
  }

  function edit(id: string, entry: ConductingEntry | null): void {
    touched = true
    undo?.edit('Weeks', date, id, entry)
  }

  /** Changes a block as it is now: a refresh may have taken in someone else's change since it was drawn. */
  function change(id: string, update: (block: Block) => Block): void {
    const now = blocks().find(block => block.id === id)
    if (now) edit(id, update(now))
    // Shows the new heading and wording while typing, without drawing the boxes again.
    const step = steps().find(each => each.id === id)
    const toggle = page.querySelector('[aria-expanded="true"]')
    if (step && toggle) toggle.textContent = stepTitle(step)
    page.querySelector('.week-fields ~ .conducting-said')?.replaceChildren(...step?.lines.map(line => showLine(line, ', ')) ?? [])
  }

  function steps(): Step[] {
    return toSteps(program, programWeek(), live(), conductingEntries(), sets.value, labels)
  }

  /** Takes others' changes to this week, from both files, and shows them. */
  async function refresh(): Promise<void> {
    // An Undo question was asked about the entry as it was. Taking a newer version now would let the answer overwrite it.
    if (!store || !editing || !(view.isConnected || conduct?.page.isConnected) || document.querySelector('dialog.conflicts')) return
    const sunday = date
    const [changed, read] = await Promise.all([
      store.refresh(sunday, id => id === open || (scripts?.isOpen(id) ?? false)),
      editing.readProgram(sunday).catch((error: unknown) => {
        console.error(error) // the next one tries again
      }),
    ])
    stale ||= changed
    if (read) {
      readAt = Date.now()
      // Names come from the latest saved edits, not the published copy.
      const before = JSON.stringify([program.Weeks.get(sunday), [...program.Config]])
      const week = read.Weeks.get(sunday)
      if (week) program.Weeks.set(sunday, week)
      program.Config = read.Config
      stale ||= before !== JSON.stringify([week, [...program.Config]])
    }
    if (conduct) {
      conduct.update(files(), readAt)
      return
    }
    // Drawing would take the keyboard from the open block's boxes. The changes show with the editor's next step.
    const focused = document.activeElement
    if (!stale || focused?.closest('.week-fields, .week-add')) return
    const id = focused instanceof HTMLElement ? focused.dataset.entry : undefined
    draw()
    if (id) page.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"]`)?.focus()
  }

  function draw(isNewWeek = false): void {
    stale = false
    const entries = programWeek()
    const conducting = conductingEntries()
    // The library may have added, renamed or removed a set, and someone else may have chosen another.
    const chosen = store || isNewWeek ? weekSet(program, entries, live(), conducting) : sets.value
    sets.replaceChildren(...[{ id: '', name: 'Ward' }, ...live().Config.get('sets')?.[0]?.sets ?? []].map(({ id, name }) => new Option(name, id)))
    sets.value = chosen
    if (sets.selectedIndex < 0) sets.value = ''
    toLibrary.setAttribute('aria-pressed', String(library))
    toStatistics.setAttribute('aria-pressed', String(counting))
    dates.hidden = library || counting
    setLabel.hidden = library || counting
    toConduct.href = conductAt.startsWith(`#${date}/`) ? conductAt : `#${date}/`
    const statement = store ? [element('p', 'conducting-statement', STATEMENT), element('p', 'conducting-statement', ON_DEVICE)] : []
    if (scripts && library) {
      page.replaceChildren(scripts.page, ...statement)
      scripts.draw()
      return
    }
    if (statistics && counting) {
      page.replaceChildren(statistics.page)
      statistics.draw()
      return
    }
    if (entries.find(entry => entry.kind === 'week')?.type === 'noMeeting') {
      page.replaceChildren(element('p', '', labels.noMeeting), ...statement)
      return
    }
    const all = steps()
    // Undo or someone else may have removed the open step.
    if (!all.some(({ id }) => id === open)) open = undefined
    const list = element('ol', 'conducting-steps')
    list.setAttribute('role', 'list')
    for (const each of all) {
      const step = element('li')
      const heading = element('h2', '', store ? '' : stepTitle(each))
      step.append(heading)
      if (store) {
        // Opens or closes the step. Program items open too, to add a block after them.
        const toggle = button(stepTitle(each), () => {
          show(open === each.id ? undefined : each.id)
        })
        toggle.dataset.entry = each.id
        toggle.setAttribute('aria-expanded', String(open === each.id))
        heading.append(toggle)
      }
      const said = element('div', 'conducting-said')
      said.append(...each.lines.map(line => showLine(line, ', ')))
      step.append(...store && open === each.id ? [fields(each.id)] : [], said)
      list.append(step)
    }
    page.replaceChildren(officerList(program, entries, labels), list, ...store && open === undefined ? [adder(undefined)] : [], ...statement)
  }

  /** The boxes of the open block, its buttons, and adding a block after it. A program item has only the adding. */
  function fields(id: string): HTMLElement {
    const box = element('div', 'week-fields')
    const block = blocks().find(each => each.id === id)
    if (block) box.append(...blockFields(block))
    box.append(scriptChoice(block ?? id), ...block ? blockButtons(block) : [], adder(id))
    box.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (touched) edit(id, original)
        show(undefined)
      }
      if (event.key !== 'Enter' || event.isComposing || !(event.target instanceof HTMLInputElement)) return
      event.preventDefault()
      const row = event.target.closest<HTMLElement>('[data-row]')
      const inRow = [...row?.querySelectorAll('input') ?? []]
      const next = inRow[inRow.indexOf(event.target) + 1]
      // Enter in a person's last box adds the next person. On an empty row, it closes the block.
      if (next) next.focus()
      else if (row && inRow.some(({ value }) => value.trim())) addPerson(id, Number(row.dataset.row) + 1)
      else show(undefined)
    })
    return box
  }

  function blockFields(block: Block): HTMLElement[] {
    switch (block.kind) {
      case 'welcome':
        return [textBox(block, 'visitors', 'Visiting leaders')]
      case 'releases':
      case 'sustainings':
        return peopleRows(block, true)
      case 'ordinations':
        return [textBox(block, 'office', 'Office, such as deacon'), ...peopleRows(block, false)]
      case 'newMembers':
        return peopleRows(block, false)
      case 'babyBlessing':
      case 'confirmation':
        return [textBox(block, 'name', 'Name'), textBox(block, 'givenBy', 'Given by')]
      case 'fastSunday':
      case 'holiday':
        return [textBox(block, 'wording', 'Wording this week', true)]
      case 'other':
        return [textBox(block, 'heading', 'Heading'), textBox(block, 'wording', 'Text', true)]
      case 'thankMusic':
        return []
    }
  }

  function textBox(block: Block, field: string, name: string, isLong = false): HTMLElement {
    const label = element('label', '', name)
    const input = document.createElement(isLong ? 'textarea' : 'input')
    const value: unknown = block[field as keyof Block]
    input.value = typeof value === 'string' ? value : ''
    input.addEventListener('input', () => {
      change(block.id, now => ({ ...now, [field]: input.value }))
    })
    label.append(input)
    return label
  }

  /** One row per person, with an empty one to start. `withCalling` adds a calling box. */
  function peopleRows(block: Extract<Block, { people: unknown }>, withCalling: boolean): HTMLElement[] {
    const rows = withEmpty(block.people).map((person, index, people) => {
      const row = element('div')
      row.dataset.row = String(index)
      row.setAttribute('role', 'group')
      row.setAttribute('aria-label', `Person ${String(index + 1)}`)
      for (const [field, name] of withCalling ? [['name', 'Name'], ['calling', 'Calling']] as const : [['name', 'Name']] as const) {
        const label = element('label', '', name)
        const input = document.createElement('input')
        input.value = person[field] ?? ''
        input.addEventListener('input', () => {
          changePeople(block.id, list => list.map((each, at) => at === index ? { ...each, [field]: input.value } : each))
        })
        label.append(input)
        row.append(label)
      }
      const moveTo = (to: number) => () => {
        changePeople(block.id, list => list.map((each, at) => list[at === index ? to : at === to ? index : at] ?? each))
        show(block.id, `[data-row="${String(to)}"] input`)
      }
      if (block.people.length > 0) {
        row.append(
          ...index > 0 ? [button('Move up', moveTo(index - 1))] : [],
          ...index < people.length - 1 ? [button('Move down', moveTo(index + 1))] : [],
          button('Remove', () => {
            changePeople(block.id, list => list.filter((_, at) => at !== index))
            show(block.id, `[data-row="${String(Math.max(0, index - 1))}"] input`)
          }),
        )
      }
      return row
    })
    return [...rows, element('p', '', withCalling ? 'Press Enter in the calling to add the next person.' : 'Press Enter to add the next person.')]
  }

  function changePeople(id: string, update: (people: People) => People): void {
    change(id, now => 'people' in now ? { ...now, people: update(withEmpty(now.people)) } : now)
  }

  function addPerson(id: string, at: number): void {
    changePeople(id, people => people.toSpliced(at, 0, { name: '' }))
    show(id, `[data-row="${String(at)}"] input`)
  }

  function blockButtons(block: Block): HTMLButtonElement[] {
    const ordered = [...sortItems(programWeek()), ...blocks()].sort((a, b) => a.order - b.order)
    const index = ordered.findIndex(({ id }) => id === block.id)
    const order = (at: number) => ordered[at]?.order
    const move = (text: string, to: number) => button(text, () => {
      change(block.id, now => ({ ...now, order: to }))
      // Escape puts back what was typed, not the move.
      if (original && v.is(Block, original)) original = { ...original, order: to }
      show(block.id)
      ;[...page.querySelectorAll<HTMLElement>('.week-fields button')].find(({ textContent }) => textContent === text)?.focus()
    })
    return [
      ...index > 0 ? [move('Move block up', orderBetween(order(index - 2), order(index - 1)))] : [],
      ...index < ordered.length - 1 ? [move('Move block down', orderBetween(order(index + 1), order(index + 2)))] : [],
      button('Remove block', () => {
        edit(block.id, null)
        const next = ordered[index + 1] ?? ordered[index - 1]
        show(undefined)
        page.querySelector<HTMLElement>(`[data-entry="${CSS.escape(next?.id ?? '')}"]`)?.focus()
      }),
    ]
  }

  /** Another script for this week than the usual one, from any set. A program item's choice is an entry of its own. */
  function scriptChoice(step: Block | string): HTMLElement {
    const item = typeof step === 'string' ? sortItems(programWeek()).find(({ id }) => id === step) : undefined
    const kind = item ? (item.kind === 'section' ? item.name : item.kind) : typeof step === 'string' ? undefined : step.kind
    const id = typeof step === 'string' ? step : step.id
    const current = () => conductingEntries().find((entry): entry is Block | ItemScript => entry.id === id && entry.kind !== 'set')
    const names = new Map([['', 'Ward'], ...(live().Config.get('sets')?.[0]?.sets ?? []).map(({ id: set, name }): [string, string] => [set, name])])
    const choice = document.createElement('select')
    choice.add(new Option('The usual one', ''))
    for (const script of [...live().Scripts.values()].flat().filter(each => each.kind === kind).sort((a, b) => a.order - b.order)) {
      choice.add(new Option(`${names.get(script.set) ?? ''}: ${script.title.trim() || kindNames[script.kind]}`, script.id))
    }
    choice.value = current()?.script ?? ''
    // The chosen script may have been removed: the usual one is used.
    if (choice.selectedIndex < 0) choice.value = ''
    choice.addEventListener('change', () => {
      const now = current() ?? { id, v: 0, kind: 'itemScript' as const }
      edit(id, { ...now, script: choice.value || undefined })
      show(id)
      page.querySelector<HTMLElement>('.week-fields select')?.focus()
    })
    const label = element('label', '', 'Script')
    label.append(choice)
    return label
  }

  /** Adds a block after the step `after`, or at the end. */
  function adder(after: string | undefined): HTMLElement {
    const choice = document.createElement('select')
    for (const [at, block] of NEW_BLOCKS.entries()) choice.add(new Option(blockTitle(block), String(at)))
    const label = element('label', '', 'New block')
    label.append(choice)
    const add = button('Add', () => {
      const added = NEW_BLOCKS[Number(choice.value)]
      if (!added) return
      // Not from what was drawn: a refresh may have taken in someone else's new block since.
      const ordered = [...sortItems(programWeek()), ...blocks()].sort((a, b) => a.order - b.order)
      const index = after === undefined ? ordered.length - 1 : ordered.findIndex(({ id }) => id === after)
      const id = nextId(added.kind, new Set([...programWeek(), ...conductingEntries()].map(entry => entry.id)))
      edit(id, { ...added, id, order: orderBetween(ordered[index]?.order, ordered[index + 1]?.order) })
      show(id)
    })
    const section = element('div', 'week-add')
    section.append(label, add)
    return section
  }

  /** Opens a step, or with `undefined` closes it. Focuses `focus` in its boxes, its first box, or the step itself. */
  function show(id: string | undefined, focus?: string): void {
    const before = open
    open = id
    if (id !== before) {
      // A program item's script choice too.
      original = conductingEntries().find(entry => entry.id === id) ?? null
      touched = false
    }
    draw()
    const box = page.querySelector('.week-fields')
    const target = (focus && box?.querySelector<HTMLElement>(focus)) || box?.querySelector<HTMLElement>('input, textarea')
    ;(target ?? page.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id ?? before ?? '')}"]`))?.focus()
  }
}

type People = Extract<Block, { people: unknown }>['people']
type ItemScript = Extract<ConductingEntry, { kind: 'itemScript' }>

/** An empty row to type in, when there is nobody yet. */
function withEmpty(people: People): People {
  return people.length > 0 ? people : [{ name: '' }]
}

/** What the editor knows an entry as, such as in Undo and when asked about a conflict. */
function nameOf(tab: string, entry: Entry): string {
  if (v.is(Block, entry)) return blockTitle(entry)
  if (v.is(Script, entry)) return entry.title.trim() || kindNames[entry.kind]
  if (tab === 'Config') return 'Script sets'
  return entry.id === 'set' ? 'Scripts for the week' : `Script for ${entry.id}`
}

export function officerList(program: Program, entries: WeekEntry[], labels: Record<LabelKey, string>): HTMLElement {
  const list = element('dl')
  for (const role of ['presiding', 'chorister', 'accompanist'] as const) {
    list.append(element('dt', '', labels[role]), element('dd', '', officerText(program, entries, role)))
  }
  return list
}

export function stepTitle({ title, detail }: Step): string {
  return [title, detail].filter(Boolean).join(': ')
}

/** Only words to say are large, so nobody reads anything else aloud. `separator` goes between a name and a calling. */
export function showLine(line: Line, separator: string): HTMLElement {
  if ('say' in line) return element('p', 'say', line.say)
  if ('direction' in line) return element('p', 'direction', line.direction)
  const list = element('ul', 'say')
  for (const { name, calling } of line.people) {
    const item = element('li')
    item.append(element('strong', '', name), calling && separator + calling)
    list.append(item)
  }
  return list
}
