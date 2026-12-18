# Architecture

```
Viewer  -> static site -> wards/<slug>.json -> ward's Public file (anonymous read) -> render
Editor  -> static site -> Google sign-in -> Sheets/Drive APIs with the editor's own token
```

Programs are rendered in the browser from data plus a template. Pre-rendered HTML was rejected: there is nowhere free to write it without a token in the browser, and template fixes would need a republish.

## Hosting

- Domain: `sacrament.fyi`, registered with Cloudflare.
- Cloudflare Workers static assets in single-page mode, with no Worker code (`wrangler.jsonc`). Static requests are free and unlimited.
- Every change to `main` is tested, built and put online by `.github/workflows/deploy.yml`. It needs the Actions variables named in [`.env.example`](../.env.example) and the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- To try a build with the real headers: `npm run build`, then `npx wrangler dev`.
- `public/_headers` sets the Content Security Policy, and `X-Robots-Tag: noindex` on every page: programs list members' names. Don't also block pages in `robots.txt`, or search engines never see the header.

## Routes

| URL | Page | Access |
|---|---|---|
| `/` | What this is, how a ward starts | Anyone |
| `/privacy`, `/terms`, `/help` | Privacy policy, terms of use, instructions for bishops and editors | Anyone |
| `/new` | Create a ward's files | Site owner |
| `/demo`, `/demo/weekday`, `/demo/edit`, `/demo/bishopric`, `/demo/conduct` | [Demo ward](#demo-ward) | Anyone |
| `/<ward>` | Public program | Anyone |
| `/<ward>/manage` | Links to the pages below that the person can open; invitations link here | Program editors |
| `/<ward>/edit` | Editor with preview | Program editors |
| `/<ward>/settings` | [Settings](editing.md#settings) | Program editors |
| `/<ward>/bishopric` | [Conducting page](conducting.md) and speaker statistics | Bishopric |

- `edit` and `bishopric` accept `?date=YYYY-MM-DD` (a Sunday). Another day moves to the next Sunday. If it isn't a real date, it is ignored, and so is `?date=` on other pages.
- `/<ward>` and `/<ward>/` are the same page. Capitals count as lowercase.
- Any other address is "Page not found", including one with extra parts, double slashes or percent-encoding.
- Links are ordinary links that load a page.
- `<ward>`, the slug, follows the ward's page on the Church's site, `https://local.churchofjesuschrist.org/<language>/units/<country>/<state>/<name>`: it is `<country>/<state>/<name>`, such as `us/ut/maple-hollow-1st-ward`. The country has two letters; the state and the name have only lowercase letters and digits, with single hyphens between them. Check it with `Slug` in `src/routes.ts`. With three parts it can't be any of the site's own pages, so no words are reserved.
- The public program links to the ward's page on the Church's site, at the bottom, in the `unitPageLanguage` from the ward's file: the Church's site has each ward's page in one language only. The device keeps the language with its saved copy, so the copy shown when the program can't load has the link too: with bad internet, the page should show all it can. The demo has no link: its ward isn't real.
- The public page must stay small. Load editor, settings, bishopric and Google sign-in code only on their routes.

## Demo ward

`/demo` shows what a ward gets, with the made-up ward in `src/sample.ts`. It has no files in Google, needs no sign-in and saves nothing.

Every demo page runs the app's real code on made-up data, so it can't differ from what a ward gets. The editor and the bishopric view are read-only there, and gain each feature as it's built.

## Dates

- Every ward has a timezone. "Which Sunday" is always calculated in the ward's timezone, never the viewer's.
- Sundays are plain ISO dates (`2026-12-20`), compared as strings.
- Format plain dates with `Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' })`. Without `UTC` they can show the day before.
- Timestamps ("last changed") may show in the user's own timezone.
- Use `Intl`, not `Temporal`: stable Safari doesn't have it.

## Security

Editors sign in on the same site that shows ward data, so injected script could read private files.

- Treat everything read from Google as untrusted. Validate it before use, with Valibot and the schemas in `src/schema.ts` (what the public page reads) and `src/entries.ts` (what only editors read). Types come from the schemas.
- Ward text reaches the page only through escaped templates or `textContent`.
- Templates: only `{{name}}`, `{{#name}}`, `{{^name}}` and `{{/name}}`, so no unescaped output, partials or changed delimiters. Inside a tag, a placeholder goes only in a quoted `data-*`, `class` or `datetime` attribute. Addresses and theme values are set in code. `src/templates.test.ts` enforces this.
- No DOMPurify: templates come only from this repo.
- Theme values come from fixed lists, except the accent color, which must be a hex color.
- Ward images must be `data:image/jpeg` or `data:image/webp`, or an `https://www.churchofjesuschrist.org/imgs/` address kept exactly as pasted. Their Media Library page must be on that host too. Both are checked when read and again when the program is drawn.
- Links must be `https:`. Directory links are rebuilt in code from validated parts ([program.md](program.md#contacts)).
- Strict CSP: no inline script or style, no outside requests except the Google hosts we need.
  - `docs.google.com` and `*.googleusercontent.com` are for the Public file: Google redirects the export from one to the other.
  - `img-src` allows `www.churchofjesuschrist.org` for [linked pictures](templates.md#images), and nothing else from outside. They load with `referrerpolicy="no-referrer"`, so the Church's site isn't told which ward's page shows them.
  - Google's sign-in script tries to add an inline style for buttons we don't use. The browser blocks it and logs an error, which is harmless.
  - Google's file chooser (the Picker) loads from `apis.google.com` and shows a frame from `docs.google.com`. Its inline style is blocked too, so `src/google.css` has a copy of the few rules it needs.
  - `Cross-Origin-Opener-Policy` has to allow pop-ups, or Google's sign-in window can't answer the page.
  - `worker-src 'self'` is for the conducting page's [service worker](conducting.md#without-internet), `/sw.js`. Without it, workers would fall back to `script-src` and could load from Google's hosts.

## Tooling

Node 26, TypeScript 7.1 RC (as `@typescript/native`), Vite, ESLint with `typescript-eslint` canary and Stylistic. `typescript@6` is installed only because the lint parser needs it.

Vitest for tests, in `*.test.ts` next to the code; Playwright later for page checks. GitHub Actions runs lint, build and tests on every pull request.
