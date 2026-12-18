// Works out what the person conducting says. The rules are in docs/conducting.md.
import * as v from 'valibot'
import { itemTitle, officerName, sortItems, type Program } from './draft'
import { Block, type ConductingEntry, type ItemEntry, type Script, type ScriptKind, type ScriptSets, type WeekEntry } from './entries'
import type { LabelKey } from './labels'
import { OfficerRole, type WeekType } from './schema'

/** From `loadEntries`. */
export interface Bishopric {
  Weeks: Map<string, ConductingEntry[]>
  Scripts: Map<string, Script[]>
  Config: Map<string, ScriptSets[]>
}

interface Person { name: string, calling: string }

/** A line to say, a list of names to read, or something to do, such as "Pause". */
export type Line = { say: string } | { people: Person[] } | { direction: string }

/** A program item or a block. `lines` is empty if no script fits it. */
export interface Step { id: string, title: string, detail: string, lines: Line[] }

const NOT_ENTERED = 'Not entered'

const blockTitles: Record<Block['kind'], string> = {
  welcome: 'Welcome',
  thankMusic: 'Thank the music',
  releases: 'Releases',
  sustainings: 'Sustainings',
  ordinations: 'Ordinations',
  newMembers: 'New members',
  babyBlessing: 'Baby blessing',
  confirmation: 'Confirmation',
  fastSunday: 'Fast Sunday',
  holiday: 'Holiday',
  other: 'Anything else',
}

/** What the library calls each kind of script. */
export const kindNames: Record<ScriptKind, string> = {
  ...blockTitles,
  hymn: 'Hymn',
  prayer: 'Prayer',
  speaker: 'Speaker',
  musicalNumber: 'Musical number',
  custom: 'Other program item',
  business: 'Ward business',
  sacrament: 'Sacrament',
  testimonies: 'Testimonies',
  primaryPresentation: 'Primary presentation',
}

/** The blanks a kind fills in, as `blockBlanks` and `itemBlanks` give them. */
const kindBlanks: Partial<Record<ScriptKind, string[]>> = {
  welcome: ['visitors'],
  releases: ['people'],
  sustainings: ['people'],
  newMembers: ['people'],
  ordinations: ['office', 'people'],
  babyBlessing: ['name', 'givenBy'],
  confirmation: ['name', 'givenBy'],
  hymn: ['number', 'title'],
  prayer: ['name'],
  speaker: ['name', 'topic'],
  musicalNumber: ['performers', 'title'],
  custom: ['name'],
}

/** A program item, by the ids `NEW_ITEMS` and `nextId` in week-editor.ts give them, and one part of it. */
const ITEM_BLANK = /^((opening|sacrament|intermediate|closing)Hymn|(opening|closing)Prayer|youthSpeaker|speaker|musicalNumber|custom)\d*(\.(number|title|name|topic|performers))?$/

/** The blanks the library offers for a kind: the officers' and its own. */
export function scriptBlanks(kind: ScriptKind): string[] {
  return [...OfficerRole.options, ...kindBlanks[kind] ?? []]
}

/** The first blank no week could fill. Program items are checked by name only, because which ones a week has differs. */
export function unknownBlank(text: string, kind: ScriptKind): string | undefined {
  const known = scriptBlanks(kind)
  return blanksIn(text).find(name => !known.includes(name) && !ITEM_BLANK.test(name))
}

function blanksIn(text: string): string[] {
  return [...text.matchAll(/\{([^{}]*)\}/g)].map(([, name = '']) => name)
}

export function blockTitle(block: Block): string {
  if (block.kind === 'ordinations' && block.office?.trim()) return `${blockTitles.ordinations}: ${block.office.trim()}`
  return (block.kind === 'other' && block.heading.trim()) || blockTitles[block.kind]
}

/** The blocks of a week nobody has prepared yet. Their places are between the items of `defaultWeek`. */
export function startingBlocks(type: WeekType): Block[] {
  if (type === 'noMeeting') return []
  return [
    { id: 'welcome', v: 0, order: 0.4, kind: 'welcome' },
    { id: 'thankMusic', v: 0, order: 0.7, kind: 'thankMusic' },
    ...type === 'fast' ? [{ id: 'fastSunday', v: 0, order: 5.5, kind: 'fastSunday' as const }] : [],
  ]
}

/** The set whose name is who is conducting, unless the week has its own choice. Empty is the ward's scripts. */
export function weekSet(program: Program, entries: WeekEntry[], bishopric: Bishopric, conducting: ConductingEntry[]): string {
  const sets = bishopric.Config.get('sets')?.[0]?.sets ?? []
  const own = conducting.find(entry => entry.kind === 'set')
  // The chosen set may have been removed since.
  if (own && (own.set === '' || sets.some(({ id }) => id === own.set))) return own.set
  const name = plain(officerName(program, entries, 'conducting') ?? '')
  return sets.find(set => plain(set.name) === name)?.id ?? ''
}

/** For comparing names: case and extra spaces don't count. */
export function plain(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Always shown on the page, even if the ward hides them on its program. */
export function officerText(program: Program, entries: WeekEntry[], role: OfficerRole): string {
  const name = officerName(program, entries, role)?.trim()
  if (name) return name
  const isMusic = role === 'chorister' || role === 'accompanist'
  return isMusic && name === '' ? 'Nobody this week' : NOT_ENTERED
}

export function toSteps(program: Program, entries: WeekEntry[], bishopric: Bishopric, conducting: ConductingEntry[], set: string, labels: Record<LabelKey, string>): Step[] {
  const scripts = [...bishopric.Scripts.values()].flat().sort((a, b) => a.order - b.order)
  const useWard = bishopric.Config.get('sets')?.[0]?.sets.find(({ id }) => id === set)?.useWard !== false
  const officers = Object.fromEntries(OfficerRole.options.map(role => [role, officerText(program, entries, role)]))
  const blocks = conducting.filter(entry => v.is(Block, entry))
  const choices = conducting.filter(entry => entry.kind === 'itemScript')
  const items = sortItems(entries)
  const anyItem = programBlanks(items)
  return [...items, ...blocks].sort((a, b) => a.order - b.order).map((entry) => {
    const isBlock = v.is(Block, entry)
    const choice = isBlock ? entry : choices.find(({ id }) => id === entry.id)
    const kind: ScriptKind = entry.kind === 'section' ? entry.name : entry.kind
    const text = chooseText(scripts, kind, choice, set, useWard)
    const blanks: Blanks = isBlock ? blockBlanks(entry) : itemBlanks(entry)
    const title = isBlock ? blockTitle(entry) : itemTitle(entry, labels)
    return { id: entry.id, title, detail: isBlock ? '' : itemDetail(entry), lines: fill(text, { ...anyItem, ...officers, ...blanks }) }
  })
}

/** Wording for this week, then the chosen script, then the first of its kind in the week's set, then in the ward's unless the set says not to. */
function chooseText(scripts: Script[], kind: ScriptKind, choice: { script?: string | undefined, wording?: string | undefined } | undefined, set: string, useWard: boolean): string {
  if (choice?.wording?.trim()) return choice.wording
  const chosen = scripts.find(({ id }) => id === choice?.script)
  // "Anything else" never gets a script by itself.
  if (chosen || kind === 'other') return chosen?.text ?? ''
  const fitting = scripts.filter(script => script.kind === kind)
  return (fitting.find(script => script.set === set) ?? (useWard ? fitting.find(script => script.set === '') : undefined))?.text ?? ''
}

type Blanks = Record<string, string | undefined | Person[]>

/** Any program item, from any script: {speaker1}, {speaker1.topic}, {openingHymn.number}. */
function programBlanks(items: ItemEntry[]): Blanks {
  return Object.fromEntries(items.filter(item => item.kind !== 'section').flatMap((item): [string, Blanks[string]][] => [
    [item.id, itemDetail(item)],
    ...Object.entries(itemBlanks(item)).map(([field, value]): [string, Blanks[string]] => [`${item.id}.${field}`, value]),
  ]))
}

function itemBlanks(item: ItemEntry): Blanks {
  switch (item.kind) {
    case 'hymn':
      return { number: item.number?.toString(), title: item.title }
    case 'prayer':
      return { name: item.name }
    case 'speaker':
      return { name: item.name, topic: item.topic }
    case 'musicalNumber':
      return { performers: item.performers, title: item.title }
    case 'custom':
      return { name: item.text }
    case 'section':
      return {}
  }
}

function blockBlanks(block: Block): Blanks {
  switch (block.kind) {
    case 'welcome':
      return { visitors: block.visitors }
    case 'babyBlessing':
    case 'confirmation':
      return { name: block.name, givenBy: block.givenBy }
    case 'ordinations':
      return { office: block.office, people: peopleList(block.people) }
    case 'releases':
    case 'sustainings':
    case 'newMembers':
      return { people: peopleList(block.people) }
    default:
      return {}
  }
}

function peopleList(people: { name: string, calling?: string | undefined }[]): Person[] {
  return people
    .map(({ name, calling = '' }) => ({ name: name.trim(), calling: calling.trim() }))
    .filter(({ name, calling }) => name || calling)
    .map(({ name, calling }) => ({ name: name || 'Name not entered', calling }))
}

/** What the program shows beside an item's title. */
function itemDetail(item: ItemEntry): string {
  switch (item.kind) {
    case 'hymn':
      return [item.number && `#${String(item.number)}`, item.title.trim()].filter(Boolean).join(' ') || NOT_ENTERED
    case 'prayer':
    case 'speaker':
      return item.name?.trim() || NOT_ENTERED
    case 'musicalNumber':
      return item.performers.trim() || NOT_ENTERED
    case 'custom':
      return item.text.trim() || NOT_ENTERED
    case 'section':
      return ''
  }
}

function fill(text: string, blanks: Blanks): Line[] {
  const unknown = blanksIn(text).find(name => !Object.hasOwn(blanks, name))
  // Never read out with a hole in it.
  if (unknown !== undefined) return [{ direction: `This script can’t be used: there is no blank {${unknown}} here.` }]
  return text.split('\n').map(line => line.trim()).filter(Boolean).map((line): Line => {
    if (line === '{people}' && Array.isArray(blanks.people) && blanks.people.length > 0) return { people: blanks.people }
    const direction = /^\[(.+)\]$/.exec(line)?.[1]
    if (direction) return { direction }
    return { say: line.replace(/\{([^{}]*)\}/g, (_, name: string) => {
      const value = blanks[name]
      if (Array.isArray(value)) return value.map(person => person.name).join(', ') || NOT_ENTERED
      return value?.trim() || NOT_ENTERED
    }) }
  })
}
