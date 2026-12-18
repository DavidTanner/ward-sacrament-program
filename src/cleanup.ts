// Twice a year, asks the bishopric to delete old programs and conducting pages. See "Retention" in docs/editing.md.
import type { Bishopric } from './conducting'
import './conflict-screen.css'
import { formatDates } from './dates'
import type { Program } from './draft'
import { button, element } from './page-elements'
import { deleteWeeks } from './sheet-store'

/**
 * Programs before `program` and conducting pages before `conducting` are old: five years and one year before the last
 * January 1 or July 1. Nothing on a Sunday (`today` where the ward is), when someone may be conducting from this page.
 */
export function cleanupCutoffs(today: string): { program: string, conducting: string } | undefined {
  if (new Date(today).getUTCDay() === 0) return undefined
  const year = Number(today.slice(0, 4))
  const since = today.slice(5) < '07-01' ? '01-01' : '07-01'
  return { program: `${String(year - 5)}-${since}`, conducting: `${String(year - 1)}-${since}` }
}

/** Shows the popup if there are old weeks. "Not now" asks again on the next visit. Deleted programs leave the statistics. */
export function askCleanup(program: Program, bishopric: Bishopric, files: { program: string, bishopric: string }, today: string, language: string): void {
  const cutoffs = cleanupCutoffs(today)
  if (!cutoffs) return
  const oldPrograms = [...program.Weeks.keys()].filter(date => date < cutoffs.program).sort()
  const oldPages = [...bishopric.Weeks.keys()].filter(date => date < cutoffs.conducting).sort()
  if (oldPrograms.length === 0 && oldPages.length === 0) return

  const dialog = document.createElement('dialog')
  // Looks like the conflict screen, and like it holds back refreshes while open.
  dialog.className = 'conflicts'
  const heading = element('h2', '', 'Delete old weeks?')
  heading.id = 'cleanup-heading'
  dialog.setAttribute('aria-labelledby', heading.id)
  const list = element('ul')
  if (oldPrograms.length > 0) list.append(element('li', '', `Programs more than five years old: ${weeks(oldPrograms, language)}`))
  if (oldPages.length > 0) list.append(element('li', '', `Conducting pages more than a year old: ${weeks(oldPages, language)}`))
  const status = element('output')
  const remove = button('Delete', () => {
    remove.disabled = true
    status.textContent = 'Deleting…'
    Promise.all([deleteWeeks(files.program, cutoffs.program), deleteWeeks(files.bishopric, cutoffs.conducting)]).then(() => {
      // Statistics read this map.
      for (const date of oldPrograms) program.Weeks.delete(date)
      dialog.close()
    }, (error: unknown) => {
      console.error(error)
      remove.disabled = false
      status.textContent = 'Not deleted. Check your internet connection and try again.'
    })
  })
  const later = button('Not now', () => {
    dialog.close()
  })
  later.autofocus = true
  dialog.append(
    heading,
    list,
    ...oldPrograms.length > 0 ? [element('p', '', 'Statistics will then count only the programs that are left.')] : [],
    element('p', '', 'This can’t be undone on this site. Google’s version history keeps a copy for a while.'),
    status,
    remove,
    later,
  )
  dialog.addEventListener('close', () => {
    dialog.remove()
  })
  document.body.append(dialog)
  dialog.showModal()
}

/** Such as "26 weeks, January 3 – June 27, 2021". */
function weeks(dates: string[], language: string): string {
  const count = dates.length === 1 ? '1 week' : `${String(dates.length)} weeks`
  return `${count}, ${formatDates(dates[0] ?? '', dates.at(-1) ?? '', language)}`
}
