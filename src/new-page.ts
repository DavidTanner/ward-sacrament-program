// Where the site owner creates a ward's files.
import * as v from 'valibot'
import { createWard, NewWard, SetupError } from './create-ward'
import { userEmail } from './google'
import { messagePage } from './message-page'
import './new-page.css'
import { fetchPublicFileId } from './public-file'

export function newPage(): HTMLElement {
  const page = messagePage('New ward', 'Only for the site owner, after confirming the request with the bishop. Creates the ward’s three files, and shares them with the bishop, who gets one email.')
  page.classList.add('new-ward')
  const account = document.createElement('p')
  const form = document.createElement('form')
  form.noValidate = true // NewWard checks everything, and says more
  const zones = document.createElement('datalist')
  zones.id = 'time-zones'
  zones.append(...Intl.supportedValuesOf('timeZone').map(zone => new Option(zone, zone)))
  const button = document.createElement('button')
  button.textContent = 'Create the files'
  const status = document.createElement('output')
  form.append(
    field('name', 'Ward name'),
    field('slug', 'Address, such as maple-hollow'),
    field('timeZone', 'Timezone, such as America/Denver', { list: zones.id }),
    zones,
    field('language', 'Language code', { value: 'en' }),
    field('bishop', 'Bishop’s Google account', { type: 'email' }),
    button,
    status,
  )
  page.append(account, form)
  form.hidden = true
  void userEmail().then((email) => {
    account.textContent = `Signed in as ${email}. This account will own the files, so it must be the app’s own account.`
    form.hidden = false
  })

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const ward = v.safeParse(NewWard, Object.fromEntries(new FormData(form)))
    if (!ward.success) {
      status.textContent = ward.issues.map(({ message }) => message).join('\n')
      return
    }
    button.disabled = true
    status.textContent = 'Creating the files…'
    create(ward.output).then((text) => {
      status.textContent = text
    }, (error: unknown) => {
      console.error(error)
      status.textContent = error instanceof SetupError
        ? error.message
        : `It didn’t finish. Try again with the same details: files that were already made are used again.\n${String(error)}`
    }).finally(() => {
      button.disabled = false
    })
  })
  return page
}

async function create(ward: NewWard): Promise<string> {
  if (await fetchPublicFileId(ward.slug, AbortSignal.timeout(30_000))) throw new SetupError('A ward already uses this address. Choose another one.')
  const publicFileId = await createWard(ward)
  return `The files are ready, and shared with ${ward.bishop}.\nTo put the ward online, add public/wards/${ward.slug}.json by pull request, with only this in it:\n${JSON.stringify({ publicFileId })}`
}

function field(name: string, text: string, attributes: Record<string, string> = {}): HTMLElement {
  const label = document.createElement('label')
  const input = document.createElement('input')
  input.name = name
  input.autocomplete = 'off'
  for (const [attribute, value] of Object.entries(attributes)) input.setAttribute(attribute, value)
  label.append(text, input)
  return label
}
