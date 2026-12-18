// The program editor of a ward: /<ward>/edit. The editor itself is in week-editor.ts.
import { autosave } from './autosave'
import { todayIn } from './dates'
import { config } from './draft'
import { messagePage } from './message-page'
import { publishWeek } from './publish'
import { loadEntries, NewerFormatError, PROGRAM } from './sheet-store'
import { wardFiles } from './ward-access'
import { weekEditor } from './week-editor'

/** Without a date, the editor shows the coming Sunday. */
export function editPage(slug: string, date: string | undefined): HTMLElement {
  const page = messagePage('Program editor', 'Loading…')
  void wardFiles(slug, page).then(async (files) => {
    const fileId = files.program
    if (fileId === undefined) {
      page.querySelector('p')?.remove() // wardFiles says why
      return
    }
    const loaded = await loadEntries(fileId, PROGRAM)
    // shortcut: no images until todo 30 adds them, so a cover chosen in the sheet doesn't show here yet.
    const program = { ...loaded, images: [] }
    const ward = config(program, 'ward')
    if (!ward) throw new Error('The file has no ward')
    page.replaceWith(await weekEditor(program, todayIn(ward.timeZone, new Date()), {
      date,
      save: (title, onChange) => autosave({ fileId, tabs: PROGRAM, loaded, title, onChange }),
      publish: sunday => publishWeek(fileId, files.public, sunday),
    }))
  }).catch((error: unknown) => {
    console.error(error)
    page.replaceWith(error instanceof NewerFormatError
      ? messagePage('Please reload this page', 'This ward was saved by a newer version of the app. Reload the page to get it.')
      : messagePage('Can’t load the program', 'Check your internet connection, then reload this page.'))
  })
  return page
}
