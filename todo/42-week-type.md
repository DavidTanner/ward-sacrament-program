# Week types

Needs: 23, 40
Read: [program.md](../docs/program.md#week), [editing.md](../docs/editing.md#editing-on-the-program)

Choose or change a week's type. Remove only entries nobody filled in, add the missing ones, and keep the rest.

The starting type by date is done, in `startingWeek`. An Undo step in `undo.ts` holds one entry so far; a type change needs one step for all the entries it changes. `noMeeting` asks for a reason, and its message replaces the program.

Done when a test covers: regular to fast Sunday keeps a speaker already entered and a chorister set to nobody, one Undo restores the old type and entries, and the first Sundays of March, April and October get the right type.
