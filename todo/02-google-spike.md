# Prove the Google flow

Needs: 01
Read: [google.md](../docs/google.md), [storage.md](../docs/storage.md)

Throwaway page on its own branch, not merged. The **owner** signs in as the app's account, a bishop and an editor. With only `drive.file`:

- The app's account creates a sheet, tags it with `appProperties` and shares it with the bishop.
- The bishop picks it in a Picker limited to that file, reads and writes a cell, **shares it with the editor, and later removes them**.
- The editor picks it, then finds it again later by searching `appProperties`.
- The app's account shares a sheet by link and a signed-out browser reads its CSV export.
- Check whether the editor's display name is available, how long a token lasts, and how soon the CSV shows an edit.
- Write one awkward Public document with `toPublicCells`, then read its CSV with `readPublicCsv`: several rows, blanked rows, an emoji, U+2028, and cells that start with `=`, `'`, a space or a quote.

Done when: the results are written into `docs/google.md` and `docs/open-questions.md`.
