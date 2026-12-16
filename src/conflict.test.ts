import { expect, test } from 'vitest'
import { mergeEntry, WHOLE } from './conflict'

const loaded = { id: 'k3f', v: 4, kind: 'speaker', order: 7, name: 'Miles Anders', topic: 'Faith', changedBy: 'A', changedAt: '2026-12-15T17:00:00Z' }
const theirs = (changes: object, v = 5) => ({ ...loaded, v, changedBy: 'B', changedAt: '2026-12-16T17:00:00Z', ...changes })
const mine = (changes: object) => ({ ...loaded, ...changes })

test('keeps fields only one person changed', () => {
  const current = theirs({ name: 'Sister Joanna Reyes', addedLater: true })
  expect(mergeEntry({ loaded, current, mine: mine({ topic: 'Hope' }) })).toMatchObject({
    ask: [],
    loaded: 5,
    save: true,
    entry: { v: 5, name: 'Sister Joanna Reyes', topic: 'Hope', addedLater: true },
  })
  // Clearing a field is a change too.
  expect(mergeEntry({ loaded, current, mine: mine({ topic: undefined }) }).entry).toMatchObject({ name: 'Sister Joanna Reyes', topic: undefined })
})

test('asks about a field both changed, then uses the pick', () => {
  const versions = { loaded, current: theirs({ name: 'Theirs', topic: 'Hope' }), mine: mine({ name: 'Mine' }) }
  expect(mergeEntry(versions).ask).toEqual(['name'])
  expect(mergeEntry(versions, { name: 'mine' })).toMatchObject({ ask: [], save: true, entry: { name: 'Mine', topic: 'Hope' } })
  expect(mergeEntry(versions, { name: 'current' })).toMatchObject({ ask: [], save: false, entry: { name: 'Theirs', topic: 'Hope' } })
})

test('the same change by both is no conflict', () => {
  expect(mergeEntry({ loaded, current: theirs({ name: 'Same' }), mine: mine({ name: 'Same' }) })).toMatchObject({ ask: [], save: false, entry: { v: 5, name: 'Same' } })
})

test('moving an entry never asks: the later save wins', () => {
  expect(mergeEntry({ loaded, current: theirs({ order: 2.5 }), mine: mine({ order: 3.5 }) })).toMatchObject({ ask: [], entry: { order: 3.5 } })
})

test('someone else removed the entry', () => {
  const versions = { loaded, current: null, mine: mine({ name: 'Mine' }) }
  expect(mergeEntry(versions).ask).toEqual([WHOLE])
  // Saved as new, with a version above the removed one.
  expect(mergeEntry(versions, { [WHOLE]: 'mine' })).toMatchObject({ ask: [], loaded: 0, save: true, entry: { v: 4, name: 'Mine' } })
  expect(mergeEntry(versions, { [WHOLE]: 'current' })).toMatchObject({ ask: [], entry: null, save: false })
  expect(mergeEntry({ loaded, current: null, mine: loaded })).toMatchObject({ ask: [], entry: null, save: false })
  expect(mergeEntry({ loaded, current: null, mine: null })).toMatchObject({ ask: [], entry: null, save: false })
})

test('I removed the entry and someone else changed it', () => {
  const versions = { loaded, current: theirs({ name: 'Theirs' }), mine: null }
  expect(mergeEntry(versions).ask).toEqual([WHOLE])
  expect(mergeEntry(versions, { [WHOLE]: 'mine' })).toMatchObject({ entry: null, loaded: 5, save: true })
  expect(mergeEntry(versions, { [WHOLE]: 'current' })).toMatchObject({ entry: { name: 'Theirs' }, save: false })
  // Saved again without a change, so the removal stands.
  expect(mergeEntry({ loaded, current: theirs({}), mine: null })).toMatchObject({ ask: [], entry: null, save: true })
})

test('a save that worked but whose reply was lost', () => {
  const saved = mine({ name: 'Sent' })
  const sent = [mine({ name: 'Sent before' }), saved]
  const current = theirs({ name: 'Sent' })
  expect(mergeEntry({ loaded, current, sent, mine: saved })).toMatchObject({ ask: [], save: false, entry: { v: 5 } })
  // The editor typed more since. Without `sent` this would look like two people's changes.
  expect(mergeEntry({ loaded, current, sent, mine: mine({ name: 'Sent and more' }) })).toMatchObject({ ask: [], loaded: 5, save: true, entry: { v: 5, name: 'Sent and more' } })
  expect(mergeEntry({ loaded, current: null, sent: [null], mine: mine({ name: 'Put back' }) })).toMatchObject({ ask: [], loaded: 0, save: true, entry: { v: 4, name: 'Put back' } })
  // It never arrived, and someone else changed the entry.
  expect(mergeEntry({ loaded, current: theirs({ name: 'Theirs' }), sent, mine: saved }).ask).toEqual(['name'])
})

test('two people start the same week', () => {
  const start = { id: 'speaker1', v: 0, kind: 'speaker', order: 7, name: '' }
  const named = { ...start, name: 'Mine' }
  expect(mergeEntry({ loaded: start, current: { ...start, v: 1 }, mine: named })).toMatchObject({ ask: [], loaded: 1, save: true, entry: { v: 1, name: 'Mine' } })
})
