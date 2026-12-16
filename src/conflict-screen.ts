// Asks the editor which version to keep when two people changed the same thing.
import { mergeEntry, WHOLE, type Picks, type Versions } from './conflict'
import './conflict-screen.css'
import type { Entry } from './sheet-store'

/** `title` is what the editor knows the entry as, such as "Opening Hymn". */
export interface Conflict { title: string, versions: Versions }

const fieldNames: Partial<Record<string, string>> = {
  number: 'Hymn number',
  type: 'Kind of Sunday',
  reasonText: 'Reason',
  label: 'Label',
  from: 'First Sunday',
  until: 'Last day',
  text: 'Text',
  givenBy: 'Given by',
  wording: 'Wording for this week',
  timeZone: 'Time zone',
  coverShape: 'Cover shape',
  emptyPrayer: 'Text for an empty prayer',
  coverSubtitle: 'Cover title',
  coverCaption: 'Cover caption',
  extraPage: 'Extra page',
}

/** Shows every conflict that can't be settled by itself, and gives the picks for each one, in the same order. */
export async function askConflicts(conflicts: Conflict[]): Promise<Picks[]> {
  const picks = conflicts.map((): Picks => ({}))
  const questions = conflicts.map(({ versions }) => mergeEntry(versions).ask)
  if (questions.every(fields => fields.length === 0)) return picks

  const dialog = document.createElement('dialog')
  dialog.className = 'conflicts'
  const form = document.createElement('form')
  form.method = 'dialog'
  const heading = element('h2', 'Someone else changed this too')
  heading.id = 'conflicts-heading'
  dialog.setAttribute('aria-labelledby', heading.id)
  form.append(
    heading,
    element('p', 'Choose what to keep. Everything else has been combined.'),
  )
  for (const [index, { title, versions }] of conflicts.entries()) {
    const fields = questions[index] ?? []
    if (fields.length > 0) form.append(element('h3', title))
    for (const field of fields) form.append(question(`${index.toString()} ${field}`, field, versions))
  }
  form.append(element('button', 'Save'))
  dialog.append(form)
  // Escape can't be blocked in every browser, and closing without an answer would leave the edit unsaved.
  dialog.addEventListener('close', () => {
    if (dialog.isConnected) dialog.showModal()
  })
  document.body.append(dialog)
  dialog.showModal()

  await new Promise((resolve) => {
    form.addEventListener('submit', resolve, { once: true })
  })
  const answers = new FormData(form)
  dialog.remove()
  for (const [index, fields] of questions.entries()) {
    for (const field of fields) {
      const pick = picks[index]
      if (pick) pick[field] = answers.get(`${index.toString()} ${field}`) === 'mine' ? 'mine' : 'current'
    }
  }
  return picks
}

function question(name: string, field: string, { current, mine }: Versions): HTMLElement {
  const group = document.createElement('fieldset')
  if (field === WHOLE) {
    group.append(
      element('legend', current ? `You removed this, but ${whoChanged(current)} changed it.` : 'Someone else removed this while you were changing it.'),
      option(name, 'mine', 'You', current ? 'Remove it' : 'Put it back with your changes'),
      option(name, 'current', whoChanged(current), current ? 'Keep it with their changes' : 'Leave it removed'),
    )
    return group
  }
  const read = (entry: object | null) => toText(new Map<string, unknown>(Object.entries(entry ?? {})).get(field)) || '(empty)'
  group.append(
    element('legend', fieldNames[field] ?? toWords(field)),
    option(name, 'mine', 'You', read(mine)),
    option(name, 'current', whoChanged(current), read(current)),
  )
  return group
}

function option(name: string, value: string, who: string, text: string): HTMLElement {
  const label = document.createElement('label')
  const input = document.createElement('input')
  input.type = 'radio'
  input.name = name
  input.value = value
  input.required = true
  const words = document.createElement('span')
  const by = element('span', who)
  by.className = 'who'
  const shown = element('span', text)
  shown.className = 'text'
  words.append(by, shown)
  label.append(input, words)
  return label
}

function whoChanged(entry: Entry | null): string {
  const time = entry?.changedAt && new Date(entry.changedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  return [entry?.changedBy ?? 'Someone else', time].filter(Boolean).join(', ')
}

/** Lists, such as contacts, show one item on each line. */
function toText(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(toText).join('\n')
  if (typeof value === 'object' && value) {
    return Object.entries(value).filter(([key]) => key !== 'id').map(([key, part]) => `${toWords(key)}: ${toText(part)}`).join(', ')
  }
  if (typeof value === 'number') return value.toString()
  // Only our own names for choices look like wardConference. What an editor typed is shown exactly.
  if (typeof value === 'string') return /^[a-z]+([A-Z][a-z]+)+$/.test(value) ? toWords(value) : value
  return ''
}

/** `wardConference` is "Ward conference". */
function toWords(text: string): string {
  return text.replace(/[A-Z]/g, letter => ` ${letter.toLowerCase()}`).replace(/^./, letter => letter.toUpperCase())
}

function element(name: string, text: string): HTMLElement {
  const created = document.createElement(name)
  created.textContent = text
  return created
}
