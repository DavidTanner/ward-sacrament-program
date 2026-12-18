import { userName } from './google'
import { messagePage } from './message-page'
import { element } from './page-elements'
import { wardFiles } from './ward-access'

// shortcut: a placeholder that only finds the ward's files, until todo 23.
export function editPage(slug: string): HTMLElement {
  const page = messagePage('Program editor', `The editor for ${slug} isn’t built yet.`)
  void wardFiles(slug, page).then(async (files) => {
    if (files.program !== undefined) page.append(element('p', '', `Signed in as ${await userName()}. You can open the ward’s files.`))
  })
  return page
}
