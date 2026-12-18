// The page for the pulpit: one step at a time, in large text. See "Conduct mode" in docs/conducting.md.
import * as v from 'valibot'
import './conduct-page.css'
import { startingBlocks, toSteps, weekSet, type Bishopric, type Step } from './conducting'
import { officerList, showLine, stepTitle } from './conducting-view'
import { startingWeek } from './default-week'
import { toDocument, type Program } from './draft'
import { Script, ScriptSets } from './entries'
import { chooseLabels, loadLanguage } from './labels'
import { button, element } from './page-elements'

/** Both files, with the latest saved edits. */
export interface Files { program: Program, bishopric: Bishopric }

export interface Conduct {
  page: HTMLElement
  /** Shows others' changes without moving the page. `readAt` is when the files were last read. */
  update: (files: Files, readAt: number) => void
}

/** Two missed reads, as the page reads every minute. */
const STALE = 2 * 60_000

/** The scripts and set in use once the first step is passed, and the sets for whether it uses the ward's scripts. */
const Held = v.object({
  set: v.string(),
  scripts: v.array(v.tuple([v.string(), v.array(Script)])),
  config: v.optional(v.array(v.tuple([v.string(), v.array(ScriptSets)])), []), // held before sets could leave out the ward's
})

/** Without `toPrepare`, as in the demo, "Back to Prepare" is an ordinary link. */
export async function conductPage(files: Files, date: string, prepareLink: string, toPrepare?: () => void): Promise<Conduct> {
  let { program, bishopric } = files
  const { ward, labels: own, weeks: [week] } = toDocument(program, date, program.Weeks.get(date) ?? startingWeek(date))
  const labels = chooseLabels(own, await loadLanguage(ward.language))
  // Per tab, and kept through a reload. Going back to Prepare lets the new scripts in.
  const heldKey = `held ${location.pathname} ${date}`
  let held = readHeld()

  const page = element('div', 'conducting-page conduct')
  page.lang = ward.language
  const prepare = document.createElement('a')
  prepare.href = prepareLink
  prepare.textContent = 'Back to Prepare'
  prepare.addEventListener('click', (event) => {
    sessionStorage.removeItem(heldKey)
    void lock?.release() // Prepare lets the screen sleep
    if (!toPrepare) return
    event.preventDefault() // leaving the page would lose the sign-in
    toPrepare()
  })
  /** What is on screen: the steps, and the current one if someone removed it. */
  let shown = readSteps()
  const isMeeting = week?.type !== 'noMeeting'
  // shortcut: a page opened with nothing to show doesn't take updates; reload it. Change it if people open it before anything is entered.
  if (!isMeeting || shown.length === 0) {
    page.append(element('p', '', isMeeting ? 'Nothing has been entered yet.' : labels.noMeeting), prepare)
    return { page, update: () => undefined }
  }

  const place = element('p', 'conduct-place')
  place.setAttribute('role', 'status')
  const stale = element('p', 'conduct-stale')
  const top = element('div', 'conduct-top')
  top.append(place, stale)
  let officers = officerList(program, entriesNow(), labels)
  const list = element('ol', 'conducting-steps')
  list.setAttribute('role', 'list')
  const next = button('Next', () => {
    goTo(shown.findIndex(({ id }) => id === current) + 1)
  })
  const bar = element('div', 'conduct-bar')
  bar.append(next, prepare)
  page.append(top, officers, list, bar)

  // The address keeps the place through a reload. It has the date because most steps have the same id every week.
  let current = (shown.find(({ id }) => location.hash === toHash(id)) ?? shown[0])?.id
  /** The current step's id, after someone removed it. It stays until Next. */
  let gone: string | undefined
  /** Steps others changed, until they have been read. */
  const updated = new Set<string>()
  if (current !== shown[0]?.id) hold()
  draw()
  if (current !== shown[0]?.id) setTimeout(scrollToStep) // once the page has been added
  document.addEventListener('visibilitychange', keepScreenOn)
  return { page, update }

  function toHash(id: string): string {
    return `#${date}/${encodeURIComponent(id)}`
  }

  function entriesNow() {
    return program.Weeks.get(date) ?? startingWeek(date)
  }

  function conductingNow() {
    const type = entriesNow().find(entry => entry.kind === 'week')?.type ?? 'regular'
    return bishopric.Weeks.get(date) ?? startingBlocks(type)
  }

  function readSteps(): Step[] {
    const entries = entriesNow()
    const conducting = conductingNow()
    const set = held?.set ?? weekSet(program, entries, bishopric, conducting)
    return toSteps(program, entries, held ? { ...bishopric, Scripts: new Map(held.scripts), Config: new Map(held.config) } : bishopric, conducting, set, labels)
  }

  function readHeld(): v.InferOutput<typeof Held> | undefined {
    try {
      const kept = v.safeParse(Held, JSON.parse(sessionStorage.getItem(heldKey) ?? 'null'))
      return kept.success ? kept.output : undefined
    }
    catch {
      return undefined
    }
  }

  /** Once past the first step, a change to the library or to who conducts never rewrites what is read aloud. */
  function hold(): void {
    if (held) return
    held = { set: weekSet(program, entriesNow(), bishopric, conductingNow()), scripts: [...bishopric.Scripts], config: [...bishopric.Config] }
    try {
      sessionStorage.setItem(heldKey, JSON.stringify(held))
    }
    catch {
      // Storage is full or turned off. The scripts are still held until a reload.
    }
  }

  function update(files: Files, readAt: number): void {
    ;({ program, bishopric } = files)
    const time = new Date(readAt).toLocaleTimeString(ward.language, { hour: 'numeric', minute: '2-digit' })
    stale.textContent = Date.now() - readAt > STALE ? `Not updated since ${time}` : ''
    const names = officerList(program, entriesNow(), labels)
    officers.replaceWith(names)
    officers = names

    const before = JSON.stringify([shown, gone])
    const was = new Map(shown.map(step => [step.id, JSON.stringify(step)]))
    const steps = readSteps()
    for (const step of steps) {
      if (was.get(step.id) !== JSON.stringify(step)) updated.add(step.id)
    }
    gone = steps.some(({ id }) => id === current) ? undefined : current
    const kept = shown.find(({ id }) => id === gone)
    if (kept) {
      // Where it was: after the nearest earlier step that is still there.
      const earlier = shown.slice(0, shown.indexOf(kept)).map(({ id }) => id)
      const after = steps.findLastIndex(({ id }) => earlier.includes(id))
      steps.splice(after + 1, 0, kept)
    }
    shown = steps
    if (JSON.stringify([shown, gone]) === before) return

    // Drawing again takes the keyboard and may move what is above the current step.
    const focused = list.contains(document.activeElement) ? document.activeElement?.closest<HTMLElement>('[data-step]')?.dataset.step : undefined
    const from = list.querySelector('[aria-current]')?.getBoundingClientRect().top ?? 0
    draw()
    const to = list.querySelector('[aria-current]')?.getBoundingClientRect().top ?? 0
    if (to !== from) scrollBy(0, to - from)
    if (focused) list.querySelector<HTMLElement>(`[data-step="${CSS.escape(focused)}"] :is(button, h2)`)?.focus({ preventScroll: true })
  }

  function goTo(index: number): void {
    const target = shown[index]
    if (!target) return
    if (current) updated.delete(current)
    shown = shown.filter(({ id }) => id !== gone)
    gone = undefined
    current = target.id
    if (current !== shown[0]?.id) hold()
    history.replaceState(history.state, '', toHash(current))
    draw()
    scrollToStep()
    // The tapped step is gone, and the last step has no Next.
    if (document.activeElement !== next || next.hidden) list.querySelector('h2')?.focus({ preventScroll: true })
  }

  function scrollToStep(): void {
    list.querySelector('[aria-current]')?.scrollIntoView()
  }

  function draw(): void {
    keepScreenOn()
    const index = shown.findIndex(({ id }) => id === current)
    place.textContent = `Step ${String(index + 1)} of ${String(shown.length)}`
    next.hidden = index === shown.length - 1
    list.replaceChildren(...shown.map((step, at) => {
      const row = element('li')
      row.dataset.step = step.id
      let note = updated.has(step.id) ? 'Updated' : ''
      if (step.id === gone) note = 'Removed'
      if (at === index) {
        row.setAttribute('aria-current', 'step')
        const heading = element('h2', '', stepTitle(step))
        heading.tabIndex = -1
        row.append(...note ? [element('p', 'conduct-note', note)] : [], heading, ...step.lines.map(line => showLine(line, '\n')))
        return row
      }
      const jump = button(stepTitle(step), () => {
        goTo(at)
      })
      const marks = [at < index ? 'Done' : '', note].filter(Boolean).join(', ')
      if (marks) jump.append(element('span', '', marks))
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
