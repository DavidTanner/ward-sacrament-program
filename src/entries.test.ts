import * as v from 'valibot'
import { expect, test } from 'vitest'
import { defaultWeek } from './default-week'
import { Announcement, ConductingEntry, ConfigEntry, readEntry, Script, ScriptSets, WeekEntry } from './entries'
import { sample } from './sample'
import { WeekType } from './schema'

const [week] = sample.weeks

test.each([
  [WeekEntry, { id: 'k3f', v: 4, kind: 'speaker', order: 2.5, name: 'Sister Mary Evans', changedAt: '2026-12-15T17:00:00Z', changedBy: 'Sister Clara Whitlock' }],
  [WeekEntry, { id: 'week', v: 1, kind: 'week', type: 'noMeeting', reason: 'other', reasonText: 'Snow' }],
  [WeekEntry, { id: 'chorister', v: 1, kind: 'officer', name: '' }],
  [WeekEntry, { id: 'published', v: 1, kind: 'published', snapshot: week }],
  [ConfigEntry, { id: 'ward', v: 1, formatVersion: 1, ...sample.ward }],
  [ConfigEntry, { id: 'theme', v: 1, ...week?.theme }],
  [ConfigEntry, { id: 'labels', v: 1, labels: sample.labels }],
  [ConfigEntry, { id: 'display', v: 1, ...sample.display }],
  [ConfigEntry, { id: 'sections', v: 1, sections: [{ id: 'events', heading: 'Events This Week' }, { id: 'plain' }] }],
  [ConfigEntry, { id: 'contacts', v: 1, contacts: sample.contacts }],
  [ConfigEntry, { id: 'missionaries', v: 1, missionaries: sample.missionaries }],
  [ConfigEntry, { id: 'officers', v: 1, chorister: 'Sister Lena Marsh' }],
  [ConfigEntry, { id: 'hiddenNames', v: 1, names: [{ name: 'Brother Theo Vance', hiddenAt: '2026-12-15' }] }],
  [Announcement, { id: 'a1', v: 1, section: 'events', text: '**Temple night**', from: '2027-01-17', until: '2027-01-22' }],
  [ConductingEntry, { id: 'b1', v: 1, order: 0.5, kind: 'welcome', visitors: 'President Alan Frost' }],
  [ConductingEntry, { id: 'b2', v: 1, order: 3.1, kind: 'sustainings', people: [{ name: 'Sister Hannah Doyle', calling: 'Primary teacher' }, { name: '' }] }],
  [ConductingEntry, { id: 'b3', v: 1, order: 3.2, kind: 'babyBlessing', name: 'June Doyle', givenBy: 'Brother Peter Doyle' }],
  [ConductingEntry, { id: 'b4', v: 1, order: 0.7, kind: 'thankMusic', script: 's1' }],
  [ConductingEntry, { id: 'b5', v: 1, order: 12, kind: 'other', heading: 'Reminder', wording: 'Please stay for the potluck.' }],
  [ConductingEntry, { id: 'openingHymn', v: 1, kind: 'itemScript', wording: 'We\'ll now sing {title}.' }],
  [ConductingEntry, { id: 'set', v: 1, kind: 'set', set: '' }],
  [Script, { id: 's1', v: 1, order: 1, kind: 'testimonies', title: 'Short', text: '[Pause]', set: 'owen' }],
  [ScriptSets, { id: 'sets', v: 1, sets: [{ id: 'owen', name: 'Brother Owen Pruitt' }] }],
])('reads an entry and keeps fields from a newer app, %#', (schema, entry) => {
  const newer = { ...entry, addedLater: { nested: [1] } }
  expect(readEntry(schema, JSON.stringify(newer))).toEqual(newer)
})

test('keeps unknown fields inside lists', () => {
  const entry = { id: 'contacts', v: 1, contacts: sample.contacts.map(contact => ({ ...contact, addedLater: true })) }
  expect(readEntry(ConfigEntry, JSON.stringify(entry))).toEqual(entry)
})

const speaker = { id: 'k3f', v: 1, order: 1, kind: 'speaker', name: '' }
const announcement = { id: 'a1', v: 1, section: 'events', text: '', from: '2027-01-17' }

test.each([
  ['no order', WeekEntry, { ...speaker, order: undefined }],
  ['a negative version', WeekEntry, { ...speaker, v: -1 }],
  ['an unknown kind', WeekEntry, { ...speaker, kind: 'poem' }],
  ['a time that does not exist', WeekEntry, { ...speaker, changedAt: '2026-02-30T17:00:00Z' }],
  ['an unknown officer', WeekEntry, { id: 'usher', v: 1, kind: 'officer', name: '' }],
  ['a newer format', ConfigEntry, { id: 'ward', v: 1, formatVersion: 2, ...sample.ward }],
  ['an unknown Config key', ConfigEntry, { id: 'colors', v: 1 }],
  ['from on a weekday', Announcement, { ...announcement, from: '2027-01-18' }],
  ['until a day that does not exist', Announcement, { ...announcement, until: '2027-02-30' }],
  ['a conducting block in the Program file', WeekEntry, { id: 'b1', v: 1, order: 1, kind: 'releases', people: [] }],
  ['a program item in the Bishopric file', ConductingEntry, speaker],
  ['people without a list', ConductingEntry, { id: 'b1', v: 1, order: 1, kind: 'releases' }],
])('rejects %s', (_, schema, entry) => {
  expect(() => readEntry(schema, JSON.stringify(entry))).toThrow(v.ValiError)
})

test('rejects a cell that is not JSON', () => {
  expect(() => readEntry(WeekEntry, '{"id":')).toThrow(SyntaxError)
})

const start = ['week', 'presiding', 'conducting']
const opening = ['openingHymn', 'openingPrayer', 'business', 'sacramentHymn', 'sacrament']
const speakers = ['youthSpeaker', 'speaker1', 'musicalNumber', 'speaker2']
const closing = ['closingHymn', 'closingPrayer']

test.each<[WeekType, string[]]>([
  ['regular', [...start, ...opening, ...speakers, ...closing]],
  ['fast', [...start, ...opening, 'testimonies', ...closing]],
  ['wardConference', [...start, ...opening, ...speakers, ...closing]],
  ['primary', [...start, ...opening, 'primaryPresentation', ...closing]],
  ['noMeeting', start],
])('default %s week', (type, ids) => {
  const entries = defaultWeek(type)
  expect(entries.map(entry => entry.id)).toEqual(ids)
  expect(entries[0]).toMatchObject({ type })
  for (const entry of entries) expect(readEntry(WeekEntry, JSON.stringify(entry))).toEqual(entry)

  const orders = entries.flatMap(entry => 'order' in entry ? entry.order : [])
  expect(orders).toEqual([...new Set(orders)].sort((a, b) => a - b))
})

test('editing a default week does not change the next one', () => {
  for (const entry of defaultWeek('regular')) entry.v = 9
  expect(defaultWeek('regular').every(entry => entry.v === 0)).toBe(true)
})
