// The conducting page of a ward: /<ward>/bishopric. Prepare itself is in conducting-view.ts.
import { autosave } from './autosave'
import { conductingView } from './conducting-view'
import { todayIn } from './dates'
import { config } from './draft'
import { messagePage } from './message-page'
import { BISHOPRIC, loadEntries, loadWeek, NewerFormatError, PROGRAM } from './sheet-store'
import { wardFiles } from './ward-access'

/** Without a date, the page shows the coming Sunday. Blocks are saved to the Bishopric file only; the Program file is only read. */
export function bishopricPage(slug: string, date: string | undefined): HTMLElement {
  const page = messagePage('Conducting page', 'Loading…')
  void wardFiles(slug, page).then(async (files) => {
    const programId = files.program
    const fileId = files.bishopric
    if (programId === undefined || fileId === undefined) {
      const text = page.querySelector('p')
      // Without the Program file, wardFiles says why.
      if (programId === undefined) text?.remove()
      else if (text) text.textContent = 'Only the bishopric can open this page. If you’re in the bishopric, ask to be invited again with “Program and conducting page”.'
      return
    }
    const [loaded, bishopric] = await Promise.all([loadEntries(programId, PROGRAM), loadEntries(fileId, BISHOPRIC)])
    const program = { ...loaded, images: [] } // the program itself isn't shown here
    const ward = config(program, 'ward')
    if (!ward) throw new Error('The file has no ward')
    page.replaceWith(await conductingView(program, bishopric, todayIn(ward.timeZone, new Date()), {
      date,
      save: (title, onChange) => autosave({ fileId, tabs: BISHOPRIC, loaded: bishopric, title, onChange }),
      readProgram: sunday => loadWeek(programId, PROGRAM, sunday),
    }))
  }).catch((error: unknown) => {
    console.error(error)
    page.replaceWith(error instanceof NewerFormatError
      ? messagePage('Please reload this page', 'This ward was saved by a newer version of the app. Reload the page to get it.')
      : messagePage('Can’t load the conducting page', 'Check your internet connection, then reload this page.'))
  })
  return page
}
