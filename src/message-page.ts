import './message-page.css'

/** A page with only a heading and a text. Names the tab after the heading. */
export function messagePage(heading: string, text: string): HTMLElement {
  document.title = `${heading} - Sacrament Meeting Program`
  const page = document.createElement('div')
  page.className = 'message'
  const title = document.createElement('h1')
  title.textContent = heading
  const paragraph = document.createElement('p')
  paragraph.textContent = text
  page.append(title, paragraph)
  return page
}
