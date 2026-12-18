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
| Font pair | `garamond`: EB Garamond and Source Serif 4. `lora`: Lora and Source Sans 3, for plainer reading text. |
| Accent color | Any hex color |
| Divider | None, flourish, star |
| Rows | Dot leaders, two columns |
| Cover shape | Banner, arch |
| Announcements | Sections, centered, lead-in ([announcements.md](announcements.md#styles)) |

- Each choice is a class on the page, such as `rows-dots`, with its look in `src/program.css`. A test fails if a choice has no style.
- Ornaments and the arch are ours, and print without backgrounds. Ornaments are hidden from screen readers.
- The accent is used as picked for ornaments. For text it's darkened until its contrast on white is at least 4.5 to 1, so no color has to be refused.
- Fonts are self-hosted from the Fontsource packages, never from Google Fonts. Their licenses are in `public/font-licenses.txt`, which ships with the site: add each new font there.
- A phone downloads only the font files its page needs, about 100 to 150 KB. The main files cover Spanish, Portuguese and other Western European names. Other Latin letters, Cyrillic, Greek and Vietnamese load when used. Any other script uses the device's own font, and so does all text until the fonts load.

Example programs the owner collected are commercial templates. Use their general patterns, never their art or exact layouts.

## Layouts

All come from the same data. See the [mockups](mockups/README.md). Light mode only. Every page is designed for a phone first. The editor is mostly used on a laptop, where its panel sits beside the program.

- **Phone:** one column, in the order program, announcements, contacts. Built first.
- **Laptop:** from 60rem wide, the cover goes across the top, with the program on the left and announcements and contacts on the right. Without a meeting, or with nothing for the right side, it stays one column. It's the same page with other CSS.
- **Print, landscape letter, two half-pages per side:** cover and program on one side, announcements and contacts on the other. Built first.
  - It's the same page with print CSS. Contacts, missionaries and the "not an official publication" line share a half. Without announcements, they start on the left.
  - What doesn't fit continues in the same half of an extra side. Nothing is cut off or shrunk.
  - Links print as plain text, without their addresses.
  - Nothing may depend on a printed background.
  - Safari ignores CSS columns when printing, so the halves are floats. If it offers portrait pages, choose Landscape. Check print changes by eye in both Chrome and Safari.
- **Later, when a ward asks:** standard fold (contacts and cover outside, announcements and program inside) and a single portrait page.

## Images

At most two per ward: a cover and an optional extra page, such as a building map.

- **Built-in library:** public-domain or open-license images in this repo. None yet: the owner picks them.
- **Uploads:** in Settings, under Pictures. Resize in the browser to at most 1200 px wide and re-encode to WebP, or JPEG where the browser can't make WebP. If it's over about 100 KB (140,000 characters as a data address), try lower quality, then narrower, down to 600 px, then refuse. This also strips metadata and SVG scripts. `src/images.ts` does this.
- Each upload is a new image in the Images tab; choosing another one replaces the cover, it never changes the stored image. Only the images in use reach the Public file.
- The extra page shows after the contacts, as wide as the column, never cropped. Its description, from Settings, is its text for screen readers. The cover has none: it's decoration.
- **Linked from the Church's Media Library:** beside the upload, three boxes: the picture's address (Copy Image Address, which must start with `https://www.churchofjesuschrist.org/imgs/`), its Media Library page (same host), and its credit as that page shows it. The address is kept exactly as pasted, not copied or resized. The Media Library asks sites to link a picture back to its page, so when a week uses a linked picture, the bottom of its program shows the credit as a link to that page, opening in a new tab so the editor is never left (plain text in print). Uploads get no credit line.
- No other outside images, including Drive.
- The Pictures screen says: you need rights to the image (most Church artwork is copyrighted), the page is public, and photos of people need their consent. For linked pictures: the app can't tell which are free to use, so use only those the Media Library lets you download for Church use.

## Seasonal looks

The look for a week is the first match: that week's override, a scheduled rule, the ward's default.

- A rule is a whole theme (preset, choices and pictures) with a name, for a date range or Easter Sunday. A range is yearly or once; a yearly one uses only the month and day, and may cross New Year. Easter is worked out in code (Western, Gregorian) and is always yearly: for one year only, use that year's dates. If rules overlap, the shorter range wins.
- The rules are the Config `seasons` entry. Each is edited in Settings with the same controls as the usual look, starting as a copy of the look on screen. The display and labels are for every look.
- A week's override is `look` on its `week` entry: a rule's id, or empty for the ward's usual look. It's published with the week. A removed rule's id leaves the week to the rules.
- The program editor shows which rule gives the open week its look, and lets the week choose another.
- Rebuilding the Public file works out the look for each published Sunday, so a theme change reaches weeks already published and the public page never evaluates rules.
- Slots can't be set per rule yet: there is one preset and no choice of segments.
