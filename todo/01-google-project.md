# Create the Google project

Needs: nothing. **Owner**
Read: [google.md](../docs/google.md)

- Secure the app's Google account: two-step verification, recovery codes, recovery contact.
- In that account, create a Cloud project. Turn on the Sheets, Drive and Picker APIs.
- Consent screen: External, Testing, three test users (the app's account, a bishop, an invited editor).
- OAuth client ID, type Web application. Origins: `http://localhost:5173`, `https://sacrament.fyi`.
- API key limited to the Picker API and to `http://localhost:5173/*`, `https://sacrament.fyi/*`, `https://docs.google.com/*`.

Done when: the client ID, API key and project number are available for task 02. Keep the client secret out of the repo.
