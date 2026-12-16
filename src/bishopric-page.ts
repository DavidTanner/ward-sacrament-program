import { messagePage } from './message-page'

// shortcut: a placeholder, until todo 28.
export function bishopricPage(slug: string): HTMLElement {
  return messagePage('Conducting page', `The conducting page for ${slug} isn’t built yet.`)
}
