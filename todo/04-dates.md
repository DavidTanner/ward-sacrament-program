# Ward dates

Needs: 03
Read: [architecture.md](../docs/architecture.md#dates), [editing.md](../docs/editing.md#choosing-the-week)

Small pure functions: today in a timezone, the upcoming Sunday, move a date to the next Sunday, format a date in a language. These are the first tests, so remove `--passWithNoTests` from `npm test`.

Done when tests cover: Saturday night and Sunday in a ward whose date differs from UTC, a daylight-saving change, and a formatted date that doesn't shift a day.
