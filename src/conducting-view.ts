// What the person conducting will say, between the items of the program. See docs/conducting.md.
import { officerText, startingBlocks, toSteps, weekSet, type Bishopric, type Line, type Step } from './conducting'
import './conducting-view.css'
import { toSunday } from './dates'
import { startingWeek } from './default-week'
import { toDocument, type Program } from './draft'
import type { WeekEntry } from './entries'
import { chooseLabels, loadLanguage, type LabelKey } from './labels'
import { element, sundaySelect } from './page-elements'
import './week-editor.css'

/** `today` is the date where the ward is. */
// shortcut: read-only, until todo 28 adds editing. The demo stays read-only.
export async function conductingView(program: Program, bishopric: Bishopric, today: string): Promise<HTMLElement> {
  const first = toSunday(today)
  const { ward, labels: own } = toDocument(program, first, startingWeek(first))
  const labels = chooseLabels(own, await loadLanguage(ward.language))

  const view = element('div', 'week-editor conducting')
  view.lang = ward.language
  const bar = element('div', 'week-bar')
  const page = element('div', 'conducting-page')
  view.append(bar, page)
  const dates = sundaySelect(program.Weeks.keys(), first, ward.language)
  const sets = document.createElement('select')
  for (const { id, name } of [{ id: '', name: 'Ward' }, ...bishopric.Config.get('sets')?.[0]?.sets ?? []]) sets.add(new Option(name, id))
  const setLabel = element('label', '', 'Scripts ')
  setLabel.append(sets)
  bar.append(element('strong', '', ward.name), dates, setLabel)

  dates.addEventListener('change', () => {
    draw(true)
  })
  sets.addEventListener('change', () => {
    draw(false)
  })
  draw(true)
  return view

  function draw(isNewWeek: boolean): void {
    const entries = program.Weeks.get(dates.value) ?? startingWeek(dates.value)
    const type = entries.find(entry => entry.kind === 'week')?.type ?? 'regular'
    const conducting = bishopric.Weeks.get(dates.value) ?? startingBlocks(type)
    if (isNewWeek) sets.value = weekSet(program, entries, bishopric, conducting)
    if (type === 'noMeeting') {
      page.replaceChildren(element('p', '', labels.noMeeting))
      return
    }
    const steps = element('ol', 'conducting-steps')
    steps.setAttribute('role', 'list')
    for (const each of toSteps(program, entries, bishopric, conducting, sets.value, labels)) {
      const step = element('li')
      step.append(element('h2', '', stepTitle(each)), ...each.lines.map(line => showLine(line, ', ')))
      steps.append(step)
    }
    page.replaceChildren(officerList(program, entries, labels), steps)
  }
}

export function officerList(program: Program, entries: WeekEntry[], labels: Record<LabelKey, string>): HTMLElement {
  const list = element('dl')
  for (const role of ['presiding', 'chorister', 'accompanist'] as const) {
    list.append(element('dt', '', labels[role]), element('dd', '', officerText(program, entries, role)))
  }
  return list
}

export function stepTitle({ title, detail }: Step): string {
  return [title, detail].filter(Boolean).join(': ')
}

/** Only words to say are large, so nobody reads anything else aloud. `separator` goes between a name and a calling. */
export function showLine(line: Line, separator: string): HTMLElement {
  if ('say' in line) return element('p', 'say', line.say)
  if ('direction' in line) return element('p', 'direction', line.direction)
  const list = element('ul', 'say')
  for (const { name, calling } of line.people) {
    const item = element('li')
    item.append(element('strong', '', name), calling && separator + calling)
    list.append(item)
  }
  return list
}
