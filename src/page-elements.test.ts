// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { weekPicker } from './page-elements'

function open(first: string) {
  const chosen: string[] = []
  const { picker, show } = weekPicker(['2026-11-01'], first, 'en', 3, (sunday) => {
    chosen.push(sunday)
    show(sunday)
  })
  const box = picker.querySelector('input') ?? expect.fail('no box')
  const press = (name: string) => picker.querySelector<HTMLElement>(`[aria-label="${name}"]`)?.click()
  const type = (text: string) => {
    box.value = text
    box.dispatchEvent(new Event('change'))
  }
  return { picker, box, chosen, press, type }
}

test('suggests the saved weeks and the weeks ahead, and shows the Sunday by name', () => {
  const { picker, box } = open('2026-12-20')
  expect(box.getAttribute('aria-label')).toBe('Sunday')
  expect(box.list?.id).toBe(picker.querySelector('datalist')?.id)
  expect([...picker.querySelectorAll('option')].map(({ value }) => value)).toEqual(['November 1, 2026', 'December 20, 2026', 'December 27, 2026', 'January 3, 2027'])
  expect(box.value).toBe('December 20, 2026')
})

test('the buttons move a week, across a month and a year', () => {
  const { box, chosen, press } = open('2026-12-27')
  press('Next week')
  expect(box.value).toBe('January 3, 2027')
  press('Previous week')
  press('Previous week')
  expect(chosen).toEqual(['2027-01-03', '2026-12-27', '2026-12-20'])
  const { chosen: later, press: pressLater } = open('2027-01-31')
  pressLater('Next week')
  pressLater('Previous week')
  pressLater('Previous week')
  expect(later).toEqual(['2027-02-07', '2027-01-31', '2027-01-24'])
})

test('opens a suggestion as typed, or the ISO date of any Sunday', () => {
  const { box, chosen, type } = open('2026-12-20')
  type('  november 1, 2026 ')
  type('2027-06-06') // not suggested, but a Sunday
  expect(chosen).toEqual(['2026-11-01', '2027-06-06'])
  expect(box.value).toBe('June 6, 2027')
  expect(box.hasAttribute('aria-invalid')).toBe(false)
})

test('a suggestion picked from the list opens at once, but typing waits for Enter', () => {
  const { box, chosen } = open('2026-12-20')
  box.value = 'December 27, 2026'
  box.dispatchEvent(new InputEvent('input', { inputType: 'insertText' })) // typed
  expect(chosen).toEqual([])
  box.dispatchEvent(new InputEvent('input', { inputType: 'insertReplacementText' })) // picked
  box.dispatchEvent(new Event('change')) // when the box is left
  expect(chosen).toEqual(['2026-12-27'])
})

test('anything else puts the Sunday back and says why', () => {
  const { picker, box, chosen, type } = open('2026-12-20')
  for (const typed of ['2026-12-21', '2026-02-31', 'next week', 'December 20, 2026']) type(typed)
  expect(chosen).toEqual([]) // the last is the Sunday already shown
  type('2026-12-21')
  expect(box.value).toBe('December 20, 2026')
  expect(box.getAttribute('aria-invalid')).toBe('true')
  const error = picker.querySelector('output')
  expect(error?.textContent).toBe('Choose a Sunday from the list')
  expect(box.getAttribute('aria-describedby')).toBe(error?.id)
  type('December 27, 2026')
  expect(box.hasAttribute('aria-invalid')).toBe(false)
  expect(error?.textContent).toBe('')
})

test('the box empties while focused, so every Sunday is suggested, and gets the Sunday back if left empty', () => {
  const { box, chosen } = open('2026-12-20')
  box.dispatchEvent(new FocusEvent('focus'))
  expect(box.value).toBe('')
  expect(box.placeholder).toBe('December 20, 2026')
  box.dispatchEvent(new Event('change')) // emptied by hand, then left
  box.dispatchEvent(new FocusEvent('blur'))
  expect(chosen).toEqual([])
  expect(box.value).toBe('December 20, 2026')
  expect(box.hasAttribute('aria-invalid')).toBe(false)
})

test('after a pick, a focused box stays empty for the next one', () => {
  const { picker, box, chosen } = open('2026-12-20')
  document.body.append(picker)
  box.focus()
  box.value = 'December 27, 2026'
  box.dispatchEvent(new InputEvent('input', { inputType: 'insertReplacementText' }))
  expect(chosen).toEqual(['2026-12-27'])
  expect(box.value).toBe('')
  expect(box.placeholder).toBe('December 27, 2026')
  picker.remove()
})
