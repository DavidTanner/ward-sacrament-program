# Google

## Sign-in

- Google Identity Services token client, in the browser. No client secret is used; never commit one.
- The client IDs, Picker API keys and project number are public. Local and production each have their own client ID and key, in the **same Cloud project**, because file access belongs to the project.
- Each key is limited to the Picker API, `https://docs.google.com/*` and its own site. `localhost` is never on the production key or client. The local site is `http://localhost:15173`, set in `package.json`.
- The app reads them from `import.meta.env`, using the names in [`.env.example`](../.env.example). **Local:** copy that file to `.env`, which git ignores. **Production:** GitHub Actions variables with the same names, passed to the build.
- Vite puts every `VITE_` value into the public code. Never give a secret that prefix.
- A token lasts an hour and a new one needs a click. Keep unsaved edits in the browser and show "Sign in again".
- The token is kept in the tab's `sessionStorage` until a minute before it runs out, so a reload in the same tab needs no sign-in. Closing the tab forgets it. The owner chose this on 2026-12-18 over a click on every load; the strict CSP keeps other scripts from reading it. The email stays in `localStorage` only as Google's `login_hint`, so the next sign-in can skip the account list. Another account needs a new tab; `/help` says so.
- `src/google.ts` does all of this. Every request to Google goes through `googleRequest`, which waits for a sign-in and tries an expired request once more. After an expired sign-in, Google's window suggests the same account.

## `drive.file`

The app can open only files it created or the user picked in the Google Picker. Files carry hidden labels (`appProperties`: ward and role), so after the first time the app finds them by searching Drive. In the app's account they are in folders like the ward's address, `sacrament.fyi/<country>/<state>/<name>`; nobody else sees the folders, because only the files are shared.

[Full verification is not mandatory](https://support.google.com/cloud/answer/13463073) for this permission. Showing our name and logo at sign-in needs [brand verification](https://support.google.com/cloud/answer/13464321): a homepage that isn't just a login page, and a privacy policy, on a domain we own. While the project is in Testing, [100 listed users](https://support.google.com/cloud/answer/15549945) can sign in and approval lasts 7 days.

## Inviting an editor

1. In Settings, the bishop, or any editor, types an email and picks "Program" or "Program and conducting page". Only someone who can open the Bishopric file can share it.
2. The app shares the files and Google's email includes our edit link. Program editors need **both** Program and Public, because editors can publish. Bishopric members get all three. Each file is shared with its own request, and only the last one, Program, sends an email.
3. The invited person signs in and picks the files once, in a Picker limited to them. The link carries the file IDs after `#`; an ID alone gives no access. After that the app finds the files by their labels, on any device.
4. Settings lists everyone the files are shared with, except the app's account. **Remove** takes the person off every file the signed-in person can open. To change what someone can open, remove them and invite them again.

Tested on 2026-12-16 with three real accounts and only `drive.file`:

- The bishop can share files the app's account owns, and remove people again. Once removed, an editor couldn't open the private file or change the public one when checked a few seconds later.
- Until someone picks a file, the app gets a 404 for it, even if it is shared with them. Both files can be picked at once. The bishop and the editor could then read and write them.
- After that, the app finds the files by their labels. After a reload and a new sign-in, the bishop could read and write them without picking again.
- The signed-in person's display name and email are available, and so are the names of the people a file is shared with. That list also has an entry for "anyone with the link".

## The app's account

One Google account, belonging to the site owner, owns every ward's files and the Cloud project. Wards never own files, so nothing has to be transferred when a bishop is released: the ward adds the new people and removes the old ones.

That makes this account critical:

- **It can open every ward's files, including conducting pages.** See [the statement to wards](#statement-to-wards).
- **Losing it takes every ward offline.** Use two-step verification, saved recovery codes and a recovery contact, and keep [backups](#backups).
- **Use it only to create wards**, never for everyday editing, because its sign-in can open every ward's files.
- Only the account that owns a file can delete it, so a ward asks the site owner to delete its data.
- Its address stays out of this repo, except a public contact address if the owner chooses one.

### Statement to wards

Shown in the privacy policy, the help pages and on the conducting page. The owner approves the final wording:

> Your ward's files are stored in the Google account that runs this site. We won't open or read them unless you ask for help. Routine backups copy them without anyone reading them. Because we could technically open them, please leave out sensitive details, such as why someone was released or declined.

### Backups

- **Small mistakes:** restore an earlier version from the sheet's version history.
- **Losing the account:** a scheduled [Google Takeout](https://support.google.com/accounts/answer/3024190) export of Drive, every two months, saved outside this account, such as on the site owner's computer. The schedule lasts a year, then must be set up again.
- **To restore a ward:** create new files on `/new` (it stops while the ward is online with other files), open the exported files as Google Sheets, and use "Copy to > Existing spreadsheet" to replace each tab in Program and Bishopric. Then publish, which rebuilds Public. An uploaded file used directly won't work: the app can't see files it didn't create, and the hidden labels are missing.
- Keep the latest two exports and delete older ones, so a deleted ward's data leaves the backups within about four months.

No second account and no backup code while one person runs this. Up to two months of changes can be lost with the account.

### Emergency transfer

If the site owner can no longer run the app, each ward's files are transferred to that ward.

- Each ward's three files are in its folder, `sacrament.fyi/<slug>`. The app's account offers ownership of each file and [the new owner must accept](https://developers.google.com/workspace/drive/api/guides/transfer-file). The new owner needs a personal Google account: transfers to work or school accounts are generally not supported.
- The app's account stays an editor until the new owner removes it.
- A transfer has to start from the app's account. If that account is lost, the ward restarts from a backup or from a copy an editor made, its people are invited again, and `wards/<slug>.json` gets the new Public file ID.
- The files are no use without the site, so a trusted person also needs access to the domain, the Cloudflare account, this repo and the Cloud project.

## Adding a ward

**The site owner approves every ward.** A request only reaches the owner: it creates no files and puts nothing online. Both happen by hand, in steps 3 and 4.

1. Anyone can request a ward: ward name, unit number, the link to the ward's page on local.churchofjesuschrist.org, timezone, language.
2. The site owner finds the bishop, confirms the request, and asks which Google account the bishop will use. It can use any email address, not only Gmail. A personal account is safer than a work or school one.
3. The owner opens `/new`, signed in as the app's account, and enters those details and the bishop's account, but not the unit number: nothing stores it. The ward's address on this site, its slug, comes from the page link ([Routes](architecture.md#routes)). The app creates and tags the three files in the folder `sacrament.fyi/<slug>` in My Drive, such as `sacrament.fyi/us/ut/maple-hollow-1st-ward`, makes Public viewable by link, and shares all three with the bishop. It makes any folder that is missing, and never shares the folders.
   - The bishop gets one email, with the link `/<slug>/manage#program=<id>&bishopric=<id>&public=<id>`.
   - After a failure, enter the same details again: the app uses the files that are there and does what is missing. What is already shared isn't shared again, so the bishop still gets one email.
   - For a ward that is already online, entering its page link again only moves its three files into its folder, such as files made before there were folders, at the top of My Drive. It shares nothing and sends no email, and doesn't use the other details, though the form still checks them. It stops, changing nothing, if this account can't find all three files or the Public file isn't the one online.
   - It stops if the files are shared with anyone else or belong to a ward with another name. Otherwise a second ward with the same slug would open the first one's private files to its bishop.
4. The owner adds `public/wards/<slug>.json` by pull request. It holds only `{"publicFileId": "<id>", "unitPageLanguage": "<language>"}`, as `/new` shows it, and the site serves it as `/wards/<slug>.json`. The language is the one in the page link, such as `es`: the Church's site has each ward's page in one language only, so the program links to it in that one. Checks run; merging makes it live.
   - Every pull request, and `npm test`, checks the names and contents of all ward files without asking Google. Nothing else can be in that folder, and two wards can't have the same Public file.
   - Only the Public files of wards the pull request adds or changes are read, so another ward's broken sheet blocks nobody. An empty one passes: nothing is published yet. If Google is down, run the check again later.
5. The bishop opens the edit link, picks the files once, invites editors and adds contacts in Settings.

Bishop contact details never go in this repo.

## Deleting a ward

Only the app's account owns the files, so the site owner deletes a ward when it asks. There is no button.

1. Ask the bishopric to press **Remove from this device** on the conducting page, on each device they used. Otherwise the copy kept there still opens.
2. Remove `public/wards/<slug>.json` by pull request. Merging takes the public page offline.
3. Signed in as the app's account, open the ward's folder, `sacrament.fyi/<slug>`, and move it to the trash with its three files: `<ward> - Program`, `<ward> - Bishopric` and `<ward> - Public`. Empty it from the trash, or Drive does it after 30 days.
4. The ward's data leaves the [backups](#backups) within about four months.

## Limits

The Sheets API allows [300 reads and 300 writes a minute](https://developers.google.com/workspace/sheets/api/limits) across all wards, and 60 per person. Public page views don't use the API. Each open editor [refreshes](editing.md#refresh) once a minute, so about 300 at the same moment would reach the limit. Ignore this until the app is popular; then ask Google for more, or add a second Cloud project, mixing timezones rather than splitting by region.
