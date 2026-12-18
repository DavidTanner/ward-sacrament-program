# Announcements

Entered once, carried forward automatically, then dropped when they expire.

```ts
type Announcement = {
  id: string
  section: string
  text: string
  from: string   // first Sunday it shows
  until?: string // last day it matters; empty means until removed
}
```

## When one shows

It shows on Sunday `S` when `from <= S` and (`until` is empty or `S <= until`). `until` can be a weekday: an activity on Wednesday shows through the Sunday before it.

- Quick choices in the editor: this week only, through a date, until removed. "This week only" sets `until` to that Saturday, not Sunday, so Friday's activity still shows [during the week](#during-the-week).
- Publishing copies only that Sunday's announcements, so scheduled and expired ones never reach the Public file.
- The editor's panel lists only the announcements running on the Sunday being edited that aren't on its program, such as one without text. The others open from the weeks they run in, where they're on the program. Expired ones are deleted by the [cleanup](editing.md#retention) six months after they end.

## During the week

Monday to Saturday after a published Sunday, the public page shows **"This week"** ([mockup](mockups/this-week.png)) instead of that past program.

- It lists the announcements published for that Sunday whose `until` hasn't passed, in the ward's timezone, then a line saying Sunday's program will be here once it's published, contacts and missionaries. So the Public file keeps each announcement's `until`.
- If next Sunday's program is already published, show that program, with what's left of "This week" between its cover and the program, leaving out announcements that program also lists. Otherwise Wednesday's activity would disappear early, because it isn't in next Sunday's announcements. That part isn't printed: the printout is next Sunday's program.
- If nothing is left to list, or a newer Sunday has passed without a program, show the latest program with its date.
- A tab left open moves on when the day changes in the ward's timezone: as soon as it's shown again, or within a minute while it's showing. It loads the Public file again, so a program published since then shows too.

## Sections

- The ward keeps an ordered list of sections ("Events This Week", "Save the Dates"), edited in the program editor's panel: click a section heading or **Sections**. A section's heading is optional.
- A section with nothing to show is hidden. With no announcements at all, the whole panel is hidden.
- **Within a section, the order is `until` (soonest first, empty last), then `from`.** There is no manual ordering. The help pages must say so.
- If a section is deleted, its announcements show first, without a heading, until they are moved or removed.
- The panel title ("Announcements") is a label, not a section.

## Text format

One announcement is one item. Its text supports:

- `**bold**`
- `[text](https://...)` and bare `https://` addresses. Any other link type stays plain text. So does an address with a username or an invisible character, and a link whose text shows an address on a different site.
- line breaks and blank lines between paragraphs

Build the output with DOM methods and `textContent`, never from an HTML string.

## Styles

A theme setting that adds one CSS class. The data doesn't change, and the preview updates at once.

| Style | Look |
|---|---|
| Sections | Left-aligned, each announcement is a bullet |
| Centered | Centered paragraphs and headings, no bullets |
| Lead-in | Left-aligned blocks with space between, no bullets |
