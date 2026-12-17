# Prepare the conducting page

Needs: 40, 41
Read: [conducting.md](../docs/conducting.md#blocks)

`src/conducting-view.ts` already shows a week read-only, and `/demo/bishopric` uses it. Keep that mode for the demo. What is left:

`/<ward>/bishopric` in Prepare mode: the program with blocks to add, edit, remove and move, saved only to the Bishopric file. Releases and sustainings take a list of names and callings, and ordinations a list of names and offices (the `calling` field, labeled "Office"), quick to type with only a keyboard. "Anything else" can be added as often as needed, such as for extra ward business. Saving, undo and refresh cover the blocks too. Show the [statement to wards](../docs/google.md#statement-to-wards).

- `@page` in `src/program.css` makes every page print in landscape. Print this one in portrait.

Done when: a program editor without access gets a clear message, and tests show that blocks are never written to Program or Public, and that who is presiding and a substitute chorister appear without publishing, even when the ward hides officers.
