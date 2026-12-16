# Google sign-in

Needs: 02, 13
Read: [google.md](../docs/google.md#sign-in)

Sign in with `drive.file`, hold the token in memory, and show "Sign in again" when it expires.

`changedBy` is the display name from Drive's `about` request.

Done when: an expired token leads to a new sign-in and the failed request is tried again.
