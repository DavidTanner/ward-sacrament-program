# Move to stable TypeScript and lint

Needs: a stable `typescript-eslint` release that supports TypeScript 7
Read: [architecture.md](../docs/architecture.md#tooling)

Replace the release candidate and canary versions. Remove the experimental setting in `eslint.config.ts` and the extra `typescript@6` if it's no longer needed.

Done when: lint and build pass on stable versions only.
