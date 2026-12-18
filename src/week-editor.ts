// The program editor: the program itself, with a panel beside it. See "Editing on the program" in docs/editing.md.
import * as v from 'valibot'
import { announcementFields, sectionFields, showsWhen } from './announcement-editor'
import { thisWeekOnly } from './announcements'
import type { autosave } from './autosave'
import { toSunday } from './dates'
import { defaultWeek, startingWeek } from './default-week'
import { config, findMissing, itemTitle, officerName, seasonFor, sortItems, toDocument, type Program } from './draft'
import { ItemEntry, type Announcement, type WeekEntry } from './entries'
import { chooseLabels, loadLanguage } from './labels'
import { button, element, weekPicker } from './page-elements'
import { renderProgram } from './render'
import { matchRoute } from './routes'
import { noMeetingReason, OfficerRole, Snapshot, WeekType, type Item } from './schema'
import type { Entry, PROGRAM } from './sheet-store'
import { undoSteps } from './undo'
import './week-editor.css'

/** Starts saving the editor's changes. The page makes it, because the page knows the file. */
export type StartSaving = (title: (tab: string, entry: Entry) => string, onChange: () => void) => ReturnType<typeof autosave<typeof PROGRAM>>

/** The boxes for each kind of entry: the stored field and its name. */
const FIELDS: Record<Item['kind'] | 'officer', [field: string, name: string][]> = {
  hymn: [['number', 'Number'], ['title', 'Title']],
  prayer: [['name', 'Name']],
  speaker: [['name', 'Name'], ['topic', 'Topic']],
  musicalNumber: [['performers', 'Performers'], ['title', 'Title']],
  custom: [['label', 'Label'], ['text', 'Text']],
  section: [],
  officer: [['name', 'Name']],
}

/** What can be added, in the usual order. An added item's id starts from this one's, as in the default week. */
export const NEW_ITEMS: Item[] = [
  { id: 'openingHymn', kind: 'hymn', role: 'opening', title: '' },
  { id: 'openingPrayer', kind: 'prayer', role: 'opening' },
  { id: 'business', kind: 'section', name: 'business' },
  { id: 'sacramentHymn', kind: 'hymn', role: 'sacrament', title: '' },
  { id: 'sacrament', kind: 'section', name: 'sacrament' },
  { id: 'youthSpeaker', kind: 'speaker', youth: true, name: '' },
  { id: 'speaker', kind: 'speaker', name: '' },
  { id: 'musicalNumber', kind: 'musicalNumber', performers: '' },
  { id: 'intermediateHymn', kind: 'hymn', role: 'intermediate', title: '' },
  { id: 'testimonies', kind: 'section', name: 'testimonies' },
  { id: 'primaryPresentation', kind: 'section', name: 'primaryPresentation' },
  { id: 'closingHymn', kind: 'hymn', role: 'closing', title: '' },
  { id: 'closingPrayer', kind: 'prayer', role: 'closing' },
  { id: 'custom', kind: 'custom', label: '', text: '' },
]

/** What the editor knows entries other than items and officers as. */
const NAMES: Partial<Record<string, string>> = { week: 'The week', sections: 'Announcement sections' }

/** How often others' changes are read while the tab is visible. See "Refresh" in docs/editing.md. */
const REFRESH = 60_000

const TYPES = { regular: 'Regular Sunday', fast: 'Fast Sunday', wardConference: 'Ward conference', primary: 'Primary presentation', noMeeting: 'No meeting' }

/** Publishes a saved week. Gives what was published, or why it wasn't. */
export type Publish = (date: string) => Promise<Snapshot | string>

/** `today` is the date where the ward is. Without `editing`, as in the demo, nothing can be changed. */
export async function weekEditor(program: Program, today: string, editing?: { save: StartSaving, publish: Publish, date: string | undefined }): Promise<HTMLElement> {
  const first = toSunday(today)
  let date = editing?.date ?? first
  const { ward, labels: own } = toDocument(program, date, startingWeek(date))
  const labels = chooseLabels(own, await loadLanguage(ward.language))
  const titleOf = (item: Item) => itemTitle(item, labels) || 'Other'
  const nameOf = (tab: string, entry: Entry) => v.is(ItemEntry, entry)
    ? titleOf(entry)
    : tab === 'Announcements' ? 'Announcement' : NAMES[entry.id] ?? (labels as Record<string, string>)[entry.id] ?? entry.id
  const store = editing?.save(nameOf, () => void draw())
  // Undo in another week shows that week.
  const undo = store && undoSteps(store, nameOf, ({ tab, key }) => tab === 'Weeks' && key !== date ? changeWeek(key) : draw())
  let open: string | undefined
  /** The opened entry as it was, for Escape, and whether it changed since. `null` is an officer the week had no entry for. */
  let original: WeekEntry | null = null
  /** For Escape: puts back the opened entry as it was. */
  let putBack: () => void = () => undefined
  let touched = false
  let drawing = 0
  /** Others' changes that aren't drawn yet. */
  let stale = false
  /** Each week as it was published, by Sunday. */
  const published = new Map([...program.Weeks].flatMap(([sunday, entries]) => entries.flatMap(entry => entry.kind === 'published' ? [[sunday, entry.snapshot]] : [])))

  const editor = document.createElement('div')
  editor.className = 'week-editor'
  const bar = element('div', 'week-bar')
  const sheet = element('div', 'week-sheet')
  const panel = element('aside', 'week-panel')
  editor.append(bar, sheet, panel)

  const dates = weekPicker([...program.Weeks.keys(), date], first, ward.language, 53, sunday => void changeWeek(sunday))
  dates.show(date)
  if (store) {
    window.addEventListener('popstate', () => {
      const route = matchRoute(location.pathname, location.search)
      void showWeek(route.page === 'edit' ? route.date ?? first : first)
    })
    setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, REFRESH)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void refresh()
    })
  }
  const type = element('span')
  /** The week's type, which only an editor can change. */
  const kind = document.createElement('select')
  kind.setAttribute('aria-label', 'Kind of Sunday')
  for (const [value, text] of Object.entries(TYPES)) kind.add(new Option(text, value))
  kind.addEventListener('change', () => {
    const chosen = v.parse(WeekType, kind.value)
    undo?.editAll(changeType(weekEntries(), chosen).map(([id, entry]) => ({ tab: 'Weeks', key: date, id, entry })), true)
    // A week without a meeting asks for a reason. The keyboard stays on the choice.
    void show(chosen === 'noMeeting' ? 'week' : undefined).then(() => {
      kind.focus()
    })
  })
  /** The week's look. "auto" leaves it to the ward's rules. */
  const look = document.createElement('select')
  look.setAttribute('aria-label', 'Look')
  look.addEventListener('change', () => {
    const week = weekEntries().find(entry => entry.kind === 'week')
    if (week?.kind !== 'week') return
    edit('week', { ...week, look: look.value === 'auto' ? undefined : look.value })
    void draw()
  })
  const preview = button('Preview', () => {
    preview.setAttribute('aria-pressed', preview.ariaPressed === 'true' ? 'false' : 'true')
    open = undefined
    void draw()
  })
  preview.setAttribute('aria-pressed', 'false')
  const publishing = element('output')
  /** Not `disabled` while publishing, which would take the keyboard focus away. */
  let busy = false
  bar.append(element('strong', '', ward.name), dates.picker, ...store ? [kind, look] : [type], preview, ...store ? [store.bar, ...undo?.buttons ?? [], publishing, button('Publish', () => void publishWeek())] : [])
  const addAnnouncement = button('Add announcement', () => {
    const id = crypto.randomUUID()
    editAnnouncement(id, { id, v: 0, section: sections()[0]?.id ?? '', text: '', from: date, until: thisWeekOnly(date) })
    void show(id)
  })

  await draw()
  return editor

  function changeWeek(sunday: string): Promise<void> {
    if (store) {
      void store.save()
      history.pushState(null, '', `?date=${sunday}`)
    }
    return showWeek(sunday)
  }

  function showWeek(sunday: string): Promise<void> {
    date = sunday
    dates.show(sunday)
    open = undefined
    return draw()
  }

  /** The week's entries, with the edits. A week that isn't in the sheet starts as its default list. */
  function weekEntries(): WeekEntry[] {
    if (!store) return program.Weeks.get(date) ?? startingWeek(date)
    store.start(date, startingWeek(date))
    return store.entries('Weeks', date)
  }

  /** The entry as it is now. An officer the week has no entry for gets a new one, with the name shown now. */
  function current(id: string): WeekEntry | undefined {
    const entries = weekEntries()
    const found = entries.find(entry => entry.id === id)
    if (found || !v.is(OfficerRole, id)) return found
    return { id, v: 0, kind: 'officer', name: officerName(program, entries, id) ?? '' }
  }

  function edit(id: string, entry: WeekEntry | null): void {
    touched = true
    undo?.edit('Weeks', date, id, entry)
  }

  /** The program with the edits to announcements and sections. */
  function live(): Program {
    return store ? { ...program, Announcements: store.rows('Announcements'), Config: store.rows('Config') } : program
  }

  function sections() {
    return config(live(), 'sections')?.sections ?? []
  }

  function editAnnouncement(id: string, entry: Announcement | null): void {
    touched = true
    undo?.edit('Announcements', id, id, entry)
  }

  /** Takes others' changes to this week, the announcements and the settings, and shows them. */
  async function refresh(): Promise<void> {
    // An Undo question was asked about the entry as it was. Taking a newer version now would let the answer overwrite it.
    if (!store || !editor.isConnected || document.querySelector('dialog.conflicts')) return
    const sunday = date
    const changed = await store.refresh(sunday, id => id === open)
    stale ||= changed
    // Someone else may have published. Only a successful read of this week is newer than this page's own publish.
    const saved = weekEntries().find(entry => entry.kind === 'published')
    if (changed && sunday === date && saved?.kind === 'published') published.set(date, saved.snapshot)
    // Drawing would take the keyboard from the open entry's boxes or the panel. The changes show with the editor's next step.
    const focused = document.activeElement
    if (!stale || focused?.closest('.week-fields, .week-panel')) return
    const id = focused instanceof HTMLElement ? focused.dataset.entry : undefined
    await draw()
    if (id) sheet.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"]`)?.focus()
  }

  async function draw(): Promise<void> {
    const turn = ++drawing
    stale = false
    const entries = weekEntries()
    const data = toDocument(live(), date, entries)
    const [week] = data.weeks
    if (!week) return
    const isPreview = preview.ariaPressed === 'true'
    const page = await renderProgram(data, week, !isPreview)
    if (turn !== drawing) return // another click came first

    type.textContent = TYPES[week.type]
    kind.value = week.type
    const seasons = config(live(), 'seasons')?.seasons ?? []
    const scheduled = seasonFor(seasons, date)
    // Shows which rule sets the look, so the editor knows what "from the rules" means this week.
    look.replaceChildren(
      new Option(`Look from the rules: ${scheduled ? scheduled.name || 'Unnamed look' : 'Usual look'}`, 'auto'),
      new Option('Usual look', ''),
      ...seasons.map(({ id, name }) => new Option(name || 'Unnamed look', id)),
    )
    look.value = seasons.find(({ id }) => id === week.look)?.id ?? (week.look === '' ? '' : 'auto')
    if (!busy) {
      const snapshot = published.get(date)
      // As the sheet stores it, where a field set to `undefined` is no field at all.
      publishing.textContent = !snapshot ? 'Not published' : JSON.stringify(v.parse(Snapshot, week)) === JSON.stringify(snapshot) ? 'Published' : 'Changed since published'
    }
    sheet.replaceChildren(page)
    panel.hidden = isPreview
    if (isPreview) return

    const items = sortItems(entries)
    const announcements = [...live().Announcements.values()].flat().sort((a, b) => a.from.localeCompare(b.from))
    const shown = new Set(week.sections.flatMap(section => section.announcements.map(({ id }) => id)))
    // Contacts and missionaries are for every week, so they open Settings. The demo has no Settings.
    const inSettings = store ? ['contacts', 'missionaries'] : []
    const noMeeting = week.type === 'noMeeting'
    const ids = new Set<string>([...OfficerRole.options, ...items.map(({ id }) => id), ...shown, 'sections', ...inSettings, ...noMeeting ? ['week'] : []])
    for (const field of page.querySelectorAll<HTMLElement>('[data-entry]')) {
      const id = field.dataset.entry ?? ''
      if (!ids.has(id)) continue
      const choose = inSettings.includes(id)
        ? () => void store?.save().finally(() => {
            location.assign(`${location.pathname.replace(/\/edit\/?$/i, '')}/settings#${id}`)
          })
        : () => void show(id)
      field.tabIndex = 0
      field.setAttribute('role', 'button')
      field.addEventListener('click', (event) => {
        event.preventDefault() // a link in an announcement or a contact opens it for editing
        choose()
      })
      field.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault() // the space bar would scroll
        choose()
      })
    }

    const index = items.findIndex(({ id }) => id === open)
    const item = items[index]
    const role = OfficerRole.options.find(each => each === open)
    const fields = element('div', 'week-fields')
    if (item) {
      fields.append(...FIELDS[item.kind].map(([field, name]) => box(item.id, field, name, item[field as keyof typeof item])))
      if (store) fields.append(...itemButtons(items, index))
    }
    if (role) {
      fields.append(box(role, 'name', 'Name', officerName(program, entries, role)))
      // An empty name is nobody this week, and no entry is the ward's usual name.
      if (store && (role === 'chorister' || role === 'accompanist')) {
        fields.append(button('Nobody this week', () => {
          edit(role, { id: role, v: 0, kind: 'officer', name: '' }) // the version is set when it is saved
          void show(role, 'Nobody this week')
        }))
        if (entries.some(({ id }) => id === role)) {
          fields.append(button('Use the usual name', () => {
            edit(role, null)
            void show(role)
          }))
        }
      }
    }
    const weekEntry = entries.find(entry => entry.kind === 'week')
    if (open === 'week' && noMeeting && weekEntry) fields.append(...reasonFields(weekEntry))
    fields.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (touched && open !== undefined) putBack()
        void show(undefined)
      }
      if (event.key === 'Enter' && !event.isComposing && event.target instanceof HTMLInputElement) void show(undefined)
    })
    const announcement = announcements.find(({ id }) => id === open)
    if (announcement) {
      const { id } = announcement
      const change = (entry: Announcement) => {
        editAnnouncement(id, entry)
      }
      fields.append(...announcementFields(announcement, sections(), ward.language, first, store && change))
      if (store) {
        fields.append(button('Remove', () => {
          editAnnouncement(id, null)
          void show(undefined)
        }))
      }
    }
    if (open === 'sections') {
      const entry = config(live(), 'sections') ?? { id: 'sections', v: 0, sections: [] } // the version is set when it is saved
      fields.append(sectionFields(entry.sections, store && ((sections) => {
        touched = true
        const changed = { ...entry, sections }
        undo?.edit('Config', 'sections', 'sections', changed)
      })))
    }
    const title = item ? titleOf(item) : role ? labels[role] : announcement ? 'Announcement' : open === 'week' ? TYPES.noMeeting : open === 'sections' && 'Announcement sections'
    // Announcements and sections are edited in the panel, since they aren't part of one week.
    const row = (item ?? role) && page.querySelector(`[data-entry="${CSS.escape(open ?? '')}"]`)?.closest('li')
    const hasFields = fields.childElementCount > 0
    if (title && row && hasFields) row.replaceChildren(element('strong', '', title), fields)

    const missing = findMissing(program, entries, labels)
    panel.replaceChildren(
      element('h2', '', title || 'Choose an item'),
      ...hasFields && !row ? [fields] : [], // the ward hides this officer on its program
      ...store && !noMeeting ? [adder(items, index)] : [],
      element('h2', '', missing.length > 0 ? 'Still missing' : 'Nothing is missing'),
      ...missing.map(({ id, title: name }) => button(name || 'Other', () => void show(id))),
      element('h2', '', 'Announcements'),
      ...store ? [addAnnouncement] : [],
      button('Sections', () => void show('sections')),
      // Only those running this Sunday; the others open from the weeks they run in.
      ...announcements.filter(({ id, from, until }) => !shown.has(id) && from <= date && (!until || date <= until)).map(each => button(
        `${each.text.trim().split('\n')[0] || 'No text'}. ${showsWhen(each, ward.language)}`,
        () => void show(each.id),
      )),
    )
  }

  /** Publishes the week as it is saved. Edits made meanwhile wait for the next publish. */
  async function publishWeek(): Promise<void> {
    if (!store || !editing || busy) return
    const sunday = date
    busy = true
    publishing.textContent = 'Publishing…'
    // The save bar says why a save failed.
    const result = await store.save() ? await editing.publish(sunday) : 'Your changes aren’t saved yet.'
    busy = false
    if (typeof result === 'string') {
      publishing.textContent = `Not published. ${result}`
      return
    }
    published.set(sunday, result)
    await draw()
  }

  function box(id: string, field: string, name: string, value: unknown): HTMLElement {
    const label = element('label', '', name)
    const input = document.createElement('input')
    input.readOnly = !store
    input.value = typeof value === 'number' ? value.toString() : typeof value === 'string' ? value : ''
    if (field === 'number') input.inputMode = 'numeric'
    input.addEventListener('input', () => {
      const entry = current(id)
      if (!entry) return
      const number = /^\d+$/.test(input.value.trim()) ? Number(input.value) : 0
      const changed = { ...entry, [field]: field === 'number' ? number || undefined : input.value }
      // A number that isn't one, such as one being typed, is left out rather than saved.
      edit(id, Object.fromEntries(Object.entries(changed).filter(([, each]) => each !== undefined)) as WeekEntry)
    })
    label.append(input)
    return label
  }

  /** Why there is no meeting: a usual reason, or the ward's own words. */
  function reasonFields(week: Extract<WeekEntry, { kind: 'week' }>): HTMLElement[] {
    const choice = document.createElement('select')
    choice.disabled = !store
    choice.add(new Option('Choose a reason', ''))
    choice.add(new Option(labels.generalConference, 'generalConference'))
    choice.add(new Option(labels.stakeConference, 'stakeConference'))
    choice.add(new Option('Other reason', 'other'))
    choice.value = week.reason ?? ''
    choice.addEventListener('change', () => {
      // As it is now: a refresh may have taken in someone else's change since this was drawn.
      const now = current('week')
      if (now?.kind === 'week') edit('week', { ...now, reason: v.parse(noMeetingReason.reason, choice.value || undefined) })
      void show('week')
    })
    const label = element('label', '', 'Reason')
    label.append(choice)
    return [label, ...week.reason === 'other' ? [box('week', 'reasonText', 'In your words', week.reasonText)] : []]
  }

  function itemButtons(items: ItemEntry[], index: number): HTMLButtonElement[] {
    const item = items[index]
    const order = (at: number) => items[at]?.order
    const move = (text: string, to: number) => button(text, () => {
      const now = sortItems(weekEntries()).find(({ id }) => id === item?.id)
      if (now) edit(now.id, { ...now, order: to })
      // Escape puts back what was typed, not the move.
      if (original && 'order' in original) original = { ...original, order: to }
      void show(now?.id, text)
    })
    return [
      ...index > 0 ? [move('Move up', orderBetween(order(index - 2), order(index - 1)))] : [],
      ...index < items.length - 1 ? [move('Move down', orderBetween(order(index + 1), order(index + 2)))] : [],
      button('Remove', () => {
        if (item) edit(item.id, null)
        const next = items[index + 1] ?? items[index - 1]
        void show(undefined).then(() => {
          sheet.querySelector<HTMLElement>(`[data-entry="${CSS.escape(next?.id ?? '')}"]`)?.focus()
        })
      }),
    ]
  }

  /** Adds an item after the open one, or at the end. */
  function adder(items: ItemEntry[], index: number): HTMLElement {
    const choice = document.createElement('select')
    for (const [at, item] of NEW_ITEMS.entries()) choice.add(new Option(titleOf(item), String(at)))
    const label = element('label', '', 'New item')
    label.append(choice)
    const after = index < 0 ? items.length - 1 : index
    const add = button('Add', () => {
      const added = NEW_ITEMS[Number(choice.value)]
      if (!added) return
      // Not from `items`: a refresh may have taken in someone else's new item since the panel was drawn.
      const id = nextId(added.id, new Set(weekEntries().map(entry => entry.id)))
      edit(id, { ...added, id, v: 0, order: orderBetween(items[after]?.order, items[after + 1]?.order) })
      void show(id)
    })
    const section = element('div', 'week-add')
    section.append(label, add)
    return section
  }

  /** Opens an entry, or with `undefined` closes it. Focuses its first box, or the button named `focus`. */
  async function show(id: string | undefined, focus?: string): Promise<void> {
    const before = open
    open = id
    if (id !== before) {
      original = weekEntries().find(entry => entry.id === id) ?? null
      const announcement = live().Announcements.get(id ?? '')?.[0] ?? null
      const list = config(live(), 'sections') ?? null
      putBack = announcement && id
        ? () => undo?.edit('Announcements', id, id, announcement)
        : id === 'sections'
          ? () => undo?.edit('Config', 'sections', 'sections', list)
          : () => { edit(id ?? '', original) }
      touched = false
    }
    await draw()
    const fields = editor.querySelector('.week-fields')
    const pressed = [...fields?.querySelectorAll('button') ?? []].find(({ textContent }) => textContent === focus)
    const item = sheet.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id ?? before ?? '')}"]`)
    // An announcement that isn't on the program has nothing to go back to.
    const target = pressed ?? fields?.querySelector<HTMLElement>('input, textarea, select, button') ?? item ?? (store && addAnnouncement)
    target?.focus()
  }
}

/**
 * The changes for a new week type: removes the items nobody filled in, adds the missing ones, and keeps the rest.
 * Officers stay, since an empty name there is nobody this week. `null` is a removal. The week entry is first.
 */
function changeType(entries: WeekEntry[], type: WeekType): [string, WeekEntry | null][] {
  const usual = sortItems(defaultWeek(type))
  const week = entries.find(entry => entry.kind === 'week') ?? { id: 'week', v: 0, kind: 'week' }
  const isUsual = (id: string) => usual.some(entry => entry.id === id)
  const isEmpty = (item: ItemEntry) => FIELDS[item.kind].every(([field]) => {
    const value: unknown = item[field as keyof ItemEntry]
    return value === undefined || (typeof value === 'string' && !value.trim())
  })
  return [
    ['week', { ...week, type }],
    ...sortItems(entries).filter(item => !isUsual(item.id) && isEmpty(item)).map(({ id }): [string, null] => [id, null]),
    ...usual.filter(({ id }) => !entries.some(entry => entry.id === id)).map((entry): [string, WeekEntry] => [entry.id, entry]),
  ]
}

/** An order between two items. Either can be missing, at the start or end of the list. */
export function orderBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined) return after === undefined ? 1 : after - 1
  return after === undefined ? before + 1 : (before + after) / 2
}

/** The first free id: `musicalNumber`, then `musicalNumber2`. Speakers are numbered from 1, as in the default week. */
export function nextId(start: string, used: Set<string>): string {
  const first = start === 'speaker' ? 'speaker1' : start
  if (!used.has(first)) return first
  let number = 2
  while (used.has(`${start}${String(number)}`)) number++
  return `${start}${String(number)}`
}
