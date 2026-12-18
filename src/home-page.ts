// /: what the site is and how a ward starts. No sign-in: Google's brand verification needs a homepage that isn't a login page.
import './home-page.css'
import { messagePage } from './message-page'
import { element } from './page-elements'
import { CONTACT } from './statement-to-wards'

/** The "Request your ward" Google Form, made with docs/request-form.gs. */
export const REQUEST_FORM = 'https://forms.gle/12QpAo4uVx835XvB9'

/** An element holding text and other elements. */
export function block(name: string, ...children: (string | Node)[]): HTMLElement {
  const created = document.createElement(name)
  created.append(...children)
  return created
}

/** Links to other sites don't tell them which page they came from. */
export function link(text: string, href: string): HTMLAnchorElement {
  const created = document.createElement('a')
  created.href = href
  if (href.startsWith('https:')) created.rel = 'noreferrer'
  created.textContent = text
  return created
}

export function siteFooter(): HTMLElement {
  return block('footer', 'This is not an official website of The Church of Jesus Christ of Latter-day Saints. It is run by a volunteer. · ', link('Privacy policy', '/privacy'), ' · ', link('Terms of use', '/terms'), ' · ', link('Source code', 'https://github.com/DavidTanner/ward-sacrament-program'))
}

export function homePage(): HTMLElement {
  const page = messagePage('Sacrament Meeting Program', '')
  document.title = 'Sacrament Meeting Program'
  page.querySelector('p')?.append(element('strong', '', 'A free weekly program for your ward, on every phone.'))
  const request = link('Request your ward', REQUEST_FORM)
  request.className = 'request'
  page.append(
    element('p', '', 'Members open one link, such as sacrament.fyi/<countryCode>/<state>/<your-ward>, and see this Sunday’s program: hymns, prayers, speakers and announcements. There is no app to install and nothing to sign in to.'),
    block('p', request),
    block('p', link('Try the demo', '/demo'), ', with made-up names, to see what a ward gets.'),
    element('h2', '', 'For members'),
    list('ul', ['See the program and announcements on your phone.', 'Find links to ward leaders in the Church directory.']),
    element('h2', '', 'For the people who prepare it'),
    list('ul', [
      'Fill in the week on a laptop or a phone. Several people can help.',
      'Enter an announcement once. It drops off by itself when its date passes.',
      'Print the same program on one sheet of paper.',
      'Choose the fonts, colors and cover picture.',
      'The bishopric has a private page for conducting, with the words to say.',
    ]),
    element('h2', '', 'How to start'),
    block('ol', block('li', 'Someone in your ward sends the ', link('request form', REQUEST_FORM), '.'), element('li', '', 'We contact your bishop to confirm.'), element('li', '', 'Your bishop gets a link and invites the people who will help.')),
    element('h2', '', 'Why we ask for a Google account'),
    block('p', 'Only people who prepare the program sign in. We use Google Sheets to store your ward’s program, and Google to control who can change it. The app can open only the files it created or that you choose for it. It can’t see anything else in your Google Drive. Read our ', link('privacy policy', '/privacy'), '.'),
    element('h2', '', 'Help translate'),
    block('p', 'The program’s labels are in English for now. If you can help with another language, ', link('write to us', `mailto:${CONTACT}`), '.'),
    siteFooter(),
  )
  return page
}

export function list(name: 'ul' | 'ol', items: string[]): HTMLElement {
  return block(name, ...items.map(text => element('li', '', text)))
}
