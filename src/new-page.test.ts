// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { googleRequest } from './google'

vi.mock('./google', () => ({
  googleRequest: vi.fn(),
  userName: () => Promise.resolve('Site Owner'),
  userEmail: () => Promise.resolve('owner@example.com'),
}))

interface Permission { type: string, role: string, emailAddress?: string }
interface File { id: string, name: string, appProperties: { ward: string, role: string }, permissions: Permission[], tabs: string[] }

let files: File[]
let emails: string[]
/** The wards online. */
let online: string[]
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
  if (method === 'GET') return { files: files.filter(({ appProperties }) => searchParams.get('q')?.includes(`value='${appProperties.ward}'`)) }
  const created = { id: `id-${(files.length + 1).toString()}`, permissions: [{ type: 'user', role: 'owner', emailAddress: 'owner@example.com' }], tabs: ['Hoja 1'], ...body as Pick<File, 'name' | 'appProperties'> }
  files.push(created)
  return { id: created.id }
}

beforeEach(() => {
  vi.resetModules() // as if the page was opened again
  files = []
  emails = []
  online = []
  failAt = 0
  requests = 0
  ward = ''
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.mocked(googleRequest).mockImplementation((...args) => new Promise((resolve) => {
    resolve(answer(...args))
  }))
  vi.stubGlobal('fetch', (url: string) => Promise.resolve(online.includes(url) ? Response.json({ publicFileId: 'x' }) : new Response('', { status: 404 })))
})

const details = { name: 'Maple Hollow Ward', slug: 'maple-hollow', timeZone: 'America/Denver', language: 'en', bishop: 'bishop@example.com' }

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
}

test('creates, labels and shares the three files', async () => {
  const text = await submit()
  expectReady()
  const id = files.find(file => file.appProperties.role === 'public')?.id ?? ''
  expect(text).toContain(`public/wards/maple-hollow.json`)
  expect(text).toContain(`{"publicFileId":"${id}"}`)
  expect(text).not.toContain(files.find(file => file.appProperties.role === 'bishopric')?.id)
  expect(emails[0]).toContain('/maple-hollow/edit#program=id-1&bishopric=id-2&public=id-3')
})

test('after a failure at any step, trying again finishes without duplicates', { timeout: 30_000 }, async () => {
  await submit()
  const steps = requests
  expect(steps).toBeGreaterThan(10)
  for (let step = 1; step <= steps; step++) {
    files = []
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
  expect(await submit({ name: ' ', slug: 'Maple Hollow', timeZone: 'Denver', bishop: 'bishop' })).toBe([
    'Enter the ward’s name',
    'Use lowercase letters and digits, with single hyphens between them',
    'Unknown timezone',
    'Enter the bishop’s email address',
  ].join('\n'))
  online = ['/wards/maple-hollow.json']
  expect(await submit()).toContain('A ward already uses this address')
  expect(requests).toBe(0)
})
