// Where the site owner creates a ward's files.
import * as v from 'valibot'
import { createWard, NewWard, SetupError } from './create-ward'
import { userEmail } from './google'
import { messagePage } from './message-page'
import './new-page.css'
import { fetchWardFile, type WardFile } from './public-file'

export function newPage(): HTMLElement {
  const page = messagePage('New ward', 'Only for the site owner, after confirming the request with the bishop. Creates the ward’s three files, and shares them with the bishop, who gets one email.')
  page.classList.add('new-ward')
  const account = document.createElement('p')
  const form = document.createElement('form')
  form.noValidate = true // NewWard checks everything, and says more
  // A list, not typing with suggestions: Chrome on Android draws 400 suggestions over the whole page.
  const zones = document.createElement('select')
  zones.append(new Option('Choose…', ''), ...Intl.supportedValuesOf('timeZone').map(zone => new Option(zone, zone)))
  const button = document.createElement('button')
  button.textContent = 'Create the files'
  const status = document.createElement('output')
  form.append(
    field('name', 'Ward name'),
    field('unitPage', 'The ward’s page on local.churchofjesuschrist.org', { type: 'url' }),
    field('timeZone', 'Timezone', {}, zones),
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
    const issues = ward.success ? [] : ward.issues
    showIssues(form, issues)
    // A message about something without a box of its own still shows.
    status.textContent = issues.filter(issue => !form.querySelector(`[name="${String(issue.path?.[0]?.key)}"]`)).map(({ message }) => message).join('\n')
    if (!ward.success) return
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
  const { slug, language } = ward.unitPage
  const online = await fetchWardFile(slug, AbortSignal.timeout(30_000))
  const wardFile: WardFile = { publicFileId: await createWard(ward, online?.publicFileId), unitPageLanguage: language }
  const folder = `sacrament.fyi/${slug} in Google Drive`
  if (online) return `This ward is already online. Its files are in ${folder}.`
  return `The files are ready, in ${folder}, and shared with ${ward.bishop}.\nTo put the ward online, add public/wards/${slug}.json by pull request, with only this in it:\n${JSON.stringify(wardFile)}`
}

function field(name: string, text: string, attributes: Record<string, string> = {}, input: HTMLInputElement | HTMLSelectElement = document.createElement('input')): HTMLElement {
  const label = document.createElement('label')
  input.name = name
  input.autocomplete = 'off'
  for (const [attribute, value] of Object.entries(attributes)) input.setAttribute(attribute, value)
  const error = document.createElement('span')
  error.className = 'field-error'
  error.id = `${name}-error`
  input.setAttribute('aria-describedby', error.id)
  label.append(text, input, error)
  return label
}

/** Each message goes under its own box, so it's clear which one to fix. The first wrong box gets the focus. */
function showIssues(form: HTMLFormElement, issues: readonly v.BaseIssue<unknown>[]): void {
  const inputs = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')]
  for (const input of inputs) {
    const messages = issues.filter(issue => issue.path?.[0]?.key === input.name).map(({ message }) => message)
    input.toggleAttribute('aria-invalid', messages.length > 0)
    const error = form.querySelector(`#${input.name}-error`)
    if (error) error.textContent = messages.join(' ')
  }
  inputs.find(input => input.hasAttribute('aria-invalid'))?.focus()
}
