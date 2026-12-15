# Editing

Usually one person per area (speakers, prayers, announcements), each on their own device.

## Weekly flow (proposed)

1. Upcoming Sundays are already listed, filled in from the week type. Nobody "creates" a week.
2. Entries save as they're edited, as a draft the public can't see.
3. The week lists what's missing ("no closing prayer"). Reminders only; nothing is blocked.
4. The preview uses the same renderer as the public page. Print uses it too.
5. **Anyone who can edit can publish.** Later edits show "changed since published".

## Choosing the week

- Default: the upcoming Sunday in the ward's timezone. On a Sunday, today. Skip `noMeeting` weeks.
- A date that isn't a Sunday moves to the next Sunday.
- Changing weeks updates `?date=` so links and Back work.
- The public page shows the soonest published Sunday that is today or later, or else the latest past one **(proposed)**.

## Bishopric view

The published or draft program plus private notes from the Bishopric file: business (sustainings, releases), confirmations, baby blessings, visiting leaders, and short speaker notes such as "ask again in spring". The [statement to wards](google.md#statement-to-wards) shows beside the notes, asking people to leave out sensitive details.

## Statistics

Calculated in the browser from the Weeks tab; nothing extra is stored.

- For each typed name: last date and all dates, by role (speaker, youth speaker, prayer, musical number).
- Names match ignoring case and extra spaces. Titles are kept, so "Bishop Jones" and "Brother Jones" count as two names. Removing titles would merge Brother Smith and Sister Smith.
- Suggestions show a hint such as "last spoke 14 months ago".
- Say "not in the last 5 years", never "never spoken".
- **Remove from statistics** when someone moves away or dies: add `{ name, hiddenAt }` to the Config `hiddenNames` entry. Statistics and suggestions ignore that name before that date. It can be undone in Settings. Past programs keep the name **(proposed)**.

## Retention

Keep at least five years. Nothing is deleted automatically.

- Twice a year, after January 1 and July 1, the bishopric view shows a popup if either file has weeks from more than five years before that date. Never on a Sunday (ward's timezone), when someone may be conducting from this page. The oldest data is therefore about five and a half years old, or older if nobody confirms.
- The popup says how many weeks and which dates, with **Delete** and **Not now**. "Not now" asks again on the next visit.
- Delete removes those weeks from both the Program and Bishopric files. Read the dates again right before deleting, then delete from the bottom row up in one request per file.
- Google's version history keeps old data for a while, so never call this permanent erasure.
