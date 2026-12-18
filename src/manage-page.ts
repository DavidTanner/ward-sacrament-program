// The ward's pages for those who prepare the program: /<ward>/manage. Invitations link here.
import { block, link } from './home-page'
import { messagePage } from './message-page'
import { element } from './page-elements'
import { wardFiles } from './ward-access'

export function managePage(slug: string): HTMLElement {
  const page = messagePage('Your ward’s pages', 'Loading…')
  void wardFiles(slug, page).then((files) => {
    const text = page.querySelector('p')
    if (files.program === undefined) text?.remove() // wardFiles says why
    else text?.replaceWith(pages(slug, files.bishopric !== undefined))
  }).catch((error: unknown) => {
    console.error(error)
    // The conducting page works without internet from its copy, so it's listed anyway.
    page.querySelector('p')?.replaceWith(element('p', '', 'Can’t reach Google to check which pages you can open.'), pages(slug, true))
  })
  return page
}

/** The conducting page only for those who can open the Bishopric file. */
function pages(slug: string, isBishopric: boolean): HTMLElement {
  const item = (name: string, view: string, note: string) => block('li', link(name, `/${slug}${view}`), element('p', '', note))
  return block('ul', ...[
    item('Program editor', '/edit', 'Fill in each Sunday’s program and announcements, then publish it.'),
    ...isBishopric ? [item('Conducting page', '/bishopric', 'Prepare and conduct sacrament meeting, with speaker statistics.')] : [],
    item('Settings', '/settings', 'The ward’s details, look and pictures, and who can help.'),
    item('Published program', '', 'What members see.'),
  ])
}
