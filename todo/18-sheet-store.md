# Read and save entries

Needs: 05, 17
Read: [storage.md](../docs/storage.md)

- Load a file's tabs in one request. Save, add and remove several entries in one request, with the version check for each.
- First save of a week writes the default list. Merge duplicate week rows on read.
- Refuse to save data from a newer format version.

Done when tests with a fake Sheets API cover: a normal save, a changed version, a row that moved up after a cleanup, two people adding at once, and removing an entry when there are duplicate rows.
