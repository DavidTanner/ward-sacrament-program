# Deploy to sacrament.fyi

Needs: 13. **Owner** for the Cloudflare account
Read: [architecture.md](../docs/architecture.md#hosting)

- Cloudflare static assets in single-page mode, built and deployed by GitHub Actions when `main` changes. The Cloudflare token is a GitHub secret.
- Pass the GitHub variables named in [`.env.example`](../.env.example) to the build, and stop if one is empty.
- For the Public file, `connect-src` needs `'self'`, `https://docs.google.com` and `https://*.googleusercontent.com`, where Google redirects the export (seen in a test, but not yet tried with our CSP).
- The editor pages need Google's sign-in script and window: see [Google's CSP list](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid#content_security_policy). They also need `https://www.googleapis.com` and `https://sheets.googleapis.com` in `connect-src`. Test signing in with the CSP on.
- `_headers` with the CSP and `noindex`. Check that both also apply to paths served by the single-page fallback.
- The CSP also needs `img-src 'self' data:`, because ward images are data URLs.
- Check that `/wards/<unknown>.json` still leads to "Ward not found".

Done when: `sacrament.fyi/anything/edit` loads the app with both headers.
