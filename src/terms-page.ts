// /terms: the terms of use, in the owner's approved wording.
import { block, link, list, siteFooter } from './home-page'
import { messagePage } from './message-page'
import { element } from './page-elements'
import { CONTACT } from './statement-to-wards'

export function termsPage(): HTMLElement {
  const page = messagePage('Terms of use', 'Last changed: December 18, 2026')
  page.append(
    block('p', 'Sacrament Meeting Program (sacrament.fyi) is a free site run by a volunteer. It is not an official website of The Church of Jesus Christ of Latter-day Saints. By using it, you agree to these terms. Questions: ', link(CONTACT, `mailto:${CONTACT}`), '.'),
    element('h2', '', 'Free, and as it is'),
    list('ul', [
      'The site is free. There is no contract, and no promise that it will always be online or work without mistakes.',
      'Please keep your own copy of anything you need, such as the printed program. Your ward’s files are in Google Sheets, and Google’s version history keeps older copies for a while.',
      'To the extent the law allows, the volunteer who runs the site isn’t responsible for any loss that comes from using it or from it being unavailable.',
    ]),
    element('h2', '', 'What your ward publishes'),
    list('ul', [
      'Your ward decides what goes in its program, its announcements and its conducting page, and is responsible for it.',
      'Use only pictures you have the right to use. Pictures from the Church’s Media Library must show the credit the library gives.',
      'Leave out sensitive details, such as why someone was released or declined, and anything you wouldn’t want read aloud or shared.',
      'Anyone with the link can read a published program. Publish only what your ward is comfortable sharing that way.',
    ]),
    element('h2', '', 'Signing in and inviting people'),
    list('ul', [
      'You sign in with your own Google account. Use the site only for your ward, and invite only people who help prepare the program or serve in the bishopric.',
      'When someone is released, remove them in Settings.',
      'Google’s own terms apply to your Google account and the files kept in Google Sheets.',
    ]),
    element('h2', '', 'Ward pages'),
    list('ul', [
      'A ward page is set up after we confirm the request with the bishop.',
      'We may take a ward’s page down if it is used for something other than its sacrament meeting program, if it breaks these terms, or if the bishop asks. When we can, we’ll tell the bishop first.',
      'We may stop the site. If we do, we’ll give wards notice when we can, so they can keep their files.',
    ]),
    element('h2', '', 'Changes'),
    element('p', '', 'We’ll update this page when something changes, and change the date above.'),
    siteFooter(),
  )
  return page
}
