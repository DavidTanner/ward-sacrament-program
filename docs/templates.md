# Templates

HTML and CSS in this repo, with logic-less placeholders filled by mustache.js: about 3 KB compressed, and it works without `eval` under our [CSP](architecture.md#security). A ward stores only which one it uses and its theme values, so everyone can see what will be displayed and fixes reach every ward without republishing.

Wards can't paste custom HTML or share it with each other. New looks arrive by pull request.

- **Segments** fill a slot (header, body, footer). **Presets** name a set of segments plus a theme.
- Segments use the theme's CSS variables, never their own colors or fonts, and don't depend on their neighbors.
- Each field is marked with its entry id and field name in `data-` attributes, so the [editor](editing.md#editing-on-the-program) can attach to it.
- Empty fields, and lists with nothing in them, are hidden. In the editor, an empty field of the week shows a prompt instead.
- When a name or hymn wraps, the dotted leader still reaches the start of its first line.
- A breaking change to a segment gets a new name, so existing wards keep the old one.
- Template files load only when used (`import.meta.glob` with `?raw`).

## Theme

| Setting | Choices |
|---|---|
| Font pair | Fixed list, heading plus body. Self-hosted open-license fonts, no Google Fonts. |
| Accent color | Hex color |
| Divider | None, flourish, star |
| Rows | Dot leaders, two columns |
| Cover image | Banner, arch |
| Announcements | Sections, centered, lead-in ([announcements.md](announcements.md#styles)) |

Example programs the owner collected are commercial templates. Use their general patterns, never their art or exact layouts.

## Layouts

All come from the same data. See the [mockups](mockups/README.md). Light mode only. Every page is designed for a phone first. The editor is mostly used on a laptop, where its panel sits beside the program.

- **Phone:** one column, in the order program, announcements, contacts. Built first.
- **Print, landscape letter, two half-pages per side:** cover and program on one side, announcements and contacts on the other. Built first.
  - It's the same page with print CSS. Contacts, missionaries and the "not an official publication" line share a half. Without announcements, they start on the left.
  - What doesn't fit continues in the same half of an extra side. Nothing is cut off or shrunk.
  - Links print as plain text, without their addresses.
  - Nothing may depend on a printed background.
  - Safari ignores CSS columns when printing, so the halves are floats. If it offers portrait pages, choose Landscape. Check print changes by eye in both Chrome and Safari.
- **Later, when a ward asks:** standard fold (contacts and cover outside, announcements and program inside) and a single portrait page.

## Images

At most two per ward: a cover and an optional extra page, such as a building map.

- **Built-in library:** public-domain or open-license images in this repo.
- **Uploads:** resize in the browser to about 1200 px wide and re-encode to WebP or JPEG at about 100 KB. This also strips metadata and SVG scripts.
- No links to outside images, including Drive.
- The upload screen says: you need rights to the image (most Church artwork is copyrighted), the page is public, and photos of people need their consent.

## Seasonal looks

The look for a week is the first match: that week's override, a scheduled rule, the ward's default.

- A rule is a preset, theme or slot, for a month-day range or Easter, yearly or once.
- Ranges may cross New Year. If rules overlap, the shorter range wins.
- Rebuilding the Public file works out the look for each published Sunday, so a theme change reaches weeks already published and the public page never evaluates rules.
