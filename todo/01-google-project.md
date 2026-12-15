# Create the Google project

Needs: nothing. **Owner**
Read: [google.md](../docs/google.md)

- Secure the app's Google account: two-step verification, recovery codes, recovery contact.
- In that account, create a Cloud project. Turn on the Sheets, Drive and Picker APIs.
- Consent screen: External, Testing, three test users (the app's account, a bishop, an invited editor).
- Two OAuth client IDs, type Web application, in the same project. Local origin: `http://localhost:5173`. Production origin: `https://sacrament.fyi`.
- Two API keys limited to the Picker API and `https://docs.google.com/*`, plus `http://localhost:5173/*` for local or `https://sacrament.fyi/*` for production.
- Put the local values in `.env` and the production values in GitHub as Actions variables, using the names in [`.env.example`](../.env.example).

Done when: both sets of values are in place. The client secret isn't used anywhere.
