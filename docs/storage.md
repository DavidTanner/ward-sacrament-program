# Storage

Each ward has three Google Sheets files, because Google shares per file. The app's own Google account owns them all; each ward's people are added as editors. Only the app edits them; nobody edits the sheets by hand.

| File | Who | Contents |
|---|---|---|
| **Program** | Editors | Tabs: Config, Weeks, Announcements, Images |
| **Bishopric** | Bishopric only | Tabs: Weeks ([conducting blocks](conducting.md#blocks), the script choices for that week), Scripts, Config |
| **Public** | Anyone with the link can view | The published data only |

Private notes never go in Program or Public, not even hidden.

## Rows and cells

Column A is the row's key. Every other cell holds **one entry** as small JSON with its own version:

```json
{"id":"k3f","v":4,"kind":"speaker","order":3,"name":"Sister Mary Evans","changedAt":"2026-12-15T17:00:00Z","changedBy":"..."}
```

| Tab | Key | Cells |
|---|---|---|
| Weeks | Sunday, `2026-12-20` | Week info, each officer, each program item, the published snapshot |
| Config | `ward`, `theme`, `labels`, `display`, `sections`, `contacts`, `missionaries`, `officers`, `seasons`, `hiddenNames` | One |
| Announcements | id | One |
| Scripts (Bishopric file) | id | One: kind, title, text, order, and the set it belongs to (empty for the ward's) |
| Config (Bishopric file) | `sets` | One: each [set](conducting.md#script-library)'s id, name and whether it uses the ward's scripts (`useWard`, true when missing) |
| Images | id | An upload, split across cells, or a [linked picture](templates.md#images): its address, its Media Library page and its credit, one cell each. Never edited: a new image gets a new id. |

- **Find the row by its key on every save.** Never reuse a row number from an earlier read: cleanup deletes old rows, which moves the rest up.
- **No cell holds more than 30,000 characters.** Google allows 50,000, but Excel files stop at 32,767 and [backups](google.md#backups) are Excel files. Refuse to save anything longer; only images and the Public document are split.
- **Cells in a row never shift (proposed).** Removing an entry blanks its cell. Adding one uses the next empty cell. Undoing a removal continues from the old `v`, so an old copy elsewhere can't pass the version check.
- **Order is a field.** Moving an entry sets its `order` between its neighbors (2.5 between 2 and 3), so only that cell changes.
- **First save of a week (proposed)** writes the whole default list, using fixed ids such as `openingHymn`, but not the chorister or accompanist, which [come from Settings](program.md#week). If two people do this at once there can be two rows for one Sunday: merge them on read, and the higher `v` wins for each id. Removing an entry blanks it in every row for that Sunday, or it would come back.

## Saving

When the page saves and refreshes is in [editing.md](editing.md#saving). Each save:

1. Read the tab again. For each changed entry, find the row by its key, then the entry by `id`.
2. If its `v` is what the editor loaded (an empty cell is 0), write that cell with `v + 1`. Write all such cells in one request.
3. If not, compare the versions as below. One conflict doesn't hold up the other entries.

`src/sheet-store.ts` does this with one `spreadsheets.get`, which also gives the tabs' IDs and widths, and one `spreadsheets.batchUpdate`. Google adds new rows below whatever is there by then, so two people starting the same week get two rows instead of overwriting each other. It widens a tab when a row needs more than its columns.

**Conflict screen:** compare what was loaded, what is saved now, and the editor's version.
- A field only one person changed is kept automatically.
- A field that now has the same value in both is not a conflict. Nor is an entry that matches a save from this page that got no reply: that save did arrive.
- A field both changed to different values shows both with readable labels, who and when. The editor picks one. Then save again from step 1.
- An entry's position (`order`) and a published snapshot are never asked about: the later save wins.

There are no locks and no "someone is editing" indicator until we see how wards use it. Known limit: two saves within about a second can both pass the check. If they changed the same entry, or each added one to the same week, the later one wins. A [cleanup](editing.md#retention) confirmed in that same second could also make a save hit the wrong row, and two cleanups confirmed in the same second would delete by the same row numbers. An announcement extended in that second can still be deleted. Two rebuilds of the Public file at once can leave out the newer publish until the next rebuild, or, if one of them added rows, break the file until then. Mark each with a `shortcut:` comment.

## Public file

One JSON document down column A, with each element on its own row: `JSON.stringify(document, null, 1)`, one line per cell. A line over 30,000 characters, such as an image, is split across rows. The page joins all the rows and parses them as one object.

It contains the ward settings the page needs, the images in use, and the published snapshots: the latest past Sunday plus every published future Sunday. Snapshots are ready to display, with announcements already chosen.

- **Publish rebuilds the whole document.** So does saving anything in Settings. It uses saved snapshots, so an unfinished draft is never published. Publish waits for the edits to save, then makes the week's snapshot from the sheet, not from the page. **Read the snapshots from the sheet right before rebuilding**, never from the page's memory: it may hold an old version of another week.
- **Write all rows in one request, and blank every row below them** to the bottom of the sheet, not just the rows in use: someone else may have just published a longer version. A leftover tail breaks the JSON for every viewer. Read the sheet's row count right before writing, and add rows in the same request when the document needs more: a new sheet has 1,000, and a week takes about 130.
- **Never split an emoji between rows.** Half of a surrogate pair can turn into `�`.
- **Read it** from `https://docs.google.com/spreadsheets/d/<id>/export?format=csv`. This works from a browser without an API key or sign-in, showed an edit in under a second, and returned awkward characters at the edges of cells unchanged (tested). Don't use the `gviz` endpoint: it guesses column types and can drop values.
- Line breaks inside text are written as `\n` escapes, so no cell holds a real one and each row is one CSV line. It can leave other separators, such as U+2028, inside a cell. Split only on `\r?\n`, strip the outer quotes and turn `""` into `"`. No CSV library needed.

**When Google fails:** the public page waits for the latest document, so nothing moves while someone reads. It keeps the last good one in the browser, one per ward, and shows it with a note if the latest can't be reached or is broken, or takes longer than 8 seconds. Without a copy it waits 30 seconds, then asks to try again. This doesn't make the site itself open without internet.

## Format version

The Config `ward` entry and the Public document carry a format version. Upgrade older data when reading. If the data is newer than the app, refuse to save and ask the editor to reload. Check the version before validating, since newer data may not fit the older schemas.

Adding an optional field needs no new version: an older app keeps fields it doesn't know when it saves an entry. Anything else does, including a new `kind` or a new choice in a list. The Public document is the opposite: fields the app doesn't list are dropped, so nothing private gets in. A new field can go missing there after an older app publishes, until a current one publishes again.
