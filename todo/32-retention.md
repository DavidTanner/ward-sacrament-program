# Clean up and delete data

Needs: 28
Read: [editing.md](../docs/editing.md#retention)

- Popup in the bishopric view, twice a year, to delete weeks more than five years old from both files. Never delete without a confirmation.
- Deleting a whole ward is done by the site owner: trash the three files and remove `wards/<slug>.json`. Write the steps in `docs/google.md`; no button.

Done when tests cover: the cutoff just before and after January 1 and July 1, no popup on a Sunday, and old rows that aren't next to each other.
