// /help: how to use the app. It never tells a ward what to say in the meeting.
import { messagePage } from './message-page'
import { element } from './page-elements'
import { CONTACT, STATEMENT } from './statement-to-wards'

/** A paragraph, a list, numbered steps, or an element made for each page. */
type Block = string | string[] | { steps: string[] } | (() => HTMLElement)

const SECTIONS: [id: string, heading: string, ...Block[]][] = [
  ['pages', 'Your ward’s pages', 'Each ward has its own address, the same as its page on local.churchofjesuschrist.org, such as sacrament.fyi/us/ut/maple-hollow-1st-ward. Below, your-ward stands for that whole part, such as us/ut/maple-hollow-1st-ward. Keep a bookmark to each page you use:', [
    'sacrament.fyi/your-ward is the public page, the program that members read.',
    'sacrament.fyi/your-ward/manage lists the pages you can use. Invitations link there.',
    'sacrament.fyi/your-ward/edit is the program editor.',
    'sacrament.fyi/your-ward/settings is Settings.',
    'sacrament.fyi/your-ward/bishopric is the conducting page, only for the bishopric.',
  ]],
  ['getting-started', 'Getting started, for the bishop', { steps: [
    'Google sends you an email that shares the ward’s files with you. Open the link in it.',
    'Press “Sign in with Google”. Use the account that got the email.',
    'Press “Choose the files”. Google shows the ward’s files. Choose all of them.',
    'A list of your ward’s pages opens: the program editor, the conducting page, Settings and the published program. Bookmark it. You choose the files only once. After that, the app finds them on any device.',
    'Open Settings. Under “Who can edit”, invite the people who will help you.',
    'In Settings, add your contacts and anything else that is on every program.',
    'In the program editor, fill in the coming Sunday and press “Publish”.',
    'Give members the address of the public page. In Settings, “Print the flyer” prints the address with a QR code.',
  ] }],
  ['inviting', 'Inviting people', [
    'Open Settings and find “Who can edit”.',
    'Type the person’s email address. They need a Google account with that address. It doesn’t have to be Gmail.',
    'In “Can open”, choose “Program” for people who prepare the program or announcements. Choose “Program and conducting page” for the bishopric. Only people who can open the conducting page see that choice.',
    'Press “Invite”. Google sends the person one email. They open its link, sign in and choose the files, as in “Getting started”.',
  ], 'Anyone who can edit can invite people and can publish.'],
  ['changing-access', 'Changing what someone can open', 'Remove the person in “Who can edit”, then invite them again with the other choice.'],
  ['released', 'When someone is released', 'The ward’s files don’t belong to the bishop, so there is nothing to hand over.', [
    'Invite the new people first. A new bishop or counselor needs “Program and conducting page”.',
    'In Settings, under “Who can edit”, press “Remove” beside the person who was released. This takes them off every ward file that you can open, so someone in the bishopric should remove people who can open the conducting page.',
    'Ask them to press “Remove from this device” on the conducting page, on each phone or computer they used. Otherwise a copy stays there.',
    'In the conducting page’s “Script library”, rename or remove their set.',
  ]],
  ['preparing', 'Preparing a week', 'The program editor opens on the coming Sunday. At the top, ← and → open the week before and after. To open another Sunday, type it in the box between them, such as “January 17”, and choose it from the list.', [
    'Click or tap any part of the program to change it. With a keyboard, press Tab to reach it and Enter to open it. Enter closes it again. Escape puts back what was there when you opened it.',
    'Empty parts show what to add, such as “Add Closing Prayer”. The panel beside the program, or below it on a phone, lists what is “Still missing”. You can still publish.',
    'An open item has “Move up”, “Move down” and “Remove”. To add an item, such as another speaker, open the item it should follow, choose it in “New item” and press “Add”.',
    'The chorister and accompanist show your usual names from Settings. “Nobody this week” and “Use the usual name” change only this week.',
    'The list that shows the kind of Sunday, such as “Regular Sunday”, changes it to a fast Sunday, “No meeting” and more. Names already entered stay.',
    'The list beside it changes the look of this week only.',
    '“Preview” hides the prompts. Press it again to keep editing. To print, use your browser’s Print.',
  ]],
  ['announcements', 'Announcements', 'Press “Add announcement”, or click an announcement on the program to change it.', [
    'Each one has a “Text”, a “Section”, a “First Sunday” and a “Last day”. It shows every Sunday from its first Sunday to its last day, so you enter it only once. “This week only” and “Until removed” fill in the last day.',
    'After its last day it no longer shows, but it stays in the list. Change its dates to use it again.',
    'Within a section, announcements are ordered by their last day, soonest first, then by their first Sunday. Ones with no last day come last. You can’t arrange them by hand.',
    '“Sections” adds, renames, moves and removes sections. A section with nothing to show is hidden.',
    'To make words bold, put two stars on each side, **like this**. Web addresses that start with https:// become links.',
  ]],
  ['publishing', 'Publishing', 'Changes save by themselves, but members don’t see them until you press “Publish”.', [
    'Beside “Publish”, the editor says “Not published”, “Published” or “Changed since published”. After a change, press “Publish” again.',
    'The public page shows the next Sunday that is published. From Monday to Saturday it shows “This Week”, with the announcements that haven’t ended yet.',
    'Announcements show on the public page only after you publish a Sunday they are in.',
  ]],
  ['settings', 'Settings', 'Settings are for every week. Most changes show on the public page as soon as they’re saved, without publishing. A box saves when you leave it.', [
    '“Who can edit”: invite and remove people.',
    'Contacts: each one needs the address of its page in the Church directory.',
    'Missionaries.',
    '“Usual chorister and accompanist”: used every week unless a week has its own name. Weeks already published keep the old name until they are published again.',
    '“Look and wording”: the look, accent color, pictures, what the program shows, and your own wording for any label. The preview shows a made-up week with your settings. “Add a seasonal look” uses another look on certain dates.',
    'Pictures: use only pictures you have the right to use. You can upload one, or use a picture from the Church’s Media Library with its credit.',
    '“Flyer”: “Print the flyer” prints the address of the public page with a QR code.',
  ]],
  ['saving', 'Saving, Undo and signing in', [
    'Changes save a few seconds after you stop typing. The top of the page says “Saving…”, “Saved” or “Not saved”. If it says “Not saved”, press “Retry”.',
    '“Undo” and “Redo” go back and forward through your changes since you opened the page. When you are not typing in a box, Ctrl+Z or Cmd+Z works too.',
    'Changes from others show within a minute. If you both change the same thing, the app asks which to keep.',
    'A sign-in lasts about an hour, also when you reload the page in the same tab. Then the page shows “Sign in again”. Your changes wait on your device until you do.',
    'To use another Google account, choose “Sign out” at the bottom of the page, then sign in again. Closing the tab also signs you out of the app there.',
    'If a change wasn’t saved before you closed the page, the page offers it next time, with “Use them” and “Discard them”.',
  ]],
  ['conducting', 'The conducting page', 'Only the bishopric can open it. It holds what the person conducting will say. The app gives no wording of its own: each ward and each person writes their own, or none at all. The app fills in names, hymns and callings. This page never changes the program.', [
    'Prepare: open any step to fill it in. “New block” and “Add” add a block after the open step, such as releases, sustainings, ordinations or “Anything else”. Under its boxes are “Move block up”, “Move block down” and “Remove block”.',
    'In releases and sustainings, type a name and a calling. Press Enter in the calling to add the next person.',
    '“Script library”: your wording, with blanks that the app fills in, such as a name or a hymn number. The ward has one set, and each person can add a set with their name as the program shows who is conducting. A week uses the set that matches who is conducting, and the “Scripts” list chooses another. Everyone in the bishopric can read and change every set.',
    '“Conduct”: one step at a time, in large text, to read at the pulpit. Press “Next”, or tap any step. “Back to Prepare” goes back. On Sunday the page opens in Conduct.',
    '“Statistics”: who spoke, prayed or gave a musical number, with who did it longest ago first. “Remove from statistics” leaves a name out, for example when someone moves away. Settings lists those names, with “Put back”.',
    'Twice a year, the page may offer to delete programs over five years old, conducting pages over one year old and announcements that ended over six months ago. “Not now” keeps them.',
  ]],
  ['without-internet', 'Using the conducting page without internet', 'Open the conducting page on Sunday morning before you leave home. Then it works at church without internet.', [
    'When it is ready, the page says “Ready without internet” and the time it was saved.',
    'Changes made without internet wait on the device and save when it is back online.',
    'The copy stays on the device. Anyone who can unlock the device can read it. “Remove from this device” deletes it.',
  ]],
  ['getting-help', 'Getting help', () => {
    const mail = document.createElement('a')
    mail.href = `mailto:${CONTACT}`
    mail.textContent = CONTACT
    const paragraph = element('p', '', 'If something doesn’t work, or you have a question, write to ')
    paragraph.append(mail, '.')
    return paragraph
  }],
  ['privacy', 'Your ward’s files', 'Anyone with the link can read the public page, with its contacts, missionaries and pictures. Search engines don’t list it.', STATEMENT],
]

export function helpPage(): HTMLElement {
  const page = messagePage('Help', 'How to use the app, for bishops and for the people who edit the program. Bishops can start with “Getting started”. Editors can start with “Preparing a week”.')
  const demo = document.createElement('a')
  demo.href = '/demo'
  demo.textContent = 'Try the demo'
  const intro = element('p')
  intro.append(demo, ', with made-up names, to see what a ward gets. This site isn’t an official site of The Church of Jesus Christ of Latter-day Saints.')
  const contents = element('ul')
  const nav = element('nav')
  nav.setAttribute('aria-label', 'On this page')
  nav.append(contents)
  page.append(intro, nav)
  for (const [id, heading, ...blocks] of SECTIONS) {
    const link = document.createElement('a')
    link.href = `#${id}`
    link.textContent = heading
    const item = element('li')
    item.append(link)
    contents.append(item)
    const title = element('h2', '', heading)
    title.id = id
    page.append(title, ...blocks.map(show))
  }
  return page
}

function show(block: Block): HTMLElement {
  if (typeof block === 'function') return block()
  if (typeof block === 'string') return element('p', '', block)
  const list = element(Array.isArray(block) ? 'ul' : 'ol')
  list.append(...(Array.isArray(block) ? block : block.steps).map(text => element('li', '', text)))
  return list
}
