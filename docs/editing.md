# Editing

Usually one person per area (speakers, prayers, announcements), each on their own device.

## Weekly flow (proposed)

1. The Sundays of the coming year are already listed, filled in from the [week type](program.md#week). Nobody "creates" a week.
2. Program entries and announcements [save as they're edited](#saving), as a draft the public can't see.
3. The week lists what's missing ("no closing prayer"). Reminders only; nothing is blocked.
4. Editors work [directly on the program](#editing-on-the-program), drawn by the same renderer as the public page and print.
5. **Anyone who can edit can publish.** Later edits show "changed since published", on every published week they affect.

## Editing on the program

The editor shows the program itself. Clicking an entry turns it into its text boxes; Enter, Escape or opening another entry shows the program again.

- **Edit the stored value, not the displayed text.** A hymn has separate number and title boxes. Use real inputs, not `contenteditable`.
- Empty fields show a prompt such as "Add closing prayer". **Preview** hides the prompts and edit marks.
- Fields work from the keyboard: Tab reaches them, Enter opens and closes, Escape puts back the values from when the entry was opened.
- The opened entry has "Move up", "Move down" and "Remove" under its boxes. Removing doesn't ask first, because [Undo](#undo) covers it. A panel beside the program, or below it on a phone, adds any kind of item after the opened one. An added item gets the next free id, such as `speaker3` or `musicalNumber2`, because [scripts](conducting.md) name items by id.
- Chorister and accompanist show the [ward's usual names](program.md#week). Changing one on the program changes only that week. "Nobody this week" and "Use the usual name" are beside the name.
- Printing from the editor leaves out the prompts and the rows that have only a prompt.
- Always visible: the week, save status, Undo, what's missing, and Publish.

Some things on the page aren't part of one week:

| Clicked | What happens | Goes live |
|---|---|---|
| Program entry | Edit in place | On publish |
| Announcement | Edit in a panel with its dates ("Shows Dec 20 to Jan 3"), since it changes every week it appears in. The panel also adds one, lists those not on this Sunday, and edits the sections. | On publish |
| Contact, missionary | Opens Settings at that list (`#contacts`, `#missionaries`), with a note that it applies to every week | When saved |

**Changing the week type**, beside the week, removes only entries nobody filled in, adds the missing ones, and keeps the rest for the editor to remove. If someone else filled in an entry before the removal saved, keep it without asking; Undo and Redo of the change do the same. It never changes officers, since an empty name there can mean "nobody this week". A planned Sunday can become a fast Sunday without losing the plan. Choosing "No meeting" opens its reason: General Conference, Stake Conference, or the ward's own words.

## Saving

The page keeps each entry as one object, so a speaker's name and topic are always saved together.

1. An edit changes the entry in memory, marks it changed, and restarts a timer of about 2 seconds.
2. When the timer ends, one request saves every changed entry, with the [version check](storage.md#saving).
3. **Only one save or refresh runs at a time on a page.** Edits made meanwhile wait for the next save. Otherwise two new entries could pick the same empty cell.
4. After a save, update each entry's version but not its text: the editor may have typed more.
5. If it fails, the entries stay marked changed and the page shows "Not saved, retry".

- Save without waiting when the editor changes weeks, publishes or leaves the tab. Publishing waits for the save to succeed.
- Keep unsaved program and announcement edits on the device, with the version they started from, and offer them on the next visit. Conducting blocks and scripts work the same way.
- Settings entries save when the editor leaves a box they changed, not on a typing pause, because they go live. A list with a row that isn't right, such as a contact without a directory link, isn't saved until it is fixed; the row says why.

## Undo

Undo and Redo cover program entries, announcements, [conducting blocks](conducting.md#blocks) and scripts since the page was opened. Older mistakes: the sheet's version history.

- While typing, Ctrl/Cmd+Z is the browser's own. Outside a field it is ours, with Ctrl/Cmd+Shift+Z or Ctrl+Y to redo. Phones use the button.
- One step is one field edit, add, remove, move, week type change or set removal (the set and its scripts), however the saves were grouped. Typing in one box is one step. A step lists each entry and field with its old and new value.
- Undo changes the entries in memory, then saves as usual. It doesn't touch what is published. A step in another week shows that week.
- If a field no longer holds the value from that step, someone else changed it: ask before replacing it, with the same question as a [conflict](storage.md#saving). Their changes to other fields stay.

## Refresh

Other people's changes appear within a minute.

- Refresh every 60 seconds while the tab is visible, and when the editor returns to the tab.
- One request reads the Weeks key column, the open week's rows, Announcements and Config. The bishopric view also reads that week, Scripts and Config from the Bishopric file. If a row moved, read again; so does the first refresh of a week, to find its rows. Don't re-read Images or other weeks. An open editor makes about 60 reads an hour, and none while hidden.
- When the sign-in has expired, stop refreshing and show "Sign in again".
- **Leave an entry alone, version included, if it has unsaved changes or is open for editing.** Taking the new version would pass the version check and overwrite the other person's change.
- While the keyboard is in the open entry's boxes or the panel, the changes show with the editor's next step, so nothing moves under their hands.

## Choosing the week

- Default: the upcoming Sunday in the ward's timezone. On a Sunday, today. Include weeks without a meeting, because their message has to be published too.
- A date that isn't a Sunday moves to the next Sunday.
- Changing weeks updates `?date=` so links and Back work.
- The public page shows the soonest published Sunday that is today or later, or else [this week's activities](announcements.md#during-the-week), or else the latest past program. Members can't switch weeks.

## Settings

`/<ward>/settings` ([mockup](mockups/settings.png)), for program editors: contacts, missionaries, usual chorister and accompanist, look and labels, who can edit, and the flyer.

The look, display options and labels show a live preview: the demo's made-up week with the ward's settings. An empty label box means the standard wording.

**Flyer** ([mockup](mockups/flyer.png)): a part of Settings to print with only the ward's name, the address of its program and a QR code; the mockup's other wording is not added. Printing Settings prints only the flyer. Search engines don't list the site, so members find it through this or a link from the bishopric. The QR code always holds `https://sacrament.fyi/<ward>`, also from a test copy, and is made in the browser (`uqr`), never with an outside service.

## Statistics

Shown only on the bishopric page, as its **Statistics** view. Calculated in the browser from the Weeks tab the page already reads when it opens, so it adds no reads; nothing extra is stored. This keeps them out of the way, not secret: program editors can open the same past programs.

- For each typed name: last date and all dates, by role (speaker, youth speaker, prayer, musical number). Weeks without a meeting don't count.
- Names match ignoring case and extra spaces. Titles are kept, so "Bishop Jones" and "Brother Jones" count as two names. Removing titles would merge Brother Smith and Sister Smith.
- The list shows the chosen role, longest ago first, with a hint such as "14 months ago". Typing in the name box shows every name it matches instead, also those without that role.
- A name without that role says "Not in any program since" the ward's first program, never "never spoken", because older programs may not be in the file.
- Not in the copy on the device: it keeps only the coming weeks.
- **Remove from statistics** when someone moves away or dies: add `{ name, hiddenAt }` to the Config `hiddenNames` entry of the Program file. Statistics ignore that name up to and including that date. Settings lists these names, only for someone who can open the conducting page, with **Put back**. Past programs keep the name **(proposed)**.

## Retention

Keep programs at least five years, conducting pages one year **(proposed)**, since they only hold what was said that day, and announcements six months after they end. Nothing is deleted automatically.

- Twice a year, after January 1 and July 1, the bishopric view shows a popup if there are programs from more than five years before that date, conducting pages from more than one, or announcements whose `until` is more than six months before it. Announcements without an `until` ("until removed") are never deleted this way. Never on a Sunday (ward's timezone), when someone may be conducting from this page. The oldest program is therefore about five and a half years old, or older if nobody confirms.
- The popup says how many weeks and which dates, and how many announcements with the first line of each if they fit, with **Delete** and **Not now**. "Not now" asks again on the next visit. Deleting programs shortens the history that [statistics](#statistics) count, and the popup says so. It doesn't show from the copy on the device, which has no past weeks.
- Delete removes each file's own list of weeks, and the Program file's old announcements (`src/cleanup.ts`, and `deleteRows` in `src/sheet-store.ts`). Read the rows again right before deleting, then delete from the bottom row up in one request per tab. An announcement is checked again as it is then, so one extended since the page loaded stays.
- Deleting a whole ward is done by the site owner, with no button: see [google.md](google.md#deleting-a-ward).
- Google's version history keeps old data for a while, so never call this permanent erasure.
