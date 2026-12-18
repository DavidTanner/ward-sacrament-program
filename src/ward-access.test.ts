// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { chooseFiles, googleRequest } from './google'
import { invite, people, remove, wardFiles } from './ward-access'

vi.mock('./google', () => ({ googleRequest: vi.fn(), chooseFiles: vi.fn() }))

interface Permission { id: string, type: string, role: string, emailAddress?: string }
const owner = { id: '1', type: 'user', role: 'owner', emailAddress: 'owner@example.com' }
const label = (ward: string, role: string) => ({ ward, role })

let files: { id: string, appProperties: { ward: string, role: string }, permissions: Permission[] }[]
/** The files the signed-in person has chosen, or that the app made. */
let open: string[]
let emails: string[]

beforeEach(() => {
  files = [
    { id: 'prog', appProperties: label('us/ut/maple-hollow-1st-ward', 'program'), permissions: [owner] },
    { id: 'pub', appProperties: label('us/ut/maple-hollow-1st-ward', 'public'), permissions: [owner, { id: 'anyoneWithLink', type: 'anyone', role: 'reader' }] },
    { id: 'bish', appProperties: label('us/ut/maple-hollow-1st-ward', 'bishopric'), permissions: [owner] },
    { id: 'other', appProperties: label('cedar', 'program'), permissions: [owner] },
  ]
  open = []
  emails = []
  location.hash = ''
  document.body.replaceChildren()
  vi.mocked(chooseFiles).mockReset()
  vi.mocked(googleRequest).mockImplementation((url, method = 'GET', body) => {
    const { pathname, searchParams } = new URL(url)
    const [, id = '', rest = '', permission] = pathname.replace('/drive/v3/files', '').split('/')
    const file = files.find(file => file.id === id && open.includes(id))
    if (id === '') return Promise.resolve({ files: files.filter(file => open.includes(file.id) && searchParams.get('q')?.includes(`'${file.appProperties.ward}'`)) })
    if (!file) return Promise.reject(new Error('404'))
    if (rest === '') return Promise.resolve(file)
    if (method === 'GET') return Promise.resolve({ permissions: file.permissions })
    if (method === 'DELETE') file.permissions = file.permissions.filter(each => each.id !== permission)
    else file.permissions.push({ id: `p${String(file.permissions.length)}`, ...body as Omit<Permission, 'id'> })
    if (searchParams.get('sendNotificationEmail') === 'true') emails.push(searchParams.get('emailMessage') ?? '')
    return Promise.resolve(undefined)
  })
})

test('finds the files by their labels, without asking to choose them', async () => {
  open = ['prog', 'pub', 'other']
  location.hash = '#program=prog&public=pub'
  expect(await wardFiles('us/ut/maple-hollow-1st-ward', document.body)).toEqual({ program: 'prog', public: 'pub' })
  expect(chooseFiles).not.toHaveBeenCalled()
})

test('the first time, the person chooses the files in the link', async () => {
  location.hash = '#program=prog&public=pub&bishopric=../about'
  vi.mocked(chooseFiles).mockImplementationOnce(() => Promise.resolve([]))
  vi.mocked(chooseFiles).mockImplementationOnce((ids) => {
    open = ['prog', 'pub', 'other']
    return Promise.resolve([...ids, 'other'])
  })
  const found = wardFiles('us/ut/maple-hollow-1st-ward', document.body)
  const choose = await vi.waitUntil(() => document.querySelector('button'))
  choose.click() // and closes the chooser
  await vi.waitUntil(() => !choose.disabled)
  choose.click()
  expect(await found).toEqual({ program: 'prog', public: 'pub' })
  expect(chooseFiles).toHaveBeenLastCalledWith(['pub', 'prog'])
  expect(document.body.textContent).toBe('')
})

test('says when the person can open nothing', async () => {
  expect(await wardFiles('us/ut/maple-hollow-1st-ward', document.body)).toEqual({})
  expect(document.body.textContent).toContain('Ask the bishopric to invite you')
})

test('invites with one email, lists and removes', async () => {
  open = ['prog', 'pub', 'bish']
  const ward = { program: 'prog', public: 'pub', bishopric: 'bish' }
  await invite('us/ut/maple-hollow-1st-ward', { program: 'prog', public: 'pub' }, 'Editor@example.com', false)
  await invite('us/ut/maple-hollow-1st-ward', ward, 'counselor@example.com', true)
  expect(emails).toEqual([
    expect.stringContaining('choose both files when it asks: http://localhost:3000/us/ut/maple-hollow-1st-ward/manage#public=pub&program=prog'),
    expect.stringContaining('choose all three files when it asks: http://localhost:3000/us/ut/maple-hollow-1st-ward/manage#bishopric=bish&public=pub&program=prog'),
  ])

  const everyone = await people(ward)
  expect([...everyone.keys()]).toEqual(['counselor@example.com', 'editor@example.com'])
  expect([...everyone.get('editor@example.com')?.keys() ?? []]).toEqual(['public', 'program'])
  const counselor = everyone.get('counselor@example.com')
  expect(counselor?.size).toBe(3)
  if (counselor) await remove(ward, counselor)
  expect([...(await people(ward)).keys()]).toEqual(['editor@example.com'])
  expect(files[2]?.permissions).toEqual([owner])
})
