import { expect, test } from 'vitest'
import * as v from 'valibot'
import { scriptBlanks, startingBlocks, toSteps, unknownBlank, weekSet, type Bishopric } from './conducting'
import { startingWeek } from './default-week'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'
import { Block, ScriptKind, type ConductingEntry, type WeekEntry } from './entries'
import { chooseLabels } from './labels'
import { NEW_ITEMS, nextId } from './week-editor'

const SUNDAY = '2027-01-17'
const program = sampleProgram()
const week = program.Weeks.get(SUNDAY) ?? []
const labels = chooseLabels({}, {})
const blocks = (bishopric: Bishopric) => bishopric.Weeks.get(SUNDAY) ?? []
const script = { v: 1, order: 99, title: '', set: '' }

function step(id: string, { bishopric = sampleBishopric(), entries = week, extra = [], set = '' }: { bishopric?: Bishopric, entries?: WeekEntry[], extra?: ConductingEntry[], set?: string } = {}) {
  const found = toSteps(program, entries, bishopric, [...blocks(bishopric).filter(entry => !extra.some(({ id }) => id === entry.id)), ...extra], set, labels).find(step => step.id === id)
  return found ?? expect.fail(`no step ${id}`)
}

test('blocks go between the program items', () => {
  const ids = toSteps(program, week, sampleBishopric(), blocks(sampleBishopric()), '', labels).map(({ id }) => id)
  expect(ids.slice(0, 7)).toEqual(['welcome', 'thankMusic', 'openingHymn', 'openingPrayer', 'business', 'r1', 'r2'])
})

test('a list of names is never joined into a sentence', () => {
  expect(step('r2').lines).toEqual([
    { say: 'We have called the following to serve. Please stand as your name is read:' },
    { people: [{ name: 'Sister Hannah Doyle', calling: 'Primary teacher' }, { name: 'Brother Peter Lindqvist', calling: 'Sunday School president' }] },
    { say: 'Those in favor of sustaining them, please show it by raising your hand.' },
    { direction: 'Pause' },
    { say: 'Any opposed, by the same sign.' },
  ])
  const people = [{ name: ' ', calling: '' }, { name: '', calling: 'Ward clerk' }, { name: 'Brother Ian Cole' }]
  expect(step('r2', { extra: [{ id: 'r2', v: 1, kind: 'sustainings', order: 3.6, people }] }).lines[1]).toEqual({ people: [
    { name: 'Name not entered', calling: 'Ward clerk' },
    { name: 'Brother Ian Cole', calling: '' },
  ] })
  expect(step('r2', { extra: [{ id: 'r2', v: 1, kind: 'sustainings', order: 3.6, people: [] }] }).lines[1]).toEqual({ say: 'Not entered' })
})

test('wording for the week, then the chosen script, then the set, then the ward', () => {
  const say = (options: Parameters<typeof step>[1]) => step('welcome', options).lines[0]
  const bishopric = sampleBishopric()
  bishopric.Scripts.set('long', [{ ...script, id: 'long', kind: 'welcome', text: 'A long welcome from {conducting}.' }])
  const welcome = { id: 'welcome', v: 1, kind: 'welcome' as const, order: 0.4 }
  expect(say({ bishopric })).toEqual({ say: 'Welcome to sacrament meeting. Bishop Daniel Hartwell is presiding, and Brother Owen Pruitt is conducting.' })
  expect(say({ bishopric, set: 'owen' })).toEqual({ say: 'Good morning, and welcome. Bishop Daniel Hartwell is presiding, and I am Brother Owen Pruitt.' })
  expect(say({ bishopric, set: 'owen', extra: [{ ...welcome, script: 'long' }] })).toEqual({ say: 'A long welcome from Brother Owen Pruitt.' })
  expect(say({ bishopric, extra: [{ ...welcome, script: 'long', wording: 'Hello from {conducting}.' }] })).toEqual({ say: 'Hello from Brother Owen Pruitt.' })
  // The chosen script was removed.
  expect(say({ bishopric, set: 'owen', extra: [{ ...welcome, script: 'gone' }] })).toEqual(say({ bishopric, set: 'owen' }))
  expect(step('speaker1', { extra: [{ id: 'speaker1', v: 1, kind: 'itemScript', wording: '{name} will speak about {topic}.' }] }).lines)
    .toEqual([{ say: 'Sister Joanna Reyes will speak about Finding peace in small things.' }])
})

test('a set can leave out the ward\'s scripts', () => {
  const bishopric = sampleBishopric()
  bishopric.Config.set('sets', [{ id: 'sets', v: 2, sets: [{ id: 'owen', name: 'Brother Owen Pruitt', useWard: false }] }])
  expect(step('welcome', { bishopric, set: 'owen' }).lines[0]).toEqual({ say: 'Good morning, and welcome. Bishop Daniel Hartwell is presiding, and I am Brother Owen Pruitt.' })
  expect(step('thankMusic', { bishopric, set: 'owen' }).lines).toEqual([])
  expect(step('thankMusic', { set: 'owen' }).lines).toHaveLength(1) // by default, the ward's
})

test('the library marks a blank no week could fill, and every blank it offers can be filled', () => {
  expect(unknownBlank('{presiding} {visitors} {speaker3} {closingHymn.number} {musicalNumber2.performers}', 'welcome')).toBeUndefined()
  expect(unknownBlank('{visitors} {people}', 'welcome')).toBe('people')
  expect(unknownBlank('{nmae}', 'speaker')).toBe('nmae')
  // Any item the editor can add, also a second one.
  const added = NEW_ITEMS.filter(({ kind }) => kind !== 'section').flatMap(({ id }) => [`{${id}}`, `{${nextId(id, new Set([id]))}.title}`])
  expect(unknownBlank(added.join(' '), 'other')).toBeUndefined()
  expect(unknownBlank('{speaker1.nmae}', 'speaker')).toBe('speaker1.nmae')
  const more: Block[] = [
    { id: 'o', v: 0, order: 3.7, kind: 'ordinations', people: [] },
    { id: 'n', v: 0, order: 3.8, kind: 'newMembers', people: [] },
    { id: 'b', v: 0, order: 3.9, kind: 'babyBlessing', name: '' },
    { id: 'c', v: 0, order: 3.95, kind: 'confirmation', name: '' },
  ]
  for (const entry of [...week, ...blocks(sampleBishopric()), ...more]) {
    const kind = entry.kind === 'section' ? entry.name : entry.kind
    if (!v.is(ScriptKind, kind)) continue
    const wording = scriptBlanks(kind).map(name => `{${name}}`).join(' ')
    const choice: ConductingEntry = v.is(Block, entry) ? { ...entry, wording } : { id: entry.id, v: 1, kind: 'itemScript', wording }
    expect(step(entry.id, { extra: [choice] }).lines[0], kind).not.toHaveProperty('direction')
  }
})

test('a script with an unknown blank is never read out', () => {
  expect(step('welcome', { extra: [{ id: 'welcome', v: 1, kind: 'welcome', order: 0.4, wording: 'Hello.\nHere is {name}.' }] }).lines)
    .toEqual([{ direction: 'This script can’t be used: there is no blank {name} here.' }])
})

test('“Anything else” gets no script by itself', () => {
  const bishopric = sampleBishopric()
  bishopric.Scripts.set('x', [{ ...script, id: 'x', kind: 'other', text: 'Anything' }])
  const other = { id: 'o', v: 1, kind: 'other' as const, order: 3.9, heading: 'Thanks to the choir' }
  expect(step('o', { bishopric, extra: [other] })).toMatchObject({ title: 'Thanks to the choir', lines: [] })
  expect(step('o', { bishopric, extra: [{ ...other, script: 'x' }] }).lines).toEqual([{ say: 'Anything' }])
})

test('a step with no script shows only its specifics', () => {
  expect(step('closingPrayer')).toEqual({ id: 'closingPrayer', title: 'Closing Prayer', detail: 'Not entered', lines: [] })
})

test('the set is the one named for who conducts, unless the week has its own', () => {
  const bishopric = sampleBishopric()
  const conducting = (name: string): WeekEntry[] => [{ id: 'conducting', v: 1, kind: 'officer', name }]
  expect(weekSet(program, week, bishopric, [])).toBe('owen')
  expect(weekSet(program, conducting(' brother  OWEN pruitt '), bishopric, [])).toBe('owen')
  expect(weekSet(program, conducting('Brother Sam Lee'), bishopric, [])).toBe('')
  expect(weekSet(program, [], bishopric, [])).toBe('')
  expect(weekSet(program, week, bishopric, [{ id: 'set', v: 1, kind: 'set', set: '' }])).toBe('')
  expect(weekSet(program, week, bishopric, [{ id: 'set', v: 1, kind: 'set', set: 'removed' }])).toBe('owen')
})

test('a week nobody has prepared gets the usual blocks', () => {
  const steps = (date: string, type: 'regular' | 'fast') => toSteps(program, startingWeek(date), sampleBishopric(), startingBlocks(type), '', labels).map(({ id }) => id)
  expect(steps('2027-02-14', 'regular').slice(0, 3)).toEqual(['welcome', 'thankMusic', 'openingHymn'])
  const fast = steps('2027-02-07', 'fast')
  expect(fast.slice(fast.indexOf('sacrament'), fast.indexOf('sacrament') + 3)).toEqual(['sacrament', 'fastSunday', 'testimonies'])
})

test('a hymn shows as "#2 The Spirit of God", and a script words it from {number} and {title}', () => {
  expect(step('sacramentHymn')).toMatchObject({ detail: '#193 I Stand All Amazed', lines: [{ say: 'We’ll now sing hymn number 193, I Stand All Amazed.' }] })
  const noTitle = week.map(entry => entry.id === 'sacramentHymn' ? { ...entry, title: ' ' } : entry)
  expect(step('sacramentHymn', { entries: noTitle })).toMatchObject({ detail: '#193', lines: [{ say: 'We’ll now sing hymn number 193, Not entered.' }] })
})

test('any script can name any program item', () => {
  expect(step('openingHymn').lines).toEqual([{ say: 'We’ll begin by singing hymn number 2, The Spirit of God, after which Sister Clara Whitlock will offer the invocation.' }])
  const wording = 'We thank {speaker1} and {speaker2} for their thoughts.\nWe’ll close with hymn {closingHymn.number}, {closingHymn.title}. {closingPrayer} will offer the benediction.\nOur theme was {speaker1.topic}.'
  expect(step('closingHymn', { extra: [{ id: 'closingHymn', v: 1, kind: 'itemScript', wording }] }).lines).toEqual([
    { say: 'We thank Sister Joanna Reyes and Brother Samuel Okoro for their thoughts.' },
    { say: 'We’ll close with hymn 152, God Be with You Till We Meet Again. Not entered will offer the benediction.' },
    { say: 'Our theme was Finding peace in small things.' },
  ])
  // A fast Sunday has no speakers, so a script that names one says so instead of reading out a hole.
  const fast = startingWeek('2027-02-07')
  expect(step('closingHymn', { entries: fast, extra: [{ id: 'closingHymn', v: 1, kind: 'itemScript', wording }] }).lines)
    .toEqual([{ direction: 'This script can’t be used: there is no blank {speaker1} here.' }])
})

test('ordinations name their office once, with one block per office', () => {
  const bishopric = sampleBishopric()
  bishopric.Scripts.set('o', [{ ...script, id: 'o', kind: 'ordinations', text: 'The following are being considered for ordination to the office of {office}:\n{people}\nAll in favor, please show it.' }])
  const ordination = (id: string, office: string, names: string[]) => ({ id, v: 1, kind: 'ordinations' as const, order: 3.7, office, people: names.map(name => ({ name })) })
  const deacons = step('d', { bishopric, extra: [ordination('d', 'deacon', ['Brother Ian Cole', 'Brother Levi Shaw'])] })
  expect(deacons.title).toBe('Ordinations: deacon')
  expect(deacons.lines).toEqual([
    { say: 'The following are being considered for ordination to the office of deacon:' },
    { people: [{ name: 'Brother Ian Cole', calling: '' }, { name: 'Brother Levi Shaw', calling: '' }] },
    { say: 'All in favor, please show it.' },
  ])
  expect(step('t', { bishopric, extra: [ordination('t', ' ', ['Brother Ian Cole'])] })).toMatchObject({ title: 'Ordinations', lines: [{ say: 'The following are being considered for ordination to the office of Not entered:' }, {}, {}] })
})
