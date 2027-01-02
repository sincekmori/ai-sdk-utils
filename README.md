# ai-sdk-utils

A monorepo of small companion libraries for the [Vercel AI SDK](https://ai-sdk.dev).

## Packages

| Package                                                | Description                                                                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [`ai-sdk-ping`](packages/ping)                         | Ping an AI SDK `LanguageModel` to verify it is reachable and configured.                             |
| [`ai-sdk-catalog`](packages/catalog)                   | Describe providers, gateway layouts, and roles in one config file, and get a standard provider back. |
| [`ai-sdk-catalog-settings`](packages/catalog-settings) | The settings screen for apps that use `ai-sdk-catalog`: a React component and a Tauri plugin.        |

The Tauri plugin is a Rust crate, [`tauri-plugin-ai-sdk-catalog`](packages/catalog-settings/plugin), published to crates.io.

The [documentation site](https://sincekmori.github.io/ai-sdk-utils/) has guides and a configuration reference for `ai-sdk-catalog`, and a guide to the settings screen of `ai-sdk-catalog-settings`, in 19 languages.
Each language has its own path (`/en/`, `/ja/`, ...), and a path without one sends the reader on to the language their browser asks for.
The languages are listed in [`docs/src/locales.ts`](docs/src/locales.ts); the words of each are in `docs/src/content/docs/<code>/` and `docs/scripts/reference/<code>.json`.
The settings screen in its pages is the package's own component, drawn to HTML when the site is built ([`docs/src/settings-screen.ts`](docs/src/settings-screen.ts)), so it changes with the package.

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
pnpm docs:dev       # serve the documentation site (docs/) locally
pnpm docs:build     # build the documentation site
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

`tauri-plugin-ai-sdk-catalog` has the version of its npm package, `ai-sdk-catalog-settings`, and the two are released together, as the two halves of each of Tauri's own plugins are.
An app then knows which crate goes with which package: the one with the same version.

Changesets decides that version.
A change to the crate is described by a changeset for `ai-sdk-catalog-settings`, like a change to the package, and the package's changelog is the changelog of both.
The "Version Packages" PR writes the package's new version to the crate too ([`scripts/sync-crate-version.ts`](scripts/sync-crate-version.ts)), and CI fails when the two differ.
While the version is 0.x, a change that breaks the crate's Rust API is a `minor` changeset, since cargo takes a new 0.y.z by itself.
In the "Version Packages" PR, [cargo-semver-checks](https://github.com/obi1kenobi/cargo-semver-checks) compares the crate's public API with the last release, and fails when the API broke and the version moved too little for it.

Merging the "Version Packages" PR publishes the crate to crates.io by trusted publishing, with no registry token, and makes its tag and GitHub release.
That step is [release-plz](https://release-plz.dev), in [`release-plz.yml`](.github/workflows/release-plz.yml): it publishes the crate's version when crates.io does not have it yet.
A release in which only the package changed publishes the crate again with the same code, so that the versions stay the same.
The crate's own checks (`cargo fmt`, `clippy`, tests and docs on Windows, macOS and Linux, and `cargo-deny`) run in [`rust.yml`](.github/workflows/rust.yml) for a change that can reach it.
Security advisories and yanked dependencies appear without a change here, so [`rust-advisories.yml`](.github/workflows/rust-advisories.yml) looks for them on a schedule.
