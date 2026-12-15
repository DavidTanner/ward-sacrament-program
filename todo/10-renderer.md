# Render a program on a phone

Needs: 04, 05, 07, 09
Read: [templates.md](../docs/templates.md), [program.md](../docs/program.md), [architecture.md](../docs/architecture.md#security)

- Render the sample document in one column with one preset: program, announcements, contacts, missionaries.
- Apply the display options. Hide empty parts, unless the editor asks for prompts in their place.
- Mark each field with its entry id and field name.
- Template check from the Security section, run by `npm test`.

Done when: the sample looks right at phone width, and a test shows ward text containing HTML is displayed as text.
