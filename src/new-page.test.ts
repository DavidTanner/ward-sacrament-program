// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { googleRequest } from './google'

vi.mock('./google', () => ({
  googleRequest: vi.fn(),
  userName: () => Promise.resolve('Site Owner'),
  userEmail: () => Promise.resolve('owner@example.com'),
}))

interface Permission { type: string, role: string, emailAddress?: string }
interface File { id: string, name: string, appProperties: { ward: string, role: string }, permissions: Permission[], tabs: string[], parents: string[] }
interface Folder { id: string, name: string, parent: string }

const FOLDER = 'application/vnd.google-apps.folder'
let files: File[]
let folders: Folder[]
let emails: string[]
/** The wards online. */
let online: string[]
/** The Public file online, if not this ward's. */
let onlineFileId: string | undefined
/** The number of the request that fails, counted from 1. */
let failAt: number
let requests: number
let ward: string

function answer(url: string, method = 'GET', body?: unknown): unknown {
  if (++requests === failAt) throw new Error('offline')
  const { hostname, pathname, searchParams } = new URL(url)
  const [, id = '', rest] = /(?:files|spreadsheets)\/([^/:]+)[/:]?(.*)$/.exec(pathname) ?? []
  const file = files.find(file => file.id === id)
  if (hostname === 'sheets.googleapis.com') {
    if (!file) throw new Error('no such file')
    if (rest === 'batchUpdate') {
      for (const request of (body as { requests: Record<string, never>[] }).requests) {
        const { addSheet, deleteSheet, appendCells } = request as { addSheet?: { properties: { title: string } }, deleteSheet?: object, appendCells?: { rows: { values: { userEnteredValue: { stringValue: string } }[] }[] } }
        if (addSheet) file.tabs.push(addSheet.properties.title)
        if (deleteSheet) file.tabs = file.tabs.filter(tab => tab !== 'Hoja 1')
        if (appendCells) ward = appendCells.rows[0]?.values[1]?.userEnteredValue.stringValue ?? ''
      }
      return {}
    }
    return { sheets: file.tabs.map((title, sheetId) => ({
      properties: { sheetId, title, gridProperties: { columnCount: 26 } },
      data: [{ rowData: title === 'Config' && ward ? [{ values: ['ward', ward].map(stringValue => ({ userEnteredValue: { stringValue } })) }] : [] }],
    })) }
  }
  if (rest === 'permissions' && file) {
    if (method === 'GET') return { permissions: file.permissions }
    file.permissions.push(body as Permission)
    if (searchParams.get('sendNotificationEmail') === 'true') emails.push(searchParams.get('emailMessage') ?? '')
    return {}
  }
  if (method === 'PATCH' && file) {
    const remove = searchParams.get('removeParents')?.split(',') ?? []
    file.parents = [...file.parents.filter(parent => !remove.includes(parent)), searchParams.get('addParents') ?? '']
    return {}
  }
  const q = searchParams.get('q') ?? ''
  if (method === 'GET' && q.includes(FOLDER)) {
    const [, name, parent] = /name='([^']*)' and '([^']*)' in parents/.exec(q) ?? []
    return { files: folders.filter(folder => folder.name === name && folder.parent === parent) }
  }
  if (method === 'GET') return { files: files.filter(({ appProperties }) => q.includes(`value='${appProperties.ward}'`)) }
  const { mimeType, parents, ...made } = body as Pick<File, 'name' | 'appProperties' | 'parents'> & { mimeType: string }
  if (mimeType === FOLDER) {
    const folder = { id: `folder-${(folders.length + 1).toString()}`, name: made.name, parent: parents[0] ?? '' }
    folders.push(folder)
    return { id: folder.id }
  }
  const created = { id: `id-${(files.length + 1).toString()}`, permissions: [{ type: 'user', role: 'owner', emailAddress: 'owner@example.com' }], tabs: ['Hoja 1'], parents, ...made }
  files.push(created)
  return { id: created.id }
}

/** Such as `sacrament.fyi/us/ut/maple-hollow-1st-ward`. */
function path(id: string): string {
  const folder = folders.find(folder => folder.id === id)
  return folder ? [path(folder.parent), folder.name].filter(Boolean).join('/') : ''
}

beforeEach(() => {
  vi.resetModules() // as if the page was opened again
  files = []
  folders = []
  emails = []
  online = []
  onlineFileId = undefined
  failAt = 0
  requests = 0
  ward = ''
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.mocked(googleRequest).mockImplementation((...args) => new Promise((resolve) => {
    resolve(answer(...args))
  }))
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(online.includes(url)
    ? Response.json({ publicFileId: onlineFileId ?? files.find(file => file.appProperties.role === 'public')?.id ?? 'x', unitPageLanguage: 'en' })
    : new Response('', { status: 404 })))
})

const details = { name: 'Maple Hollow Ward', unitPage: 'https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward', timeZone: 'America/Denver', language: 'en', bishop: 'bishop@example.com' }

/** Opens the page, fills in the form, and gives what the page says in the end. */
async function submit(changes: Partial<typeof details> = {}): Promise<string> {
  const page = (await import('./new-page')).newPage()
  const form = page.querySelector('form')
  const status = page.querySelector('output')
  await vi.waitFor(() => {
    expect(form?.hidden).toBe(false)
  })
  expect(page.textContent).toContain('Signed in as owner@example.com')
  for (const [name, value] of Object.entries({ ...details, ...changes })) {
    const input = page.querySelector<HTMLInputElement>(`[name=${name}]`)
    if (input) input.value = value
  }
  form?.dispatchEvent(new Event('submit', { cancelable: true }))
  await vi.waitFor(() => {
    expect(status?.textContent).not.toBe('Creating the files…')
  })
  const errors = [...page.querySelectorAll('.field-error')].map(error => error.textContent).filter(Boolean)
  return [status?.textContent, ...errors].filter(Boolean).join('\n')
}

const sharedWith = (role: string) => files.find(file => file.appProperties.role === role)?.permissions.slice(1)
const bishop = { type: 'user', role: 'writer', emailAddress: 'bishop@example.com' }

function expectReady() {
  expect(files.map(({ name }) => name).sort()).toEqual(['Maple Hollow Ward - Bishopric', 'Maple Hollow Ward - Program', 'Maple Hollow Ward - Public'])
  expect(files.find(file => file.appProperties.role === 'program')?.tabs).toEqual(['Weeks', 'Config', 'Announcements', 'Images'])
  expect(files.find(file => file.appProperties.role === 'bishopric')?.tabs).toEqual(['Weeks', 'Config', 'Scripts'])
  expect(JSON.parse(ward)).toMatchObject({ id: 'ward', v: 1, formatVersion: 1, name: 'Maple Hollow Ward', timeZone: 'America/Denver', language: 'en' })
  expect(sharedWith('program')).toEqual([bishop])
  expect(sharedWith('bishopric')).toEqual([bishop]) // and nobody else
  expect(sharedWith('public')).toEqual([{ type: 'anyone', role: 'reader' }, bishop])
  expect(emails).toHaveLength(1)
  expect(folders).toHaveLength(4)
  expect(files.map(({ parents }) => parents.map(path))).toEqual(Array(3).fill(['sacrament.fyi/us/ut/maple-hollow-1st-ward']))
}

test('creates, labels and shares the three files', async () => {
  const text = await submit()
  expectReady()
  const id = files.find(file => file.appProperties.role === 'public')?.id ?? ''
  expect(text).toContain('in sacrament.fyi/us/ut/maple-hollow-1st-ward in Google Drive')
  expect(text).toContain('add public/wards/us/ut/maple-hollow-1st-ward.json by pull request')
  expect(text).toContain(`{"publicFileId":"${id}","unitPageLanguage":"en"}`)
  expect(text).not.toContain(files.find(file => file.appProperties.role === 'bishopric')?.id)
  expect(emails[0]).toContain('/us/ut/maple-hollow-1st-ward/manage#program=id-1&bishopric=id-2&public=id-3')
})

test('a Spanish ward’s file keeps the language of its page', async () => {
  const text = await submit({ unitPage: 'https://local.churchofjesuschrist.org/es/units/us/ut/maple-hollow-3rd-ward-spanish' })
  expect(text).toContain('add public/wards/us/ut/maple-hollow-3rd-ward-spanish.json by pull request')
  expect(text).toContain('"unitPageLanguage":"es"}')
})

test('after a failure at any step, trying again finishes without duplicates', { timeout: 30_000 }, async () => {
  await submit()
  const steps = requests
  expect(steps).toBeGreaterThan(10)
  for (let step = 1; step <= steps; step++) {
    files = []
    folders = []
    emails = []
    ward = ''
    requests = 0
    failAt = step
    vi.resetModules()
    expect(await submit()).toContain('Try again')
    expect(await submit()).toContain('The files are ready')
    expectReady()
  }
})

test('never shares one ward’s files with another ward’s bishop', async () => {
  await submit()
  expect(await submit({ bishop: 'other@example.com' })).toContain('already shared with bishop@example.com')
  expect(sharedWith('bishopric')).toEqual([bishop])

  // The first ward was never finished.
  for (const file of files) file.permissions.length = 1
  expect(await submit({ name: 'Cedar Ward', bishop: 'other@example.com' })).toContain('belong to “Maple Hollow Ward”')
  expect(sharedWith('bishopric')).toEqual([])
})

test('asks Google nothing if the details are wrong or the address is used', async () => {
  expect(await submit({ name: ' ', unitPage: 'Maple Hollow', timeZone: '', bishop: 'bishop' })).toBe([
    'Enter the ward’s name',
    'Paste the ward’s page link, such as https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward',
    'Unknown timezone',
    'Enter the bishop’s email address',
  ].join('\n'))
  expect(requests).toBe(0)
})

test('another ward uses the folders that are there', async () => {
  await submit()
  await submit({ name: 'Cedar Ward', unitPage: 'https://local.churchofjesuschrist.org/en/units/us/ut/cedar-ward', bishop: 'other@example.com' })
  expect(folders.map(({ id }) => path(id))).toEqual(['sacrament.fyi', 'sacrament.fyi/us', 'sacrament.fyi/us/ut', 'sacrament.fyi/us/ut/maple-hollow-1st-ward', 'sacrament.fyi/us/ut/cedar-ward'])
  expect(files.filter(file => file.name.startsWith('Cedar')).map(({ parents }) => parents.map(path))).toEqual(Array(3).fill(['sacrament.fyi/us/ut/cedar-ward']))
})

test('running again moves files from the top of My Drive into the ward’s folder, without a second email', async () => {
  await submit()
  for (const file of files) file.parents = ['my-drive']
  emails = []
  expect(await submit()).toContain('The files are ready')
  expect(files.map(({ parents }) => parents.map(path))).toEqual(Array(3).fill(['sacrament.fyi/us/ut/maple-hollow-1st-ward']))
  expect(folders).toHaveLength(4)
  expect(emails).toEqual([])
})

test('for a ward that is online, only moves its files', async () => {
  online = ['/wards/us/ut/maple-hollow-1st-ward.json']
  expect(await submit()).toContain('already online, and this account can’t find all its files')
  expect(files).toEqual([])
  expect(folders).toEqual([])

  online = []
  await submit()
  online = ['/wards/us/ut/maple-hollow-1st-ward.json']
  for (const file of files) file.parents = ['my-drive']
  // Online with another Public file, such as one restored from a backup.
  onlineFileId = 'restored'
  expect(await submit()).toContain('already online, and this account can’t find all its files')
  expect(files.map(({ parents }) => parents)).toEqual(Array(3).fill(['my-drive']))
  onlineFileId = undefined
  files[0]?.permissions.push({ type: 'user', role: 'writer', emailAddress: 'editor@example.com' })
  const before = JSON.stringify(files.map(({ permissions, tabs }) => ({ permissions, tabs })))
  emails = []
  // A new bishop, and an editor the files are shared with.
  expect(await submit({ bishop: 'new@example.com' })).toBe('This ward is already online. Its files are in sacrament.fyi/us/ut/maple-hollow-1st-ward in Google Drive.')
  expect(files.map(({ parents }) => parents.map(path))).toEqual(Array(3).fill(['sacrament.fyi/us/ut/maple-hollow-1st-ward']))
  expect(JSON.stringify(files.map(({ permissions, tabs }) => ({ permissions, tabs })))).toBe(before)
  expect(emails).toEqual([])
})

test('a wrong ward’s page link is marked under its box, and gets the focus', async () => {
  const page = (await import('./new-page')).newPage()
  document.body.replaceChildren(page)
  await vi.waitFor(() => {
    expect(page.querySelector('form')?.hidden).toBe(false)
  })
  for (const [name, value] of Object.entries({ ...details, unitPage: 'https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward?lang=eng' })) {
    const input = page.querySelector<HTMLInputElement>(`[name=${name}]`)
    if (input) input.value = value
  }
  page.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }))
  const input = page.querySelector('[name=unitPage]')
  expect(input?.hasAttribute('aria-invalid')).toBe(true)
  expect(document.activeElement).toBe(input)
  expect(page.querySelector('#unitPage-error')?.textContent).toContain('Paste the ward’s page link')
  expect(requests).toBe(0)
})
