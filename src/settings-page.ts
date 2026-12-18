import * as v from 'valibot'
import type { Role } from './create-ward'
import { messagePage } from './message-page'
import { button, element } from './page-elements'
import './settings-page.css'
import { invite, people, remove, wardFiles, type WardFiles } from './ward-access'

const Email = v.pipe(v.string(), v.trim(), v.email('Enter their email address'))

// shortcut: only who can edit, until todo 25 and 26.
export function settingsPage(slug: string): HTMLElement {
  const page = messagePage('Who can edit', 'People invited to update the weekly program or conducting page.')
  page.classList.add('settings')
  void wardFiles(slug, page).then((files) => {
    if (files.program !== undefined) page.append(whoCanEdit(slug, files))
  })
  return page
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
  section.append(table, form)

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
