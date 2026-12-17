# Week editor

Needs: 10, 20, 39
Read: [editing.md](../docs/editing.md#editing-on-the-program), [program.md](../docs/program.md)

`src/week-editor.ts` already shows a week read-only, and `/demo/edit` uses it: the next 12 Sundays, opening an item, prompts, Preview and what's missing. Keep that mode for the demo. What is left:

- Load the ward's file, and save edits with `src/autosave.ts`.
- Sundays up to a year ahead. Changing weeks updates `?date=`.
- Edit the opened item.
- Panel to add, remove, move up and move down. An added item gets the next readable id, such as `speaker3`, because scripts name items by id.
- Chorister and accompanist: the ward's usual name, a different one for this week, nobody, or back to the usual.
- Hide the prompts in print. Show a message if the editor's code doesn't download.

Done when: a whole week can be filled in on a laptop and on a phone, and also with only a keyboard. A test covers the four chorister cases.
