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

- Quick choices in the editor: this Sunday only, through a date, until removed.
- Publishing copies only that Sunday's announcements, so scheduled and expired ones never reach the Public file.
- Expired ones stay listed in the editor and can be brought back by changing their dates.

## Sections

- The ward keeps an ordered list of sections in Settings ("Events This Week", "Save the Dates"). A section's heading is optional.
- A section with nothing to show is hidden. With no announcements at all, the whole panel is hidden.
- **Within a section, the order is `until` (soonest first, empty last), then `from`.** There is no manual ordering. The help pages must say so.
- The panel title ("Announcements") is a label, not a section.

## Text format

One announcement is one item. Its text supports:

- `**bold**`
- `[text](https://...)` and bare `https://` addresses. Any other link type stays plain text.
- line breaks and blank lines between paragraphs

Build the output with DOM methods and `textContent`, never from an HTML string.

## Styles

A theme setting that adds one CSS class. The data doesn't change, and the preview updates at once.

| Style | Look |
|---|---|
| Sections | Left-aligned, each announcement is a bullet |
| Centered | Centered paragraphs and headings, no bullets |
| Lead-in | Left-aligned blocks with space between, no bullets |
