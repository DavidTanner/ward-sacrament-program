// The page ward members open: /<ward>.
import { todayIn } from './dates'
import { messagePage } from './message-page'
import { readPublicCsv } from './public-codec'
import { fetchPublicCsv, fetchPublicFileId } from './public-file'
import { renderProgram } from './render'
import type { PublicDocument } from './schema'

/** The latest program, or else the copy from an earlier visit. It shows only once, so nothing moves while someone reads. */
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
    const program = saved && await programPage(saved)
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
  const fileId = await fetchPublicFileId(slug, signal)
  if (!fileId) return messagePage('Ward not found', 'There is no ward at this address. Check it for typing mistakes.')
  const csv = await fetchPublicCsv(fileId, signal)
  const data = readPublicCsv(csv)
  // Never reload automatically: if the new version isn't there yet, the page would keep reloading.
  if (data === 'newer') return messagePage('Please reload this page', 'This site was just updated, and this page is still the old version. If you still see this after reloading, try again in a few minutes.')
  const program = data !== 'empty' && await programPage(data)
  if (!program) return messagePage('No program yet', 'This ward hasn’t published a program yet. Please check again later.')
  save(slug, csv)
  return program
}

async function programPage(data: PublicDocument): Promise<HTMLElement | undefined> {
  const week = chooseWeek(data.weeks, todayIn(data.ward.timeZone, new Date()))
  if (!week) return undefined
  const program = await renderProgram(data, week)
  document.title = `${data.ward.name} - Sacrament Meeting Program`
  return program
}

/** The soonest Sunday that is today or later, or else the latest one before. `today` is the date where the ward is. */
export function chooseWeek<Week extends { date: string }>(weeks: Week[], today: string): Week | undefined {
  const sorted = weeks.toSorted((a, b) => a.date < b.date ? -1 : 1)
  return sorted.find(({ date }) => date >= today) ?? sorted.at(-1)
}

// The copy is the sheet's own text, so reading it checks it again and handles older and newer formats.
const savedKey = (slug: string) => `program/${slug}`

function readSaved(slug: string): PublicDocument | undefined {
  try {
    const data = readPublicCsv(localStorage.getItem(savedKey(slug)) ?? '')
    return typeof data === 'string' ? undefined : data
  }
  catch {
    return undefined // Storage is blocked, or the copy is damaged.
  }
}

function save(slug: string, csv: string): void {
  try {
    localStorage.setItem(savedKey(slug), csv)
  }
  catch {
    // Storage is full or blocked. The page works without a copy.
  }
}
