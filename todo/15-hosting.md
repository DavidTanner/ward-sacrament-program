# Deploy to sacrament.fyi

Needs: 13. **Owner** for the Cloudflare account
Read: [architecture.md](../docs/architecture.md#hosting)

- Cloudflare static assets in single-page mode, built and deployed by GitHub Actions when `main` changes. The Cloudflare token is a GitHub secret.
- Pass the GitHub variables named in [`.env.example`](../.env.example) to the build, and stop if one is empty.
- `_headers` with the CSP and `noindex`. Check that both also apply to paths served by the single-page fallback.

Done when: `sacrament.fyi/anything/edit` loads the app with both headers.
