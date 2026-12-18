# Conducting page

`/<ward>/bishopric`, for the bishopric only. It holds what will be said while conducting and nothing else: no tracking, no history, no notes about people. The [statement to wards](google.md#statement-to-wards) shows while editing.

**The app gives no wording of its own.** Each ward, and each person in the bishopric, writes what they say, from every word to nothing at all. The app only fills in the specifics: names, hymn numbers and titles, callings.

It has three views ([mockups](mockups/README.md)): **Prepare** (fill in the week), **Scripts** (the [library](#script-library)) and **Conduct** (read). On the Sunday itself it opens in Conduct.

## Blocks

The page is one list: the program's items, with blocks added between them. Blocks are entries in the Bishopric file, so saving, undo and refresh work as in [editing.md](editing.md#saving).

| Block | Fields |
|---|---|
| Welcome | Visiting leaders, optional. Acknowledges who is presiding, from the program |
| Thank the music | None: uses that week's chorister and accompanist |
| Releases, sustainings | Name and calling, [one or more](#lists-of-names) |
| Ordinations | An office, such as deacon, teacher, priest or elder, typed freely, and [one or more names](#lists-of-names). One block per office: deacons and teachers on the same Sunday are two blocks |
| New members | Names |
| Baby blessing, confirmation | Name, who is giving it |
| Fast Sunday, holiday | Wording only |
| Anything else | Heading and text. Any number of them, anywhere, such as extra ward business |

- The week type adds the usual blocks, such as Fast Sunday. Editors add, remove and move the rest.
- In Prepare, any step opens with a click or the keyboard, and "New block" adds a block after it, or at the end when nothing is open. An open block shows its boxes, with "Move block up", "Move block down" and "Remove block" under them, and its wording as it will be read. Escape puts back what it was when opened. Program items aren't changed here.
- Prepare only reads the Program file, and saves only to the Bishopric file.
- A block's `order` uses the same numbers as the program's items, so removing a program item never loses a block.
- Names in both files always come from the **latest saved edits**, not the published copy. A last-minute substitute shows without publishing again.
- **Who is presiding, the chorister and the accompanist are always at the top of Prepare and Conduct**, each on its own line, with or without the welcome and thank-you blocks, and even if the ward hides them on the public program. Without a name, say "Nobody this week" or "Not entered".

## Script library

A script is the wording for one kind of block or program item, with blanks for the specifics: "We'll now sing hymn number {number}...". There can be several for one kind, such as a short and a long welcome. Ward business, the sacrament, testimonies and the Primary presentation are each a kind of their own. The library starts empty and has two groups:

- **Ward:** anyone in the bishopric can use and change them.
- **One set per person:** a set has a name on it, such as "Brother Owen Pruitt", so the bishop and each counselor can have their own. A set doesn't need a script for everything. Each set has a switch, "Use the ward’s scripts where mine has none", on by default. Off, a step with no script in the set shows only its heading and specifics.

**Which set a week uses:** the one whose name matches who is conducting on the program, ignoring case and extra spaces. Prepare shows "Scripts: Brother Owen Pruitt" with a list to choose another, saved for that week. With no match, use the ward's. Two sets can't have the same name.

**Which script a block uses**, first one found:

1. Wording changed for this week only. It keeps its blanks, so a name added later still appears.
2. A script chosen for this block.
3. The first one of its kind in the week's set, then in the ward's unless the set's switch is off.

A step with no script shows only its heading and specifics, such as "Opening Hymn" with "#2 The Spirit of God". Someone who wants only the specifics needs no scripts.

- An open step in Prepare has a "Script" list: the usual one, or any script of its kind from any set. Choosing a script stores its id, so later changes to the script show in that week too. If the script is gone, continue down the list.
- Choices and changed wording for a program item are stored in the Bishopric file, never in the Program file.
- "Anything else" has no automatic script: choose one or type the text.

**Blanks:** `{presiding}`, `{conducting}`, `{chorister}` and `{accompanist}` work in every script. The others come from the block or item: `{number}`, `{title}`, `{name}`, `{topic}`, `{performers}`, `{visitors}`, `{givenBy}`, `{office}` and `{people}`. One that isn't filled in yet shows "Not entered".

**Any program item, from any script:** `{speaker1}` is what the program shows for it, and `{speaker1.topic}` or `{closingHymn.number}` one part of it, so a closing script can say "We thank {speaker1} and {speaker2}…". Items are named as in the program: `openingHymn`, `speaker1`, `closingPrayer`. A script that names an item the week doesn't have, such as a speaker on fast Sunday, says so instead of being read out.

**Writing a script:** the Scripts view shows one set at a time, the ward's or a person's, with its scripts by kind. Add, copy (to any set), edit, move up or down within a kind, and remove them; add, rename and remove sets. A set's name must not be empty or another set's.

- Buttons insert the blanks that fit its kind. `{people}` is always on a line of its own and becomes the [list of names](#lists-of-names). Mark an unknown blank and hold back only that script until it's fixed; other edits still save.
- A line in square brackets, such as `[Pause]`, is a direction and not spoken.
- Scripts are plain text, never HTML.
- The editor reminds the ward not to include the sacrament prayers or the words of an ordinance.

**Sets are not private.** Google shares the whole file, so everyone in the bishopric can read and change every set. Say so in the library. When someone is released, rename the set or remove it; removing asks first and says how many scripts go with it.

### Lists of names

Nobody words the list. In a release or sustaining block, type a name and a calling; Enter in the calling adds the next row, and Enter on an empty row closes the block. Rows can be moved and removed. The script supplies the words before and after:

> We have called the following to serve. Please stand as your name is read:
> - **Sister Hannah Doyle**, Primary teacher
> - **Brother Peter Lindqvist**, Sunday School president
>
> Those in favor of sustaining them, please show it by raising your hand.

- One person per line, in the order entered, with the name bold. In Conduct, the calling goes on its own line under the name. Leave out the comma when there is no calling. Never join people into one sentence: it's hard to read aloud.
- To sustain someone separately, add another block.
- Empty rows are ignored. A calling without a name shows "Name not entered".

## Conduct mode

For someone nervous, at a pulpit, holding a phone.

- One column, large text, nothing to edit and **no popups**. The only other control is a small link at the bottom back to Prepare.
- **Words to say look different from everything else.** What to say is large and dark. What happens ("Opening prayer: Sister Evans") is a smaller heading above it. A direction in the middle, such as "Pause", gets its own small line. Never put spoken words in the small style.
- One step is current, clearly highlighted, with the next one visible below it. Earlier steps are dimmed. A large **Next** button moves on, and tapping any step jumps there.
- A long list of names scrolls, with **Next** always in view at the bottom. Never shrink the text to fit.
- Keep the place through a reload, in the page's address with the date (`#2027-01-17/speaker1`), and keep the screen on (Screen Wake Lock, where the browser has it). An address with a step opens Conduct. Prepare has a "Conduct" link back to the step it left. Switching never leaves the page, because that would need a new sign-in.
- **Moving past the first step holds the scripts** for that Sunday, through a reload too (in that browser tab). Until then, changes still arrive, because people open the page early. After that, names, program changes and wording changed for this week still update, but a change to the library, a set's switch or who conducts never rewrites what someone is reading aloud. Going back to Prepare lets the new scripts in.
- Updates from other people never move the page. Mark a changed or added step "Updated" until it has been the current step and was left. If the current step is removed, keep it on screen marked "Removed" until Next.
- Sign-in lasts about an hour, so updates can stop during a meeting. After two missed reads (two minutes), show "Not updated since 9:05" quietly, and never ask for sign-in here: the request waits, and Prepare shows "Sign in again".

## Without internet

The page must open and work with no connection and no sign-in.

- A service worker, registered only for `/<ward>/bishopric`, keeps the app's files. It is a static file, `dist/sw.js`, written after each build with that release's file names (`build-service-worker.ts`); there is no server.
  - It keeps a release's page and all of its files together, and refuses a page that names a file it doesn't have, so a kept page never asks for a file that is gone.
  - Online, pages come from the internet, so a new release shows at once. After 3 seconds without an answer, or with no connection, the kept release opens.
  - A new release is kept in the background and replaces the old one as soon as it is complete. A page of the old release that then asks for a file that is gone reloads once, as after any release, and gets the new one. Each ward's page has its own, so a new release for one never takes files from another ward's open page.
  - Only in a production build, never in development.
- Every loaded week from today onward is copied to the device: program and blocks, plus the whole library, so a last-minute change of who conducts works too. Announcements, pictures and [statistics](editing.md#statistics) aren't. Only what is in the sheet: a week nobody has saved yet starts from its usual blocks again. The copy is kept again after each save and whenever the page is hidden, so it has others' changes read since. Sign-in tokens are never kept in this copy.
- Connected but not working is as common as no connection. Use the copy after 3 seconds without an answer, then take others' changes with the usual refresh.
- Prepare shows "Ready without internet, saved 8:42" (the last read from Google, with the day if it wasn't today), or "Not ready to use without internet" while the files aren't kept yet or the browser can't keep them.
- Edits made without internet wait on the device and go through the normal version check later.
- **Delete each week's copy the first time the app opens after that Sunday**, in the ward's timezone, unless it still has unsaved edits. "Remove from this device" deletes every ward's copy and the app's files at once, until the page is opened again. Edits that aren't saved yet stay until they are saved or discarded.
- The copy can be read by anyone who can unlock the phone, and stays there after someone is removed from the ward's files. Say so on the page and in the privacy policy.
- Safari can delete a site's stored data after seven days without a visit, so the help page says: open it on Sunday morning before leaving home.
