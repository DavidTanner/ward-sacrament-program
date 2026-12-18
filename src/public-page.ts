// The page ward members open: /<country>/<state>/<ward>.
import * as v from 'valibot'
import { stillToCome } from './announcements'
import { addDays, todayIn, toSunday } from './dates'
import { messagePage } from './message-page'
import { readPublicCsv } from './public-codec'
import { fetchPublicCsv, fetchWardFile } from './public-file'
import { renderProgram, renderThisWeek } from './render'
import { unitPage, UnitPageLanguage } from './routes'
import type { PublicDocument } from './schema'

/** The latest program, or else the copy from an earlier visit. It shows only once, so nothing moves while someone reads, until the day changes. */
export async function publicPage(slug: string): Promise<Node> {
  const saved = readSaved(slug)
  try {
    // Google usually answers within a few seconds. Without a copy there is nothing else to show, so a slow phone gets longer.
    return await latestPage(slug, AbortSignal.timeout(saved ? 8_000 : 30_000))
  }
  catch {
    // Show the saved copy instead.
  }
  try {
    const program = saved && await programPage(saved, savedWardPage(slug))
    if (program) {
      const page = document.createDocumentFragment()
      const note = document.createElement('p')
      note.className = 'message'
      note.textContent = 'The latest program can’t be loaded right now. This is the copy saved on this device during an earlier visit, so it may be out of date.'
      page.append(note, program)
      return page
    }
  }
  catch {
    // Part of the app itself didn't download.
  }
  return messagePage('Can’t load the program', 'Check your internet connection, then reload this page. If that doesn’t help, try again in a few minutes.')
}

async function latestPage(slug: string, signal: AbortSignal): Promise<Node> {
  const wardFile = await fetchWardFile(slug, signal)
  if (!wardFile) return messagePage('Ward not found', 'There is no ward at this address. Check it for typing mistakes.')
  const csv = await fetchPublicCsv(wardFile.publicFileId, signal)
  const data = readPublicCsv(csv)
  // Never reload automatically: if the new version isn't there yet, the page would keep reloading.
  if (data === 'newer') return messagePage('Please reload this page', 'This site was just updated, and this page is still the old version. If you still see this after reloading, try again in a few minutes.')
  const program = data !== 'empty' && await programPage(data, unitPage(slug, wardFile.unitPageLanguage))
  if (!program) return messagePage('No program yet', 'This ward hasn’t published a program yet. Please check again later.')
  save(slug, csv, wardFile.unitPageLanguage)
  return program
}

/** Without `wardPage`, the footer doesn't link to the ward's page on the Church's site. */
async function programPage(data: PublicDocument, wardPage?: string): Promise<HTMLElement | undefined> {
  const { timeZone } = data.ward
  const today = todayIn(timeZone, new Date())
  const page = choosePage(data.weeks, today)
  if (!page) return undefined
  const program = await ('thisWeek' in page ? renderThisWeek(data, page.thisWeek, today) : renderProgram(data, page.program, false, page.above))
  // Here, not in the template, so the demo and the editor's preview don't link to a real ward.
  if (wardPage) {
    const link = document.createElement('a')
    link.href = wardPage
    link.rel = 'noreferrer'
    link.target = '_blank'
    link.textContent = data.ward.name
    const paragraph = document.createElement('p')
    paragraph.className = 'ward-page'
    paragraph.append(link)
    program.querySelector('footer')?.prepend(paragraph)
  }
  document.title = `${data.ward.name} - Sacrament Meeting Program`
  shownOn = { timeZone, today }
  return program
}

type Week = PublicDocument['weeks'][number]

/**
 * A program, with what is left of the Sunday before above it, or else This Week alone. `today` is the date where the
 * ward is. The rules are in "During the week" in docs/announcements.md.
 */
export function choosePage(weeks: Week[], today: string): { program: Week, above: Week['sections'] } | { thisWeek: Week } | undefined {
  const sunday = toSunday(today)
  const next = weeks.find(({ date }) => date === sunday)
  // None on a Sunday, or after a Sunday without a program.
  const past = sunday === today ? undefined : weeks.find(({ date }) => date === addDays(sunday, -7))
  if (next) {
    const listed = new Set(next.sections.flatMap(({ announcements }) => announcements.map(({ id }) => id)))
    return { program: next, above: past ? stillToCome(past.sections, today, listed) : [] }
  }
  if (past && stillToCome(past.sections, today).length > 0) return { thisWeek: past }
  const program = chooseWeek(weeks, today)
  return program && { program, above: [] }
}

/** The soonest Sunday that is today or later, or else the latest one before. `today` is the date where the ward is. */
export function chooseWeek<Week extends { date: string }>(weeks: Week[], today: string): Week | undefined {
  const sorted = weeks.toSorted((a, b) => a.date < b.date ? -1 : 1)
  return sorted.find(({ date }) => date >= today) ?? sorted.at(-1)
}

/** The ward's time zone and the date the page shows, once it shows a program. */
let shownOn: { timeZone: string, today: string } | undefined

/** A tab left open moves on when the day changes where the ward is: as soon as it's shown again, or within a minute. */
export function refreshOnNewDay(slug: string): void {
  const check = async () => {
    if (!shownOn || todayIn(shownOn.timeZone, new Date()) === shownOn.today) return
    shownOn = undefined
    document.querySelector('#app')?.replaceChildren(await publicPage(slug))
  }
  document.addEventListener('visibilitychange', () => void check())
  setInterval(() => void check(), 60_000)
}

// The copy is the sheet's own text, so reading it checks it again and handles older and newer formats.
const savedKey = (slug: string) => `program/${slug}`
const languageKey = (slug: string) => `unitPageLanguage/${slug}`

function readSaved(slug: string): PublicDocument | undefined {
  try {
    const data = readPublicCsv(localStorage.getItem(savedKey(slug)) ?? '')
    return typeof data === 'string' ? undefined : data
  }
  catch {
    return undefined // Storage is blocked, or the copy is damaged.
  }
}

/** The link to the ward's Church page, for the saved copy, so it shows without internet too. */
function savedWardPage(slug: string): string | undefined {
  try {
    const language = localStorage.getItem(languageKey(slug))
    return v.is(UnitPageLanguage, language) ? unitPage(slug, language) : undefined
  }
  catch {
    return undefined // Storage is blocked.
  }
}

function save(slug: string, csv: string, language: string): void {
  try {
    localStorage.setItem(languageKey(slug), language)
    localStorage.setItem(savedKey(slug), csv)
  }
  catch {
    // Storage is full or blocked. The page works without a copy.
  }
}
