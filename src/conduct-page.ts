// The page for the pulpit: one step at a time, in large text. See "Conduct mode" in docs/conducting.md.
import './conduct-page.css'
import { startingBlocks, toSteps, weekSet, type Bishopric } from './conducting'
import { officerList, showLine, stepTitle } from './conducting-view'
import { startingWeek } from './default-week'
import { toDocument, type Program } from './draft'
import { chooseLabels, loadLanguage } from './labels'
import { button, element } from './page-elements'

// shortcut: shows the program as it was when the page opened, until todo 43 adds updates from other people.
export async function conductPage(program: Program, bishopric: Bishopric, date: string, prepareLink: string): Promise<HTMLElement> {
  const entries = program.Weeks.get(date) ?? startingWeek(date)
  const { ward, labels: own, weeks: [week] } = toDocument(program, date, entries)
  const labels = chooseLabels(own, await loadLanguage(ward.language))
  const conducting = bishopric.Weeks.get(date) ?? startingBlocks(week?.type ?? 'regular')
  const steps = toSteps(program, entries, bishopric, conducting, weekSet(program, entries, bishopric, conducting), labels)

  const page = element('div', 'conducting-page conduct')
  page.lang = ward.language
  const prepare = document.createElement('a')
  prepare.href = prepareLink
  prepare.textContent = 'Back to Prepare'
  const isMeeting = week?.type !== 'noMeeting'
  if (!isMeeting || steps.length === 0) {
    page.append(element('p', '', isMeeting ? 'Nothing has been entered yet.' : labels.noMeeting), prepare)
    return page
  }

  const place = element('p', 'conduct-place')
  place.setAttribute('role', 'status')
  const list = element('ol', 'conducting-steps')
  list.setAttribute('role', 'list')
  const next = button('Next', () => {
    goTo(current + 1)
  })
  const bar = element('div', 'conduct-bar')
  bar.append(next, prepare)
  page.append(place, officerList(program, entries, labels), list, bar)

  // The address keeps the place through a reload. It has the date because most steps have the same id every week.
  let current = Math.max(0, steps.findIndex(({ id }) => location.hash === toHash(id)))
  draw()
  if (current > 0) setTimeout(scrollToStep) // once the page has been added
  document.addEventListener('visibilitychange', keepScreenOn)
  return page

  function toHash(id: string): string {
    return `#${date}/${encodeURIComponent(id)}`
  }

  function goTo(index: number): void {
    current = index
    history.replaceState(history.state, '', toHash(steps[index]?.id ?? ''))
    draw()
    scrollToStep()
    // The tapped step is gone, and the last step has no Next.
    if (document.activeElement !== next || index === steps.length - 1) list.querySelector('h2')?.focus({ preventScroll: true })
  }

  function scrollToStep(): void {
    list.querySelector('[aria-current]')?.scrollIntoView()
  }

  function draw(): void {
    keepScreenOn()
    place.textContent = `Step ${String(current + 1)} of ${String(steps.length)}`
    next.hidden = current === steps.length - 1
    list.replaceChildren(...steps.map((step, index) => {
      const row = element('li')
      if (index === current) {
        row.setAttribute('aria-current', 'step')
        const heading = element('h2', '', stepTitle(step))
        heading.tabIndex = -1
        row.append(heading, ...step.lines.map(line => showLine(line, '\n')))
        return row
      }
      const jump = button(stepTitle(step), () => {
        goTo(index)
      })
      if (index < current) jump.append(element('span', '', 'Done'))
      row.append(jump)
      return row
    }))
  }
}

let lock: WakeLockSentinel | undefined

/** The browser lets go each time the page is hidden, so this runs again when it shows, and on every step. */
function keepScreenOn(): void {
  if (document.hidden || lock?.released === false || !('wakeLock' in navigator)) return
  navigator.wakeLock.request('screen').then((held) => {
    lock = held
  }, () => undefined) // such as a phone saving its battery
}
