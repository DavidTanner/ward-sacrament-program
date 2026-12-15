# Deploy to sacrament.fyi

Needs: 13. **Owner** for the Cloudflare account
Read: [architecture.md](../docs/architecture.md#hosting)

- Cloudflare static assets in single-page mode, deployed when `main` changes.
- `_headers` with the CSP. Check that it also applies to paths served by the single-page fallback.

Done when: `sacrament.fyi/anything/edit` loads the app with the CSP header.
