import { userName } from './google'
import { messagePage } from './message-page'

// shortcut: a placeholder that only signs in, until todo 23.
export function editPage(slug: string): HTMLElement {
  const page = messagePage('Program editor', `The editor for ${slug} isn’t built yet.`)
  void userName().then((name) => {
    page.append(`Signed in as ${name}.`)
  })
  return page
}
