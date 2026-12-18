# Program

## Week

Types: `regular`, `fast`, `wardConference`, `primary`, `noMeeting`. The type fills in the usual list of entries; editors can then move, add or remove any of them. A fast Sunday has testimonies instead of speakers and musical numbers.

- **Starting type (proposed):** General Conference on the first Sunday of April and October, fast on the first Sunday of other months, otherwise regular. Anyone can change it, such as when conference moves fast Sunday.
- **`noMeeting` has a reason:** General Conference, Stake Conference (twice a year, chosen on those weeks), or typed, such as for snow. The page shows "No sacrament meeting: General Conference" in place of the program, with announcements and contacts as usual. It has to be published like any week.

Officers are optional and hidden when empty: presiding, conducting, chorister, accompanist.

**Chorister and accompanist come from Settings**, where the ward enters the usual names. A week stores its own name only when it differs.

- No entry in the week: show the usual name. An entry with an empty name: nobody that week, so hide it and don't list it as missing.
- "Use the usual name" removes the week's entry.
- Changing the setting changes every week without its own name. Published weeks keep the old name until published again, because publishing copies the name into the snapshot. For a past week, show the published name.

The program is **one ordered list**, because wards differ in order:

```ts
type Item =
  | { kind: 'hymn', role: 'opening' | 'sacrament' | 'intermediate' | 'closing', number?: number, title: string }
  | { kind: 'prayer', role: 'opening' | 'closing', name?: string }
  | { kind: 'speaker', youth?: boolean, name: string, topic?: string }
  | { kind: 'musicalNumber', performers: string, title?: string }
  | { kind: 'section', name: 'business' | 'sacrament' | 'testimonies' | 'primaryPresentation' } // a heading row
  | { kind: 'custom', label: string, text: string } // Narrator, Song, ...
```

Every entry also has the common fields in [storage.md](storage.md#rows-and-cells).

## Names

Names are typed by hand, including any title ("Sister Mary Evans"), with suggestions from past weeks. There is no people list and no directory import.

## Labels and languages

- A ward has a language. Labels ("Opening Hymn") come from one file per language in `src/languages/`, never from template text. Each file loads only when used, except English, which is always there.
- `pt-BR` uses its own file, or else `pt`. A label missing from the file shows in English.
- English first. The homepage says translations are welcome and that we're looking for volunteers to make them.
- A ward can override any label (Invocation, Benediction, Pianist, Closing Song) except the "Not an official publication" notice, which is this site's own. A blank override means the standard wording, not a hidden label.

## Display options

- Which officers the public program shows. The [bishopric view](conducting.md#blocks) ignores this for presiding, chorister and accompanist.
- Hymns as number and title ("#2 The Spirit of God"), number only, or title only. A hymn without the chosen part shows the other one.
- What an empty prayer shows, such as "By Invitation".
- Cover subtitle and caption. The caption shows only with a cover image.
- A description of the [extra page](templates.md#images), which screen readers read in place of the picture.

## Hymns

Editors type titles, with suggestions from the ward's past weeks. Titles are stored with the week, so the page never contacts the Church site.

Do not scrape titles from churchofjesuschrist.org: its terms forbid automated copying without written permission.

## Contacts

Leader contacts are links to the Church directory, with no phone numbers. The Church keeps the details current. Each is `{ label, unit, orgId, note? }`; the note is for text like "Contact the executive secretary for appointments".

- Editors paste a link. Accept only `https://directory.churchofjesuschrist.org` with a path matching `^/organizations/(\d+)/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/?$`.
- Store the two parts and rebuild the URL in code.
- Keep the unit per contact: stake organizations use the stake's number.
- Edited any time in Settings, not part of ward setup. Each needs a name; the note is optional.

## Missionaries

`{ name, mission, details? }`. Whether to include an address or phone in `details` is each ward's choice. The editor says beside the field that anyone with the page's link can read it.
