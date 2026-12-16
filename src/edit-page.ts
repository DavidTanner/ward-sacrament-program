import { messagePage } from './message-page'

// shortcut: a placeholder, until todo 23.
export function editPage(slug: string): HTMLElement {
  return messagePage('Program editor', `The editor for ${slug} isn’t built yet.`)
}
