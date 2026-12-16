# Finish the Google setup

Needs: nothing. **Owner**
Read: [google.md](../docs/google.md)

The Cloud project, both clients, both keys and the local `.env` are done.

- Put the **production** client ID, API key and project number in GitHub as Actions variables, using the names in [`.env.example`](../.env.example).
- Check that the production client and key allow only `https://sacrament.fyi`, plus `https://docs.google.com/*` on the key.

Done when: the variables are in place. The client secret isn't used anywhere.
