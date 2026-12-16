# Publish

Needs: 06, 08, 23, 25, 26
Read: [storage.md](../docs/storage.md#public-file), [editing.md](../docs/editing.md#weekly-flow-proposed)

- Wait for unsaved edits to save, and stop if that fails. Then save the week's snapshot, then rebuild the Public file.
- Saving contacts, missionaries, theme or labels also rebuilds it.
- Show "changed since published" on every published week a change affects, such as an announcement in two weeks.
- Read how many rows the Public sheet has (`gridProperties.rowCount`) right before writing, and send that many cells as one column. Blanks are `''`, never `null`.
- Each published week takes about 130 rows and a new sheet has 1,000. Add rows to the sheet first when the document needs more, and test that with a long one.
- Compare with the saved snapshot after a JSON round trip, which drops fields set to `undefined`.

Done when tests show: a draft edit made after publishing stays out of the Public file when contacts are saved, and publishing one week keeps a newer version of another week that someone else published.
