// Twice a year, asks the bishopric to delete old programs, conducting pages and announcements. See "Retention" in docs/editing.md.
import type { Bishopric } from './conducting'
import './conflict-screen.css'
import { formatDates } from './dates'
import type { Program } from './draft'
import { Announcement, readEntry } from './entries'
import { button, element } from './page-elements'
import { deleteRows } from './sheet-store'

/**
 * Programs before `program`, conducting pages before `conducting` and announcements that ended before `announcement` are
 * old: five years, one year and six months before the last January 1 or July 1. Nothing on a Sunday (`today` where the
 * ward is), when someone may be conducting from this page.
 */
export function cleanupCutoffs(today: string): { program: string, conducting: string, announcement: string } | undefined {
  if (new Date(today).getUTCDay() === 0) return undefined
  const year = Number(today.slice(0, 4))
  const since = today.slice(5) < '07-01' ? '01-01' : '07-01'
  const halfYearAgo = since === '07-01' ? `${String(year)}-01-01` : `${String(year - 1)}-07-01`
  return { program: `${String(year - 5)}-${since}`, conducting: `${String(year - 1)}-${since}`, announcement: halfYearAgo }
}

/** Announcements "until removed" are never old. */
const hasEnded = ({ until }: Announcement, cutoff: string) => until !== undefined && until < cutoff

/** Shows the popup if there are old weeks or announcements. "Not now" asks again on the next visit. Deleted programs leave the statistics. */
export function askCleanup(program: Program, bishopric: Bishopric, files: { program: string, bishopric: string }, today: string, language: string): void {
  const cutoffs = cleanupCutoffs(today)
  if (!cutoffs) return
  const oldPrograms = [...program.Weeks.keys()].filter(date => date < cutoffs.program).sort()
  const oldPages = [...bishopric.Weeks.keys()].filter(date => date < cutoffs.conducting).sort()
  const oldAnnouncements = [...program.Announcements.values()].flat().filter(entry => hasEnded(entry, cutoffs.announcement))
  if (oldPrograms.length === 0 && oldPages.length === 0 && oldAnnouncements.length === 0) return

  const dialog = document.createElement('dialog')
  // Looks like the conflict screen, and like it holds back refreshes while open.
  dialog.className = 'conflicts'
  const heading = element('h2', '', 'Delete old weeks?')
  heading.id = 'cleanup-heading'
  dialog.setAttribute('aria-labelledby', heading.id)
  const list = element('ul')
  if (oldPrograms.length > 0) list.append(element('li', '', `Programs more than five years old: ${weeks(oldPrograms, language)}`))
  if (oldPages.length > 0) list.append(element('li', '', `Conducting pages more than a year old: ${weeks(oldPages, language)}`))
  if (oldAnnouncements.length > 0) list.append(element('li', '', `Announcements that ended more than six months ago: ${announcements(oldAnnouncements)}`))
  const status = element('output')
  const remove = button('Delete', () => {
    remove.disabled = true
    status.textContent = 'Deleting…'
    Promise.all([
      deleteRows(files.program, 'Weeks!A:A', ([date = '']) => date < cutoffs.program),
      deleteRows(files.bishopric, 'Weeks!A:A', ([date = '']) => date < cutoffs.conducting),
      // Checked again as it is now: someone may have extended one since the page loaded.
      deleteRows(files.program, 'Announcements', ([, ...entries]) => entries.some(text => text && hasEnded(readEntry(Announcement, text), cutoffs.announcement))),
    ]).then(([, , deletedAnnouncements]) => {
      // Statistics read this map.
      for (const date of oldPrograms) program.Weeks.delete(date)
      for (const id of deletedAnnouncements) program.Announcements.delete(id)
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

/** Such as "2 announcements, Ward picnic; Food drive", or only the count if their first lines are long. */
function announcements(entries: Announcement[]): string {
  const count = entries.length === 1 ? '1 announcement' : `${String(entries.length)} announcements`
  const names = entries.map(({ text }) => text.split('\n')[0]?.trim()).join('; ')
  return names.length <= 80 ? `${count}, ${names}` : count
}

/** Such as "26 weeks, January 3 – June 27, 2021". */
function weeks(dates: string[], language: string): string {
  const count = dates.length === 1 ? '1 week' : `${String(dates.length)} weeks`
  return `${count}, ${formatDates(dates[0] ?? '', dates.at(-1) ?? '', language)}`
}
