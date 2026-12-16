import { messagePage } from './message-page'

// shortcut: a placeholder, until todo 25 and 26.
export function settingsPage(slug: string): HTMLElement {
  return messagePage('Settings', `The settings for ${slug} aren’t built yet.`)
}
