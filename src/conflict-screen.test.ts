// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { WHOLE } from './conflict'
import { askConflicts } from './conflict-screen'

const loaded = { id: 'a', v: 1, kind: 'hymn', role: 'opening', order: 1, number: 2, title: 'The Spirit of God' }
const theirs = { ...loaded, v: 2, number: 5, changedBy: '<b>Theo</b>', changedAt: '2026-12-16T17:00:00Z' }
const mine = { ...loaded, number: 193 }

const dialog = () => document.querySelector('dialog')
const choose = (text: string) => {
  [...document.querySelectorAll('label')].find(label => label.textContent.includes(text))?.click()
}

const showModal = vi.fn()

beforeEach(() => {
  showModal.mockClear()
  HTMLDialogElement.prototype.showModal = showModal // jsdom has none
})
afterEach(() => {
  document.body.replaceChildren()
})

test('asks only about what can not be settled, and gives the picks', async () => {
  const answer = askConflicts([
    { title: 'Closing Hymn', versions: { loaded, current: theirs, mine: loaded } },
    { title: 'Opening Hymn', versions: { loaded, current: theirs, mine } },
    { title: 'Speaker', versions: { loaded, current: null, mine } },
  ])
  expect([...document.querySelectorAll('h3')].map(({ textContent }) => textContent)).toEqual(['Opening Hymn', 'Speaker'])
  expect(document.querySelector('legend')?.textContent).toBe('Hymn number')
  expect([...document.querySelectorAll('.text')].slice(0, 2).map(({ textContent }) => textContent)).toEqual(['193', '5'])
  expect(document.querySelectorAll('.who')[1]?.textContent).toContain('<b>Theo</b>, ')

  const save = document.querySelector('button')
  save?.click()
  expect(dialog()).not.toBeNull() // nothing is picked yet
  dialog()?.dispatchEvent(new Event('close')) // Escape
  expect(showModal).toHaveBeenCalledTimes(2)
  choose('193')
  choose('Leave it removed')
  save?.click()
  expect(await answer).toEqual([{}, { number: 'mine' }, { [WHOLE]: 'current' }])
  expect(dialog()).toBeNull()
})

test('shows nothing when everything can be combined', async () => {
  const other = { ...loaded, title: 'Other' }
  expect(await askConflicts([{ title: 'Hymn', versions: { loaded, current: theirs, mine: other } }])).toEqual([{}])
  expect(showModal).not.toHaveBeenCalled()
})

test('shows lists, choices and what was typed', () => {
  const contacts = (label: string) => [{ label, note: 'By the gym' }, { label: 'Relief Society' }]
  const entry = { id: 'x', v: 1, contacts: [], type: 'regular', name: '' }
  const current = { ...entry, contacts: contacts('Bishopric'), type: 'fast', name: 'Miles' }
  const mine = { ...entry, contacts: contacts('Elders'), type: 'wardConference', name: 'miles' }
  void askConflicts([{ title: 'Test', versions: { loaded: entry, current, mine } }])
  expect([...document.querySelectorAll('.text')].map(({ textContent }) => textContent)).toEqual([
    'Label: Elders, Note: By the gym\nLabel: Relief Society',
    'Label: Bishopric, Note: By the gym\nLabel: Relief Society',
    'Ward conference',
    'fast',
    'miles',
    'Miles',
  ])
})
