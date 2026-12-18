// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { autosave } from './autosave'
import { sampleProgram } from './demo/sample-program'
import { sortItems } from './draft'
import { PROGRAM } from './sheet-store'
import { nextId, weekEditor } from './week-editor'

vi.mock('./google', () => ({}))
vi.mock('./sheet-store', async original => ({ ...await original<typeof import('./sheet-store')>(), saveEntries: vi.fn(() => Promise.resolve([])) }))

async function open(change: (program: ReturnType<typeof sampleProgram>) => void = () => undefined) {
  const program = sampleProgram()
  change(program)
  const editor = await weekEditor(program, '2027-01-14') // a Thursday
  document.body.append(editor)
  return editor
}
afterEach(() => {
  document.body.replaceChildren()
  localStorage.clear()
})

/** Opens the editor as a ward's own page, where it can change things. Gives the edits it would save. */
async function openToEdit() {
  const program = sampleProgram()
  const { Weeks, Config, Announcements } = program
  let store: ReturnType<typeof autosave<typeof PROGRAM>> | undefined
  const editor = await weekEditor(program, '2027-01-14', {
    date: undefined,
    save: (title, onChange) => {
      store = autosave({ fileId: 'file', tabs: PROGRAM, loaded: { Weeks, Config, Announcements }, title, onChange })
      return store
    },
  })
  document.body.append(editor)
  const week = () => store?.entries('Weeks', '2027-01-17') ?? []
  return { editor, week }
}

const field = (editor: HTMLElement, id: string) => editor.querySelector<HTMLElement>(`.program [data-entry=${id}]`)
const boxes = (editor: HTMLElement) => [...editor.querySelectorAll<HTMLInputElement>('.week-fields input')]
const press = (element: Element | null | undefined, key: string) => element?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

test('starts at the coming Sunday, with prompts and what is missing', async () => {
  const editor = await open()
  expect(editor.querySelector('select')?.value).toBe('2027-01-17')
  expect(editor.querySelectorAll('option')).toHaveLength(53) // a year
  expect(field(editor, 'closingPrayer')?.textContent).toBe('Add Benediction')
  expect([...editor.querySelectorAll('.week-panel button')].map(({ textContent }) => textContent)).toEqual(['Benediction'])
})

test('an item opens with a click or the keyboard, and Escape closes it', async () => {
  const editor = await open()
  field(editor, 'speaker1')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor).map(({ value }) => value)).toEqual(['Sister Joanna Reyes', 'Finding peace in small things'])
  })
  expect(boxes(editor).every(({ readOnly }) => readOnly)).toBe(true)
  expect(document.activeElement).toBe(boxes(editor)[0])

  press(boxes(editor)[0], 'Escape')
  await vi.waitFor(() => {
    expect(boxes(editor)).toHaveLength(0)
  })
  expect(document.activeElement).toBe(field(editor, 'speaker1'))

  press(field(editor, 'openingHymn'), 'Enter')
  await vi.waitFor(() => {
    expect(boxes(editor).map(({ value }) => value)).toEqual(['2', 'The Spirit of God'])
  })
})

test('a heading has nothing to open, and the keyboard stays there', async () => {
  const editor = await open()
  const heading = field(editor, 'business')
  heading?.focus()
  press(heading, ' ')
  await vi.waitFor(() => {
    expect(editor.querySelector('.week-panel h2')?.textContent).toBe('Ward Business')
  })
  expect(document.activeElement).toBe(field(editor, 'business'))
})

test('an officer the ward hides opens in the panel', async () => {
  const editor = await open(({ Config, Weeks }) => {
    const display = Config.get('display')?.[0]
    if (display?.id === 'display') Config.set('display', [{ ...display, officers: [] }])
    Weeks.set('2027-01-17', (Weeks.get('2027-01-17') ?? []).filter(({ id }) => id !== 'presiding'))
  })
  const [presiding] = editor.querySelectorAll<HTMLElement>('.week-panel button')
  expect(presiding?.textContent).toBe('Presiding')
  presiding?.click()
  await vi.waitFor(() => {
    expect(editor.querySelectorAll('.week-panel .week-fields input')).toHaveLength(1)
  })
})

test('shows another Sunday, and how it will look', async () => {
  const editor = await open()
  const select = editor.querySelector('select')
  if (select) select.value = '2027-02-07'
  select?.dispatchEvent(new Event('change'))
  await vi.waitFor(() => {
    expect(editor.querySelector('.week-bar')?.textContent).toContain('Fast Sunday')
  })
  expect(editor.querySelector('.program')?.textContent).toContain('Sister Lena Marsh') // the usual chorister
  expect(editor.querySelectorAll('.prompt').length).toBeGreaterThan(5)

  const preview = editor.querySelector<HTMLElement>('[aria-pressed]')
  preview?.click()
  await vi.waitFor(() => {
    expect(editor.querySelectorAll('.prompt')).toHaveLength(0)
  })
  expect(editor.querySelector<HTMLElement>('.week-panel')?.hidden).toBe(true)
})

const button = (editor: HTMLElement, text: string) => [...editor.querySelectorAll('button')].find(({ textContent }) => textContent === text)
const type = (input: HTMLInputElement | undefined, text: string) => {
  if (!input) throw new Error('No box')
  input.value = text
  input.dispatchEvent(new Event('input'))
}

test('the chorister: the usual name, another one, nobody, and back to the usual', async () => {
  const { editor, week } = await openToEdit()
  const chorister = () => week().find(({ id }) => id === 'chorister')
  field(editor, 'chorister')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor)[0]?.value).toBe('Sister Lena Marsh')
  })
  expect(button(editor, 'Use the usual name')).toBeUndefined()

  type(boxes(editor)[0], 'Brother Omar Diaz')
  expect(chorister()).toMatchObject({ kind: 'officer', name: 'Brother Omar Diaz' })

  button(editor, 'Nobody this week')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor)[0]?.value).toBe('')
  })
  expect(chorister()).toMatchObject({ name: '' })
  expect(document.activeElement).toBe(button(editor, 'Nobody this week'))

  button(editor, 'Use the usual name')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor)[0]?.value).toBe('Sister Lena Marsh')
  })
  expect(chorister()).toBeUndefined()
})

test('fills in, adds, moves and removes items, with Escape putting a field back', async () => {
  const { editor, week } = await openToEdit()
  const ids = () => sortItems(week()).map(({ id }) => id)
  field(editor, 'closingPrayer')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor)).toHaveLength(1)
  })
  type(boxes(editor)[0], 'Brother Felix Grant')
  press(boxes(editor)[0], 'Enter')
  await vi.waitFor(() => {
    expect(field(editor, 'closingPrayer')?.textContent).toBe('Brother Felix Grant')
  })

  field(editor, 'speaker2')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor)).toHaveLength(2)
  })
  const before = ids()
  const choice = editor.querySelector<HTMLSelectElement>('.week-add select')
  if (choice) choice.value = [...choice.options].find(({ text }) => text === 'Speaker')?.value ?? ''
  button(editor, 'Add')?.click()
  await vi.waitFor(() => {
    expect(boxes(editor)[0]?.value).toBe('') // the new speaker's
  })
  expect(ids()).toEqual([...before.slice(0, before.indexOf('speaker2') + 1), 'speaker3', ...before.slice(before.indexOf('speaker2') + 1)])
  expect(document.activeElement).toBe(boxes(editor)[0])

  type(boxes(editor)[0], 'Sister Ada Brooks')
  button(editor, 'Move up')?.click()
  await vi.waitFor(() => {
    expect(ids().indexOf('speaker3')).toBe(ids().indexOf('speaker2') - 1)
    expect(document.activeElement).toBe(button(editor, 'Move up'))
  })
  expect(week().find(({ id }) => id === 'speaker3')).toMatchObject({ name: 'Sister Ada Brooks' })
  press(document.activeElement, 'Escape') // puts back the name, but not the move
  await vi.waitFor(() => {
    expect(boxes(editor)).toHaveLength(0)
  })
  expect(week().find(({ id }) => id === 'speaker3')).toMatchObject({ name: '' })
  expect(ids().indexOf('speaker3')).toBe(ids().indexOf('speaker2') - 1)

  field(editor, 'speaker3')?.click()
  await vi.waitFor(() => {
    expect(button(editor, 'Remove')).toBeDefined()
  })
  button(editor, 'Remove')?.click()
  await vi.waitFor(() => {
    expect(ids()).toEqual(before)
    expect(document.activeElement).toBe(field(editor, 'speaker2'))
  })

  const select = editor.querySelector('select')
  if (select) select.value = '2027-02-07'
  select?.dispatchEvent(new Event('change'))
  expect(location.search).toBe('?date=2027-02-07')
})

test('an added item gets the next free id', () => {
  expect(nextId('speaker', new Set(['speaker1', 'speaker2']))).toBe('speaker3')
  expect(nextId('musicalNumber', new Set(['musicalNumber']))).toBe('musicalNumber2')
  expect(nextId('custom', new Set())).toBe('custom')
})
