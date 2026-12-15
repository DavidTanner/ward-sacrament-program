# Create the Google project

Needs: nothing. **Owner**
Read: [google.md](../docs/google.md)

- Secure the app's Google account: two-step verification, recovery codes, recovery contact.
- In that account, create a Cloud project. Turn on the Sheets, Drive and Picker APIs.
- Consent screen: External, Testing, three test users (the app's account, a bishop, an invited editor).
- Two OAuth client IDs, type Web application, in the same project. Local origin: `http://localhost:5173`. Production origin: `https://sacrament.fyi`.
- Two API keys limited to the Picker API and `https://docs.google.com/*`, plus `http://localhost:5173/*` for local or `https://sacrament.fyi/*` for production.

Done when: both client IDs, both API keys and the project number are available for task 02. Keep the client secret out of the repo.
