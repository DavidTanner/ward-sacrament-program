// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { rebuildPublic } from './publish'
import { saveEntries, type Change } from './sheet-store'
import { settingsPage } from './settings-page'
import { wardFiles } from './ward-access'

const PICTURE = 'data:image/webp;base64,AAAA'

vi.mock('./google', () => ({}))
vi.mock('./images', () => ({ encodeImage: () => Promise.resolve(PICTURE) }))
vi.mock('./publish', () => ({ rebuildPublic: vi.fn(() => Promise.resolve()), whyNot: String }))
vi.mock('./ward-access', () => ({ wardFiles: vi.fn(() => Promise.resolve({ program: 'file' })), people: () => Promise.resolve(new Map()) }))
vi.mock('./sheet-store', async original => ({
  ...await original<typeof import('./sheet-store')>(),
  loadImages: () => Promise.resolve([]),
  addImage: () => Promise.resolve('new'),
  loadEntries: () => Promise.resolve({ Config: new Map<string, object[]>([['ward', [{
    id: 'ward',
    v: 1,
    formatVersion: 1,
    name: 'Maple Hollow Ward',
    timeZone: 'America/Denver',
    language: 'en',
  }]], ['contacts', [{
    id: 'contacts',
    v: 1,
    contacts: [{ label: 'Bishopric', unit: '1234567', orgId: '00000000-0000-4000-8000-000000000001', later: 2 }],
  }]], ['hiddenNames', [{ id: 'hiddenNames', v: 1, names: [{ name: 'Sister Ada Lund', hiddenAt: '2026-11-01' }, { name: 'Brother Eli Park', hiddenAt: '2026-12-06' }] }]]]) }),
  saveEntries: vi.fn((_file: string, _tabs: unknown, changes: Change[]) => Promise.resolve(changes.map(change => ({ change, status: 'saved', entry: change.entry })))),
}))

test('a contact saves when its boxes are right, and keeps fields this app doesn’t know', async () => {
  location.hash = '#contacts'
  document.body.append(settingsPage('us/ut/maple-hollow-1st-ward'))
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(document.querySelector('#contacts input'))
  })
  const contacts = document.querySelector('#contacts') ?? document.body
  const type = (box: Element | null | undefined, text: string) => {
    if (!(box instanceof HTMLInputElement)) throw new Error('No box')
    box.value = text
    box.dispatchEvent(new Event('input'))
    box.dispatchEvent(new Event('change', { bubbles: true }))
  }
  const boxes = () => [...contacts.querySelectorAll('input')]

  type(boxes()[1], 'https://example.com/organizations/1234567/00000000-0000-4000-8000-000000000002')
  expect(contacts.querySelector('output')?.textContent).toContain('Not saved: Paste the address')
  expect(saveEntries).not.toHaveBeenCalled()

  type(boxes()[1], 'https://directory.churchofjesuschrist.org/organizations/7654321/00000000-0000-4000-8000-000000000002')
  const press = (text: string) => [...contacts.querySelectorAll('button')].find(({ textContent }) => textContent === text)?.click()
  press('Add contact') // left empty, so it isn't saved
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalledOnce()
  })
  await vi.waitFor(() => {
    expect(rebuildPublic).toHaveBeenCalledWith('file', undefined) // goes live
  })
  expect(vi.mocked(saveEntries).mock.calls[0]?.[2][0]?.entry).toMatchObject({
    contacts: [{ label: 'Bishopric', unit: '7654321', orgId: '00000000-0000-4000-8000-000000000002', later: 2 }],
  })
  expect(boxes()).toHaveLength(6)

  // Removing asks first, because Undo doesn't cover Settings.
  vi.stubGlobal('confirm', vi.fn(() => false))
  press('Remove')
  expect(confirm).toHaveBeenCalledWith('Remove Bishopric? Undo can’t bring it back.')
  expect(boxes()).toHaveLength(6)
})

test('a look setting saves with the defaults, and the preview shows it', async () => {
  vi.mocked(saveEntries).mockClear()
  document.body.replaceChildren(settingsPage('us/ut/maple-hollow-1st-ward'))
  const preview = () => document.querySelector('.settings-preview .program')
  await vi.waitFor(() => {
    expect(preview()).not.toBeNull()
  })
  const change = (name: string, value: string) => {
    const box = [...document.querySelectorAll('#look label')].find(({ textContent }) => textContent.startsWith(name))?.querySelector('input, select')
    if (!(box instanceof HTMLInputElement || box instanceof HTMLSelectElement)) throw new Error(`No ${name}`)
    box.value = value
    box.dispatchEvent(new Event('change'))
  }

  change('Divider', 'star')
  await vi.waitFor(() => {
    expect(preview()?.classList).toContain('divider-star')
  })
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalledOnce()
  })
  await vi.waitFor(() => {
    expect(rebuildPublic).toHaveBeenCalledWith('file', undefined) // goes live
  })
  expect(vi.mocked(saveEntries).mock.calls[0]?.[2][0]?.entry).toMatchObject({ id: 'theme', fonts: 'garamond', divider: 'star' })

  change('Opening Prayer', 'Invocation')
  await vi.waitFor(() => {
    expect(preview()?.textContent).toContain('Invocation')
  })
})

test('a chosen picture is stored, used as the cover and shown in the preview', async () => {
  vi.mocked(saveEntries).mockClear()
  document.body.replaceChildren(settingsPage('us/ut/maple-hollow-1st-ward'))
  await vi.waitFor(() => {
    expect(document.querySelector('.settings-preview .program')).not.toBeNull()
  })
  const input = document.querySelector<HTMLInputElement>('#look input[type="file"]') ?? expect.fail('no file box')
  Object.defineProperty(input, 'files', { value: [new File(['photo'], 'photo.jpg')] })
  input.dispatchEvent(new Event('change'))
  await vi.waitFor(() => {
    expect(document.querySelector('.settings-preview .cover img')?.getAttribute('src')).toBe(PICTURE)
  })
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalledOnce()
  })
  expect(vi.mocked(saveEntries).mock.calls[0]?.[2][0]?.entry).toMatchObject({ id: 'theme', cover: 'new' })
  expect([...document.querySelectorAll<HTMLButtonElement>('#look button')].find(({ textContent }) => textContent === 'Remove cover picture')?.hidden).toBe(false)
})

test('a Media Library picture is checked, then used by its address and credited in the preview', async () => {
  vi.mocked(saveEntries).mockClear()
  document.body.replaceChildren(settingsPage('us/ut/maple-hollow-1st-ward'))
  await vi.waitFor(() => {
    expect(document.querySelector('.settings-preview .program')).not.toBeNull()
  })
  const cover = document.querySelector('#look .picture') ?? expect.fail('no cover picture')
  const [address, page, credit] = [...cover.querySelectorAll<HTMLInputElement>('details input')]
  const use = [...cover.querySelectorAll('button')].find(({ textContent }) => textContent === 'Use this picture') ?? expect.fail('no button')
  const link = 'https://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default'
  Object.assign(address ?? {}, { value: link.replace('www.', '') })
  Object.assign(page ?? {}, { value: 'https://www.churchofjesuschrist.org/media/image/an-example-picture' })
  Object.assign(credit ?? {}, { value: 'An Example Picture, by A. Painter' })
  use.click()
  expect(cover.querySelector('output')?.textContent).toContain('Not saved')

  Object.assign(address ?? {}, { value: ` ${link} ` })
  use.click()
  await vi.waitFor(() => {
    expect(document.querySelector('.settings-preview .cover img')?.getAttribute('src')).toBe(link)
  })
  expect(document.querySelector('.settings-preview .credit')?.textContent).toBe('An Example Picture, by A. Painter')
  expect(cover.querySelector('output')?.textContent).toBe('')
})

test('a seasonal look starts as the usual one, and its own changes leave the usual one alone', async () => {
  vi.mocked(saveEntries).mockClear()
  document.body.replaceChildren(settingsPage('us/ut/maple-hollow-1st-ward'))
  await vi.waitFor(() => {
    expect(document.querySelector('.settings-preview .program')).not.toBeNull()
  })
  const box = (name: string) => [...document.querySelectorAll('#look label')].find(({ textContent }) => textContent.startsWith(name))?.querySelector('input, select') ?? expect.fail(`No ${name}`)
  const change = (name: string, value: string) => {
    const found = box(name)
    if (!(found instanceof HTMLInputElement || found instanceof HTMLSelectElement)) throw new Error(`No ${name}`)
    found.value = value
    found.dispatchEvent(new Event('change', { bubbles: true }))
  }

  ;[...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Add a seasonal look')?.click()
  expect(document.activeElement).toBe(box('Name'))
  change('Name', 'Christmas')
  change('From', '2026-12-01')
  change('To', '2026-12-25')
  change('Divider', 'star')
  await vi.waitFor(() => {
    expect(document.querySelector('.settings-preview .program')?.classList).toContain('divider-star')
  })
  await vi.waitFor(() => {
    expect(saveEntries).toHaveBeenCalled()
  })
  const saved = vi.mocked(saveEntries).mock.calls.flatMap(call => call[2].map(({ entry }) => entry))
  expect(saved.at(-1)).toMatchObject({ id: 'seasons', seasons: [{ name: 'Christmas', from: '2026-12-01', to: '2026-12-25', yearly: true, theme: { divider: 'star' } }] })
  expect(saved.some(entry => entry?.id === 'theme')).toBe(false)
  expect((box('Look to change') as HTMLSelectElement).selectedOptions[0]?.text).toBe('Christmas')

  change('Look to change', '')
  expect(document.activeElement).toBe(box('Look to change'))
  expect(box('Divider')).toHaveProperty('value', 'flourish')
})

test('names removed from statistics are listed only for the bishopric, and can be put back', async () => {
  document.body.replaceChildren(settingsPage('us/ut/maple-hollow-1st-ward'))
  await vi.waitFor(() => {
    expect(document.querySelector('#contacts')).not.toBeNull()
  })
  expect(document.querySelector('#hiddenNames')).toBeNull()

  vi.mocked(saveEntries).mockClear()
  vi.mocked(wardFiles).mockResolvedValueOnce({ program: 'file', public: 'public', bishopric: 'bishopric' })
  document.body.replaceChildren(settingsPage('us/ut/maple-hollow-1st-ward'))
  await vi.waitFor(() => {
    expect(document.querySelector('#hiddenNames')?.textContent).toContain('Sister Ada Lund, removed November 1, 2026')
  })
  document.querySelector<HTMLElement>('#hiddenNames button')?.click()
  expect(document.querySelector('#hiddenNames')?.textContent).not.toContain('Sister Ada Lund')
  expect(document.activeElement?.textContent).toBe('Put back')
  await vi.waitFor(() => {
    expect(vi.mocked(saveEntries).mock.calls[0]?.[2][0]?.entry).toMatchObject({ names: [{ name: 'Brother Eli Park', hiddenAt: '2026-12-06' }] })
  }, { timeout: 3000 }) // autosave waits 2 seconds
})
