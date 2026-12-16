# Invite and remove editors

Needs: 02, 20
Read: [google.md](../docs/google.md#inviting-an-editor)

- In Settings, invite by email and role, sharing the right files.
- List who has access, and remove someone from all of the ward's files.
- First visit by an invited person: pick the files once, then the app finds them itself.
- Add the hosts Google's file chooser needs to the CSP in `public/_headers`, and test it with `npx wrangler dev`.
- Files are shared one at a time, and each can send an email. Send only one.

Done when: a second account goes from the email to loading the ward's files, a later visit doesn't ask again, and once removed it can't open any private file.
