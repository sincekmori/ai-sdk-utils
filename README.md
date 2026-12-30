# ai-sdk-utils

A monorepo of small companion libraries for the [Vercel AI SDK](https://ai-sdk.dev).

## Packages

| Package                                                | Description                                                                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [`ai-sdk-local-fetch`](packages/local-fetch)           | Use AI SDK `streamText` directly on the client — no server required.                                 |
| [`ai-sdk-ping`](packages/ping)                         | Ping an AI SDK `LanguageModel` to verify it is reachable and configured.                             |
| [`ai-sdk-catalog`](packages/catalog)                   | Describe providers, gateway layouts, and roles in one config file, and get a standard provider back. |
| [`ai-sdk-catalog-settings`](packages/catalog-settings) | The settings screen for apps that use `ai-sdk-catalog`: a React component and a Tauri plugin.        |

The Tauri plugin is a Rust crate, [`tauri-plugin-ai-sdk-catalog`](packages/catalog-settings/plugin), published to crates.io.

## Development

This repo uses [pnpm](https://pnpm.io) workspaces and [Turborepo](https://turborepo.com).

```bash
pnpm install        # install dependencies
pnpm build          # build every package with tsdown (incl. publint + attw)
pnpm test           # run vitest across packages
pnpm typecheck      # tsc --noEmit across packages
pnpm lint           # oxlint
pnpm format         # oxfmt --write .
pnpm format:check   # oxfmt --check .
```

### Tooling

- **[pnpm](https://pnpm.io) workspaces** — package management
- **[Turborepo](https://turborepo.com)** — task running and caching
- **[tsdown](https://tsdown.dev)** — bundling (one shared config in [`tsdown.config.ts`](tsdown.config.ts))
- **[oxlint](https://oxc.rs) + [oxfmt](https://oxc.rs)** — linting and formatting
- **[Vitest](https://vitest.dev)** — testing
- **[Changesets](https://github.com/changesets/changesets)** — versioning and publishing (independent versioning, OIDC trusted publishing)

## Releasing

Versioning and publishing are handled by Changesets with independent versioning.

```bash
pnpm changeset      # describe a change (creates a changeset file)
```

Merging the changeset to `main` opens a "Version Packages" PR; merging that PR
publishes the changed packages to npm via OIDC trusted publishing.

That PR and the weekly cost-refresh PR are opened by workflows. GitHub holds CI
on PRs opened with `GITHUB_TOKEN` until a maintainer approves the run, so both
workflows switch to a GitHub App token when one is configured: an App installed
on this repository with **Contents** and **Pull requests** read & write, its
Client ID in the Actions variable `APP_CLIENT_ID` and a private key in the
Actions secret `APP_PRIVATE_KEY`. Without them, approve the run from the PR.

With the App, a week in which only prices changed needs nobody.
The cost-refresh PR is merged by its workflow once CI passes.
A "Version Packages" PR whose only changeset is that refresh is merged the same way, which publishes the patch release.
A "Version Packages" PR with any other changeset waits for a maintainer, and without the App both PRs do.

### The crate

`tauri-plugin-ai-sdk-catalog` is released by [release-plz](https://release-plz.dev), apart from the npm packages and with a version of its own.
A change to the crate on `main` opens a "chore: release tauri-plugin-ai-sdk-catalog" PR, which moves the version by the conventional commits since the last release and writes the crate's changelog.
Merging that PR publishes the crate to crates.io by trusted publishing, with no registry token, and makes its tag and GitHub release.
The crate's own checks (`cargo fmt`, `clippy`, tests and docs on Windows, macOS and Linux, and `cargo-deny`) run in [`rust.yml`](.github/workflows/rust.yml) for a change that can reach it.
