// Speaker statistics on the conducting page, from the programs already read. See "Statistics" in docs/editing.md.
import { autosave } from './autosave'
import { formatDate } from './dates'
import { sortItems, type Program } from './draft'
import { ConfigEntry, type ItemEntry, type WeekEntry } from './entries'
import { button, element, labelled } from './page-elements'

const ROLES = { speaker: 'Speakers', youthSpeaker: 'Youth speakers', prayer: 'Prayers', musicalNumber: 'Musical numbers' }
type Role = keyof typeof ROLES
type Hidden = Extract<ConfigEntry, { id: 'hiddenNames' }>
const CONFIG = { Config: ConfigEntry }

export interface Person {
  /** As it was last typed. */
  name: string
  /** Counted from: the first program, or the day they were removed from statistics. */
  since: string
  /** The Sundays of each role, oldest first. */
  dates: Record<Role, string[]>
}

/** Names match ignoring case and extra spaces. Titles are kept. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Everyone named on a program. A removed name counts only from the day it was removed. */
export function speakingHistory(weeks: Map<string, WeekEntry[]>, hidden: Hidden['names']): Person[] {
  const sundays = [...weeks.keys()].sort()
  const removed = new Map<string, string>()
  for (const { name, hiddenAt } of hidden) {
    const key = nameKey(name)
    if (hiddenAt > (removed.get(key) ?? '')) removed.set(key, hiddenAt)
  }
  const people = new Map<string, Person>()
  for (const date of sundays) {
    const entries = weeks.get(date) ?? []
    if (entries.some(entry => entry.kind === 'week' && entry.type === 'noMeeting')) continue
    for (const item of sortItems(entries)) {
      const [role, name = ''] = roleOf(item) ?? []
      const key = nameKey(name)
      const removedAt = removed.get(key)
      // Not on the day it was removed either, which may be a Sunday they spoke.
      if (!role || !key || (removedAt !== undefined && date <= removedAt)) continue
      const person = people.get(key) ?? { name, since: removedAt ?? sundays[0] ?? date, dates: { speaker: [], youthSpeaker: [], prayer: [], musicalNumber: [] } }
      person.name = name.trim()
      person.dates[role].push(date)
      people.set(key, person)
    }
  }
  return [...people.values()]
}

function roleOf(item: ItemEntry): [Role, string | undefined] | undefined {
  switch (item.kind) {
    case 'speaker':
      return [item.youth ? 'youthSpeaker' : 'speaker', item.name]
    case 'prayer':
      return ['prayer', item.name]
    case 'musicalNumber':
      return ['musicalNumber', item.performers]
    default:
      return undefined
  }
}

/**
 * The Statistics view. "Remove from statistics" saves to the Program file's Config, where Settings can undo it.
 * `today` is the date where the ward is, and `sunday` the coming Sunday.
 */
// shortcut: names removed or put back elsewhere show after a reload, and removing one meanwhile asks which list to keep. Refresh them if wards hit this.
export function statisticsView(program: Program, fileId: string, today: string, sunday: string, language: string) {
  const page = element('div', 'script-library statistics')
  const store = autosave({ fileId, tabs: CONFIG, loaded: { Config: program.Config }, title: () => 'Removed from statistics', onChange: draw })
  const role = document.createElement('select')
  for (const [key, name] of Object.entries(ROLES)) role.add(new Option(name, key))
  const search = document.createElement('input')
  search.type = 'search'
  const controls = element('div', 'week-fields')
  controls.append(labelled('Role', role), labelled('Name', search))
  const status = element('output')
  const list = element('ol', 'conducting-steps')
  list.setAttribute('role', 'list')
  page.append(
    store.bar,
    controls,
    element('p', 'script-note', 'Typing a name shows everyone it matches. Otherwise the list shows who has done this the longest time ago first.'),
    status,
    list,
  )
  role.addEventListener('change', draw)
  search.addEventListener('input', draw)
  return { page, draw }

  function hidden(): Hidden | undefined {
    return store.entries('Config', 'hiddenNames')[0] as Hidden | undefined
  }

  function draw(): void {
    const chosen = role.value as Role
    const query = nameKey(search.value)
    const shown = speakingHistory(program.Weeks, hidden()?.names ?? [])
      .filter(({ name, dates }) => query ? nameKey(name).includes(query) : dates[chosen].length > 0)
      .sort((a, b) => (a.dates[chosen].at(-1) ?? '').localeCompare(b.dates[chosen].at(-1) ?? '') || a.name.localeCompare(b.name))
    list.replaceChildren(...shown.map(({ name, since, dates }) => {
      const item = element('li')
      const last = dates[chosen].at(-1)
      const remove = button('Remove from statistics', () => {
        hide(name)
      })
      remove.dataset.entry = nameKey(name)
      remove.setAttribute('aria-label', `Remove ${name} from statistics`)
      item.append(
        element('strong', '', name),
        element('p', 'script-note', last ? ago(last, sunday, language) : `Not in any program since ${formatDate(since, language)}`),
        ...last ? [element('p', 'script-note', dates[chosen].map(date => formatDate(date, language)).join(', '))] : [],
        remove,
      )
      return item
    }))
    if (shown.length === 0) list.append(element('li', '', query ? 'No name matches.' : 'Nobody yet.'))
  }

  function hide(name: string): void {
    const now = hidden() ?? { id: 'hiddenNames', v: 0, names: [] }
    const names = [...now.names.filter(each => nameKey(each.name) !== nameKey(name)), { name, hiddenAt: today }]
    const next = list.querySelector<HTMLElement>(`[data-entry="${CSS.escape(nameKey(name))}"]`)?.closest('li')?.nextElementSibling?.querySelector('button')?.dataset.entry
    store.edit('Config', 'hiddenNames', 'hiddenNames', { ...now, names })
    status.textContent = `Removed ${name}. Settings can put it back.`
    draw()
    ;(next ? list.querySelector<HTMLElement>(`[data-entry="${CSS.escape(next)}"]`) : search)?.focus()
  }
}

/** Such as "14 months ago" or "in 2 weeks", from the coming Sunday. */
export function ago(date: string, sunday: string, language: string): string {
  const days = (Date.parse(date) - Date.parse(sunday)) / 86_400_000
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' })
  return Math.abs(days) < 60 ? format.format(Math.round(days / 7), 'week') : format.format(Math.round(days / 30.44), 'month')
}
