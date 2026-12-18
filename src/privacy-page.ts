// /privacy: the privacy policy. Google's brand verification needs it on our own domain.
import { block, link, list, siteFooter } from './home-page'
import { CONTACT } from './statement-to-wards'
import { messagePage } from './message-page'
import { element } from './page-elements'
import { STATEMENT } from './statement-to-wards'

const FILES = [
  ['Program drafts, past programs and settings', 'People your ward invites'],
  ['Conducting page', 'Bishopric members your ward invites'],
  ['Published program', 'Anyone with the link'],
]

export function privacyPage(): HTMLElement {
  const page = messagePage('Privacy policy', 'Last changed: December 18, 2026')
  const email = (): HTMLAnchorElement => link(CONTACT, `mailto:${CONTACT}`)
  const head = block('tr', headerCell('File'), headerCell('Who can open it'))
  const rows = FILES.map(row => block('tr', ...row.map(text => element('td', '', text))))
  const table = block('table', block('thead', head), block('tbody', ...rows))
  page.append(
    block('p', 'Sacrament Meeting Program (sacrament.fyi) is a free site run by a volunteer. It is not an official website of The Church of Jesus Christ of Latter-day Saints. Questions: ', email(), '.'),
    element('h2', '', 'In short'),
    list('ul', [
      'Anyone with the link can read a published program.',
      'There are no ads and no visitor tracking, and we never sell information.',
      'Your ward’s information is kept in Google Sheets, not in a database of ours.',
      'Your ward decides who helps prepare the program.',
    ]),
    element('h2', '', 'If you read a program'),
    element('p', '', 'You don’t need an account, and we don’t ask who you are. Your browser gets the site from Cloudflare, our web host, and the program from Google. If your ward uses a picture from the Church’s Media Library, your browser gets that picture from churchofjesuschrist.org. Like any website, they receive your internet address.'),
    element('p', '', 'Your browser keeps a copy of the last program on your device, in case Google can’t be reached next time. Clearing this site’s data in your browser removes it.'),
    element('h2', '', 'What a published program shows'),
    element('p', '', 'The names of people taking part, announcements, links to leaders in the Church directory, and missionaries. Your ward decides what to include. The names can include young people who speak or pray. We ask search engines not to list these pages, but anyone who has the link can open it or share it.'),
    element('p', '', 'If you don’t want your name or details shown, ask your bishopric. They can change the program at any time.'),
    element('h2', '', 'If you help prepare the program'),
    element('p', '', 'You sign in with Google. We never see your password. The app gets your name and email address from Google. It stays signed in while the browser tab is open, for up to an hour, and forgets the sign-in when you close the tab.'),
    block('p', element('strong', '', 'What the app can open:'), ' only Google Drive files it created, or that you choose for it. It can’t see your other files.'),
    block('p', element('strong', '', 'What it uses them for:'), ' showing, saving and publishing your ward’s program, sharing its files with people you invite, and the bishopric’s conducting page. Nothing else. We don’t use this information for advertising or to train AI. Apart from what your ward publishes or shares, we don’t give it to anyone.'),
    block('p', element('strong', '', 'What is saved:'), ' what you type, when you changed it, and your name, so others in your ward can see who made a change. These details about changes aren’t in the published program. The app doesn’t save your email address in your ward’s files. Your browser keeps it only to suggest the same account when you sign in again. If you invite someone, Google uses their email address to share the files. People who can open the files can see who else can.'),
    block('p', element('strong', '', 'On your device:'), ' changes that aren’t saved yet stay in your browser until they are.'),
    element('p', '', 'You can stop the app’s access at any time in your Google Account, under third-party connections. To be removed from the ward’s files, ask your bishopric.'),
    block('p', 'Our use of information received from Google APIs follows the ', link('Google API Services User Data Policy', 'https://developers.google.com/terms/api-services-user-data-policy'), ', including its Limited Use requirements.'),
    element('h2', '', 'Where your ward’s files are kept'),
    element('p', '', 'Each ward has three files:'),
    table,
    element('p', '', STATEMENT),
    element('p', '', 'Information travels over encrypted connections, and Google checks who may open each file.'),
    element('h2', '', 'The conducting page on a phone'),
    element('p', '', 'So it works without internet, the conducting page keeps a copy on the device of the coming weeks’ program, the bishopric’s notes for them, and the script library. Anyone who can unlock that device can read it, even after its owner is removed from the ward’s files. The app deletes each week’s copy the first time it’s opened after that Sunday, unless it has changes that aren’t saved yet. “Remove from this device” deletes everything at once.'),
    element('h2', '', 'How long things are kept'),
    element('p', '', 'Programs are kept for at least five years and conducting pages for one year, unless your ward deletes them sooner. After that, the app asks the bishopric whether to delete them. Nothing is deleted automatically.'),
    block('p', 'To delete everything for your ward, a member of the bishopric can write to ', email(), '. We remove the ward’s page and delete its files. Google may keep deleted information for a while, and our backups are replaced within about four months.'),
    element('p', '', 'If this site ever closes, we’ll offer each ward its own files.'),
    element('h2', '', 'If you request a ward'),
    element('p', '', 'The form asks for the ward’s name, its page on the Church’s site, its unit number if you know it, time zone and language, the bishop’s name and Google account email, and your name, email and calling. We use this only to confirm the request with the bishop and set up the ward. Answers are kept in Google Forms and deleted within 90 days.'),
    element('h2', '', 'Changes'),
    element('p', '', 'We’ll update this page when something changes. If we ever want to use information from your Google account in a new way, we’ll ask you first.'),
    siteFooter(),
  )
  return page
}

function headerCell(text: string): HTMLElement {
  const cell = element('th', '', text)
  cell.setAttribute('scope', 'col')
  return cell
}
