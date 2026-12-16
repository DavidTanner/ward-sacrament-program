// The program editor: the program itself, with a panel beside it. See "Editing on the program" in docs/editing.md.
import { addDays, formatDate, toSunday } from './dates'
import { startingWeek } from './default-week'
import { findMissing, itemTitle, officerName, sortItems, toDocument, type Program } from './draft'
import { chooseLabels, loadLanguage } from './labels'
import { renderProgram } from './render'
import { OfficerRole, type Item } from './schema'
import './week-editor.css'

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

const TYPES = { regular: 'Regular Sunday', fast: 'Fast Sunday', wardConference: 'Ward conference', primary: 'Primary presentation', noMeeting: 'No meeting' }

/** `today` is the date where the ward is. */
// shortcut: read-only, until todo 23 adds editing. The demo stays read-only.
export async function weekEditor(program: Program, today: string): Promise<HTMLElement> {
  let date = toSunday(today)
  const { ward, labels: own } = toDocument(program, date, startingWeek(date))
  const labels = chooseLabels(own, await loadLanguage(ward.language))
  let open: string | undefined
  let drawing = 0

  const editor = document.createElement('div')
  editor.className = 'week-editor'
  const bar = element('div', 'week-bar')
  const sheet = element('div', 'week-sheet')
  const panel = element('aside', 'week-panel')
  editor.append(bar, sheet, panel)

  const dates = document.createElement('select')
  dates.setAttribute('aria-label', 'Sunday')
  const next = Array.from({ length: 12 }, (_, index) => addDays(date, index * 7))
  for (const sunday of new Set([...program.Weeks.keys(), ...next].sort())) dates.add(new Option(formatDate(sunday, ward.language), sunday))
  dates.value = date
  dates.addEventListener('change', () => {
    date = dates.value
    open = undefined
    void draw()
  })
  const type = element('span')
  const preview = button('Preview', () => {
    preview.setAttribute('aria-pressed', preview.ariaPressed === 'true' ? 'false' : 'true')
    open = undefined
    void draw()
  })
  preview.setAttribute('aria-pressed', 'false')
  bar.append(element('strong', '', ward.name), dates, type, preview)

  await draw()
  return editor

  async function draw(): Promise<void> {
    const turn = ++drawing
    const entries = program.Weeks.get(date) ?? startingWeek(date)
    const data = toDocument(program, date, entries)
    const [week] = data.weeks
    if (!week) return
    const isPreview = preview.ariaPressed === 'true'
    const page = await renderProgram(data, week, !isPreview)
    if (turn !== drawing) return // another click came first

    type.textContent = TYPES[week.type]
    sheet.replaceChildren(page)
    panel.hidden = isPreview
    if (isPreview) return

    const items = new Map(sortItems(entries).map(item => [item.id, { kind: item.kind, title: itemTitle(item, labels), values: new Map<string, unknown>(Object.entries(item)) }]))
    const officers = new Map(OfficerRole.options.map(role => [role as string, { kind: 'officer' as const, title: labels[role], values: new Map<string, unknown>([['name', officerName(program, entries, role)]]) }]))
    const find = (id: string) => officers.get(id) ?? items.get(id)

    for (const field of page.querySelectorAll<HTMLElement>('[data-entry]')) {
      const id = field.dataset.entry ?? ''
      if (!find(id)) continue
      field.tabIndex = 0
      field.setAttribute('role', 'button')
      field.addEventListener('click', () => void show(id))
      field.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault() // the space bar would scroll
        void show(id)
      })
    }

    const entry = open === undefined ? undefined : find(open)
    const boxes = element('div', 'week-fields')
    for (const [field, name] of entry ? FIELDS[entry.kind] : []) {
      const label = element('label', '', name)
      const input = document.createElement('input')
      input.readOnly = true
      const value = entry?.values.get(field)
      input.value = typeof value === 'number' ? value.toString() : typeof value === 'string' ? value : ''
      label.append(input)
      boxes.append(label)
    }
    boxes.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') void show(undefined)
    })
    const row = page.querySelector(`[data-entry="${CSS.escape(open ?? '')}"]`)?.closest('li')
    if (entry && row && boxes.childElementCount > 0) row.replaceChildren(element('strong', '', entry.title), boxes)

    const missing = findMissing(program, entries, labels)
    panel.replaceChildren(
      element('h2', '', entry ? entry.title : 'Choose an item'),
      ...entry && !row ? [boxes] : [], // the ward hides this officer on its program
      element('h2', '', missing.length > 0 ? 'Still missing' : 'Nothing is missing'),
      ...missing.map(({ id, title }) => button(title, () => void show(id))),
    )
  }

  async function show(id: string | undefined): Promise<void> {
    const before = open
    open = id
    await draw()
    const item = sheet.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id ?? before ?? '')}"]`)
    const target = editor.querySelector<HTMLElement>('.week-fields input') ?? item
    target?.focus()
  }
}

function element(name: string, className = '', text = ''): HTMLElement {
  const created = document.createElement(name)
  created.className = className
  created.textContent = text
  return created
}

function button(text: string, onClick: () => void): HTMLButtonElement {
  const created = document.createElement('button')
  created.type = 'button'
  created.textContent = text
  created.addEventListener('click', onClick)
  return created
}
