// The conducting page of a ward: /<ward>/bishopric. Prepare itself is in conducting-view.ts.
import { autosave } from './autosave'
import { askCleanup } from './cleanup'
import { conductingView } from './conducting-view'
import { todayIn, toSunday } from './dates'
import { keepCopy, readCopy, removeCopies, type Copy } from './device-copy'
import { config } from './draft'
import { messagePage } from './message-page'
import { button, element } from './page-elements'
import { BISHOPRIC, loadEntries, loadWeek, NewerFormatError, PROGRAM } from './sheet-store'
import { statisticsView } from './statistics'
import { wardFiles } from './ward-access'

/** Connected but not working is as common as no connection. */
const LATE = 3000

/**
 * Without a date, the page shows the coming Sunday. Blocks are saved to the Bishopric file only; the Program file is only read.
 * The copy on the device shows when Google hasn't answered within 3 seconds.
 */
export function bishopricPage(slug: string, date: string | undefined): HTMLElement {
  const page = messagePage('Conducting page', 'Loading…')
  const appKept = keepAppFiles(slug)
  const copy = readCopy(slug, new Date())
  const online = load(slug, page)
  const late = new Promise<Copy | undefined>((resolve) => {
    setTimeout(resolve, LATE, copy)
  })
  const first = copy
    ? Promise.race([online.catch((error: unknown) => {
        console.error(error)
        return copy
      }), late])
    : online
  void first.then(async (shown) => {
    if (shown) await show(slug, date, shown, page, appKept, shown === copy)
  }).catch((error: unknown) => {
    console.error(error)
    page.replaceWith(error instanceof NewerFormatError
      ? messagePage('Please reload this page', 'This ward was saved by a newer version of the app. Reload the page to get it.')
      : messagePage('Can’t load the conducting page', 'Check your internet connection, then reload this page.'))
  })
  return page
}

/** Both files from Google, or nothing if the person can't open them. Says so on the page. */
async function load(slug: string, page: HTMLElement): Promise<Copy | undefined> {
  const { program, bishopric } = await wardFiles(slug, page)
  if (program === undefined || bishopric === undefined) {
    const text = page.querySelector('p')
    // Without the Program file, wardFiles says why.
    if (program === undefined) text?.remove()
    else if (text) text.textContent = 'Only the bishopric can open this page. If you’re in the bishopric, ask to be invited again with “Program and conducting page”.'
    return undefined
  }
  const [loaded, conducting] = await Promise.all([loadEntries(program, PROGRAM), loadEntries(bishopric, BISHOPRIC)])
  // The program itself isn't shown here.
  return { savedAt: Date.now(), files: { program, bishopric }, program: { ...loaded, images: [] }, bishopric: conducting }
}

/** `isCopy` if it was kept on the device earlier. Keeps it there again after each save and each time the page is hidden. */
async function show(slug: string, date: string | undefined, { savedAt, files, program, bishopric }: Copy, page: HTMLElement, appKept: Promise<unknown>, isCopy: boolean): Promise<void> {
  const ward = config(program, 'ward')
  if (!ward) throw new Error('The file has no ward')
  const { language, timeZone } = ward
  let readAt = savedAt
  let store = undefined as ReturnType<typeof autosave<typeof BISHOPRIC>> | undefined
  let keptAt = isCopy ? savedAt : undefined
  let isAppKept = false
  let removed = false
  const today = todayIn(timeZone, new Date())
  page.replaceWith(await conductingView(program, bishopric, today, {
    date,
    readAt,
    statistics: isCopy ? undefined : statisticsView(program, files.program, today, toSunday(today), language),
    save: (title, onChange) => {
      store = autosave({ fileId: files.bishopric, tabs: BISHOPRIC, loaded: bishopric, title, onChange, onSaved: keep })
      return store
    },
    readProgram: sunday => loadWeek(files.program, PROGRAM, sunday).then((read) => {
      readAt = Date.now()
      return read
    }),
  }))
  // The copy on the device has no past weeks.
  if (!isCopy) askCleanup(program, bishopric, files, today, language)

  const status = element('output')
  const remove = button('Remove from this device', () => {
    removed = true
    remove.hidden = true
    removeCopies().catch((error: unknown) => {
      console.error(error)
    })
    showStatus()
  })
  store?.bar.parentElement?.append(status, remove)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') keep()
  })
  if (!isCopy) keep()
  showStatus()
  appKept.then(() => {
    isAppKept = true
    showStatus()
  }, (error: unknown) => {
    console.error(error)
  })

  function keep(): void {
    if (removed || !store) return
    const live = { Weeks: store.rows('Weeks'), Config: store.rows('Config'), Scripts: store.rows('Scripts') }
    keptAt = keepCopy(slug, { savedAt: readAt, files, program, bishopric: live }, new Date()) ? readAt : undefined
    showStatus()
  }

  function showStatus(): void {
    if (removed) {
      status.textContent = 'Removed from this device. Opening this page again keeps a new copy.'
      return
    }
    const time = keptAt && new Date(keptAt).toLocaleString(language, {
      ...new Date(keptAt).toDateString() !== new Date().toDateString() && { weekday: 'long' },
      hour: 'numeric',
      minute: '2-digit',
    })
    status.textContent = isAppKept && time ? `Ready without internet, saved ${time}` : 'Not ready to use without internet'
  }
}

/** Resolves once the browser keeps the app's files for this ward's page. Not in development, where files have no fixed names. */
function keepAppFiles(slug: string): Promise<unknown> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return new Promise(() => undefined)
  return navigator.serviceWorker.register('/sw.js', { scope: `/${slug}/bishopric` }).then(() => navigator.serviceWorker.ready)
}
