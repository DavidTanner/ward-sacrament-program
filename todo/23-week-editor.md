# Try the week editor with a real ward

Needs: nothing. **Owner**
Read: [editing.md](../docs/editing.md#editing-on-the-program)

The editor at `/<ward>/edit` loads the Program file and saves with autosave. Tests use fake Google calls, so check it with a real ward:

- On a laptop, fill in a whole week: officers, hymns, prayers, speakers, and an added speaker (`speaker3`). Move and remove an item. Reload: everything is still there.
- Do the same on a phone, and once with only a keyboard.
- Chorister: the usual name, another name, "Nobody this week", "Use the usual name".
- Add, edit and remove an announcement and a section.
- Change weeks, then use Back: the week and `?date=` follow. Print a week: no "Add …" prompts.

Done when: all of these work, or new tasks exist for what doesn't.
