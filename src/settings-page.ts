import * as v from 'valibot'
import { autosave } from './autosave'
import type { Role } from './create-ward'
import { directoryLink, readDirectoryLink } from './directory-link'
import { ConfigEntry } from './entries'
import { messagePage } from './message-page'
import { button, element } from './page-elements'
import type { Contact, Missionary } from './schema'
import './settings-page.css'
import { loadEntries, NewerFormatError } from './sheet-store'
import { invite, people, remove, wardFiles, type WardFiles } from './ward-access'

const Email = v.pipe(v.string(), v.trim(), v.email('Enter their email address'))
const CONFIG = { Config: ConfigEntry }
const NAMES: Record<string, string> = { contacts: 'Contacts', missionaries: 'Missionaries' }

// shortcut: contacts, missionaries and who can edit, until todo 26 adds the look and wording.
export function settingsPage(slug: string): HTMLElement {
  const page = messagePage('Settings', 'Loading…')
  page.classList.add('settings')
  void wardFiles(slug, page).then(async (files) => {
    if (files.program === undefined) {
      page.querySelector('p')?.remove() // wardFiles says why
      return
    }
    const fileId = files.program
    const loaded = await loadEntries(fileId, CONFIG)
    const store = autosave({ fileId, tabs: CONFIG, loaded, title: (_tab, { id }) => NAMES[id] ?? id, onChange: draw })
    const entry = <Id extends 'contacts' | 'missionaries'>(id: Id) => store.entries('Config', id)[0] as Extract<ConfigEntry, { id: Id }> | undefined
    let shown = lists()
    page.querySelector('p')?.replaceWith(store.bar)
    page.append(...shown, whoCanEdit(slug, files))
    // The program editor links to a part, such as #contacts.
    document.getElementById(location.hash.slice(1))?.querySelector<HTMLElement>('input, button')?.focus()

    function draw(): void {
      const next = lists()
      for (const [index, list] of shown.entries()) list.replaceWith(next[index] ?? '')
      shown = next
    }

    function lists(): HTMLElement[] {
      return [
        listEditor({
          id: 'contacts',
          one: 'Contact',
          boxes: [['label', 'Name'], ['link', 'Directory link'], ['note', 'Note, optional']],
          rows: entry('contacts')?.contacts.map(contact => ({ ...contact, link: directoryLink(contact) })) ?? [],
          read: ({ link = '', note = '', ...rest }) => {
            const parts = readDirectoryLink(link)
            if (!rest.label?.trim()) return 'Add a name'
            if (!parts) return 'Paste the address of its page in the Church directory, starting with https://directory.churchofjesuschrist.org/organizations/'
            return { ...rest, label: rest.label, ...parts, ...note.trim() ? { note } : {} }
          },
          save: (contacts: Contact[]) => {
            store.edit('Config', 'contacts', 'contacts', { ...entry('contacts') ?? { id: 'contacts', v: 0 }, contacts })
            void store.save()
          },
        }),
        listEditor({
          id: 'missionaries',
          one: 'Missionary',
          boxes: [['name', 'Name'], ['mission', 'Mission'], ['details', 'Details, optional', 'Anyone with the page’s link can read this.']],
          rows: entry('missionaries')?.missionaries ?? [],
          read: ({ name = '', mission = '', details = '', ...rest }) => name.trim()
            ? { ...rest, name, mission, ...details.trim() ? { details } : {} }
            : 'Add a name',
          save: (missionaries: Missionary[]) => {
            store.edit('Config', 'missionaries', 'missionaries', { ...entry('missionaries') ?? { id: 'missionaries', v: 0 }, missionaries })
            void store.save()
          },
        }),
      ]
    }
  }).catch((error: unknown) => {
    console.error(error)
    page.replaceWith(error instanceof NewerFormatError
      ? messagePage('Please reload this page', 'This ward was saved by a newer version of the app. Reload the page to get it.')
      : messagePage('Can’t load the settings', 'Check your internet connection, then reload this page.'))
  })
  return page
}

type Row = Record<string, string | undefined>

interface List<T extends object> {
  /** Also the part of the address that opens it, such as #contacts. */
  id: string
  /** One entry, such as "Contact". */
  one: string
  /** The field, its name, and a note beside it. */
  boxes: [field: string, name: string, note?: string][]
  rows: Row[]
  /** One row as it is saved, or what is wrong with it. */
  read: (row: Row) => T | string
  save: (list: T[]) => void
}

/**
 * A list the ward keeps in Settings. It saves when the editor leaves a box they changed, because it goes live,
 * and asks before removing, because Undo doesn't cover Settings.
 */
function listEditor<T extends object>({ id, one, boxes, rows: start, read, save }: List<T>): HTMLElement {
  let rows = start
  const section = element('section')
  section.id = id
  const list = element('div')
  // shortcut: saving doesn't update the Public file until todo 27 (publish) rebuilds it.
  section.append(element('h2', '', NAMES[id] ?? id), element('p', '', 'Shown on every week’s program. Changes go live as soon as they’re saved.'), list)
  list.addEventListener('change', commit)
  draw()
  return section

  /** Shows what is wrong in its row. Rows with empty boxes aren't saved. A row can hold other fields, which may not be text. */
  function commit(): void {
    const entries = rows.map(row => boxes.some(([field]) => row[field]?.trim()) ? read(row) : undefined)
    for (const [index, entry] of entries.entries()) {
      const status = list.children[index]?.querySelector('output')
      if (status) status.textContent = typeof entry === 'string' ? `Not saved: ${entry}` : ''
    }
    if (!entries.some(entry => typeof entry === 'string')) save(entries.filter(entry => typeof entry === 'object'))
  }

  function set(next: Row[], index: number, focus?: string): void {
    rows = next
    draw()
    commit()
    const group = list.children[index]
    const pressed = [...group?.querySelectorAll('button') ?? []].find(({ textContent }) => textContent === focus)
    ;(pressed ?? group?.querySelector('input') ?? list.querySelector('button'))?.focus()
  }

  function draw(): void {
    list.replaceChildren(...rows.map((row, index) => {
      const name = `${one} ${String(index + 1)}`
      const group = element('div')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', name)
      for (const [field, text, note] of boxes) {
        const box = document.createElement('input')
        box.value = row[field] ?? ''
        box.addEventListener('input', () => {
          rows = rows.map((each, at) => at === index ? { ...each, [field]: box.value } : each)
        })
        const label = element('label', '', text)
        label.append(box, ...note ? [element('small', '', note)] : [])
        group.append(label)
      }
      group.append(element('output'))
      const move = (text: string, to: number) => button(text, () => {
        const next = rows.filter((_, at) => at !== index)
        next.splice(to, 0, rows[index] ?? row)
        set(next, to, text)
      })
      group.append(
        ...index > 0 ? [move('Move up', index - 1)] : [],
        ...index < rows.length - 1 ? [move('Move down', index + 1)] : [],
        button('Remove', () => {
          const shown = rows[index]?.[boxes[0]?.[0] ?? '']?.trim() || name
          if (confirm(`Remove ${shown}? Undo can’t bring it back.`)) set(rows.filter((_, at) => at !== index), Math.max(0, index - 1))
        }),
      )
      return group
    }), button(`Add ${one.toLowerCase()}`, () => {
      set([...rows, {}], rows.length)
    }))
  }
}

function whoCanEdit(slug: string, files: WardFiles): HTMLElement {
  const section = element('section')
  const table = element('table')
  const form = document.createElement('form')
  form.noValidate = true // Email checks it, and says more
  const email = document.createElement('input')
  email.type = 'email'
  email.autocomplete = 'off'
  const access = document.createElement('select')
  access.add(new Option('Program', 'program'))
  // Only someone who can open the conducting page can share it.
  if (files.bishopric !== undefined) access.add(new Option('Program and conducting page', 'bishopric'))
  const status = element('output')
  form.append(label('Email', email), label('Can open', access), element('button', '', 'Invite'), status)
  section.append(element('h2', '', 'Who can edit'), element('p', '', 'People invited to update the weekly program or conducting page.'), table, form)

  /** Runs one change to Google, then shows the list again. */
  function run(text: string, change: () => Promise<void>) {
    form.inert = true
    table.inert = true
    status.textContent = text
    // The list is shown again even after a failure, so a half-done removal can be tried again.
    change().finally(show).then(() => {
      status.textContent = ''
    }, (error: unknown) => {
      console.error(error)
      status.textContent = `It didn’t finish. Check your internet connection and try again.\n${String(error)}`
    }).finally(() => {
      form.inert = false
      table.inert = false
    })
  }

  async function show() {
    const rows = [...await people(files)].map(([person, on]) => row('td', person, canOpen(on), button('Remove', () => {
      if (confirm(`Remove ${person} from all of the ward’s files?`)) run(`Removing ${person}…`, () => remove(files, on))
    })))
    table.replaceChildren(row('th', 'Email', 'Can open', ''), ...rows)
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const address = v.safeParse(Email, email.value)
    if (!address.success) {
      status.textContent = address.issues.map(({ message }) => message).join('\n')
      return
    }
    run(`Inviting ${address.output}…`, async () => {
      await invite(slug, files, address.output, access.value === 'bishopric')
      email.value = ''
    })
  })
  run('Loading…', () => Promise.resolve())
  return section
}

function canOpen(on: Map<Role, string>): string {
  return on.has('bishopric') ? 'Program and conducting page' : 'Program'
}

function row(cell: 'th' | 'td', ...contents: (string | Node)[]): HTMLElement {
  const created = element('tr')
  created.append(...contents.map((content) => {
    const each = element(cell)
    each.append(content)
    return each
  }))
  return created
}

function label(text: string, control: HTMLElement): HTMLElement {
  const created = element('label', '', text)
  created.append(control)
  return created
}
