# Conduct mode

Needs: 28, 44
Read: [conducting.md](../docs/conducting.md#conduct-mode)

`src/conduct-page.ts` already shows the steps, Next, tap to jump, the screen kept on, and the place kept through a reload. `/demo/conduct` uses it. What is left:

- Open it at `/<ward>/bishopric` on the Sunday itself, and switch between it and Prepare.
- Updates from other people: "Updated", "Removed", and holding the scripts after the first step.
- "Not updated since 9:05" and "Ready without internet".

Done when: someone who hasn't seen it can conduct a sample meeting from a phone without help, and tests show that the current step stays on screen when someone else changes the page or removes that step, and when the sign-in expires.
