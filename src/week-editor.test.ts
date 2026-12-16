// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { sampleProgram } from './demo/sample-program'
import { weekEditor } from './week-editor'

async function open(change: (program: ReturnType<typeof sampleProgram>) => void = () => undefined) {
  const program = sampleProgram()
  change(program)
  const editor = await weekEditor(program, '2027-01-14') // a Thursday
  document.body.append(editor)
  return editor
}
afterEach(() => {
  document.body.replaceChildren()
})

const field = (editor: HTMLElement, id: string) => editor.querySelector<HTMLElement>(`.program [data-entry=${id}]`)
const boxes = (editor: HTMLElement) => [...editor.querySelectorAll<HTMLInputElement>('.week-fields input')]
const press = (element: Element | null | undefined, key: string) => element?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

test('starts at the coming Sunday, with prompts and what is missing', async () => {
  const editor = await open()
  expect(editor.querySelector('select')?.value).toBe('2027-01-17')
  expect(editor.querySelectorAll('option')).toHaveLength(12)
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
