# ai-sdk-catalog

## 0.15.1

### Patch Changes

- c815c35: The README points to the type `ModelInfo` for all that `describe` returns, and to `ai-sdk-catalog-settings` for a ready-made settings screen.

## 0.15.0

### Minor Changes

- cad6c3c: Rewrite `ai-sdk-catalog` around one idea: the app says which vendors it can speak to, and everything else is config.

  **Breaking:** the config format, the options of `createCatalog`, and what it returns all change, and a config of 0.14 is not read anymore.

  - `createCatalog(config, { vendors })` returns a standard AI SDK provider. `ai("chat")` takes a role, `ai("openai:gpt-6-astra")` an address, and `ai.describe(...)` tells what the config says about a model. `ai.providers()`, `ai.roles()`, and `ai.configuredModels(provider?)` list what the config names. The old members `modelForRole`, `model`, `metaForRole`, `meta`, `provider`, and the `roles` record are gone.
  - The app passes the vendor factories it has (`vendors: { openai: createOpenAI, ... }`). The ten `@ai-sdk/*` packages are no longer dependencies, and any factory fits, so the `resolve` override for Amazon Bedrock and the like is gone too.
  - `providers` and `models` are tables by name instead of lists. A provider's fields are the options of the new `route()` (`baseURL`, `path`, `methods`, `query`, `api`), the one function that now does the gateway URL work and is exported for apps that set their providers up in code; `gateway.backends` becomes `routes`, `{slug}` and `{action}` become `{model}` and `{method}`, and a model's `backend` becomes `route`.
  - A model needs listing only to say something about it. `as` is new: the id the vendor's SDK is given when the model goes by another name in the config.
  - `{env:NAME}` in `baseURL`, `apiKey`, `headers`, `query`, and `options` replaces `{ "envVarName": ... }` and the `{apiKey}` placeholder, and the lookup is an option (`env`), so an app without environment variables can use the same config.
  - A provider with a `baseURL` and no `apiKey` is handed an empty key: neither the vendor SDK's own environment variable nor `AI_GATEWAY_API_KEY` is read for it.
  - Every provider and route is validated when the catalog is created, whether or not a role points there, including the gateway layout.
  - Default call settings merge by the same rule as everything else (tables key by key), so nested `providerOptions` objects merge too.
  - `mergeConfigs` puts configs on top of each other, and the new `ai-sdk-catalog/node` entry has `loadConfig`, which reads the project's config file (the nearest `ai-sdk-catalog.json` at or above the current directory) and then any files it is given, all of them JSON.
  - A model without a `cost` still gets its price from the embedded models.dev snapshot, now by the name of its vendor and the id the vendor's SDK is given.
  - `api` is the name of a method on the vendor's provider, and no longer falls back to a vendor's only API.
  - A role is an address, or a table with `model` and default call settings of its own (`settings`), which go on top of the provider's and the model's.
  - `envNames(config)` lists the names a config asks for as `{env:NAME}`, for an app whose keys come from somewhere that cannot answer at once (a keychain), and `modelCosts` exports the price snapshot.
  - The price snapshot holds language models only, each vendor's newest first.
  - `parseConfig`, `placesOf`, `splitAddress`, `envRef`, `envNameOf`, and `fillEnv` read a config by the catalog's own rules, for a program that edits one.

## 0.14.8

### Patch Changes

- cb7545c: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.7

### Patch Changes

- 3de0c2a: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.6

### Patch Changes

- 86fc650: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.5

### Patch Changes

- 1fbc914: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.4

### Patch Changes

- e455abe: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.3

### Patch Changes

- 3ecf609: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.2

### Patch Changes

- 66c0a94: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.1

### Patch Changes

- 6d49ed1: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.14.0

### Minor Changes

- 5b91867: feat(catalog)!: bundle `@ai-sdk/perplexity` 5, which replaces the Sonar Chat Completions API with Perplexity's Agent API and maps no Sonar model id

  **Breaking** (0.x minor): a `perplexity` vendor or gateway backend now speaks the Agent API.
  The SDK does not translate Sonar model ids, so a model such as `sonar-pro` fails at request time; rename it to an Agent API preset (`fast`, `low`, `medium`, `high`, `xhigh` — Perplexity suggests `sonar` → `fast`, `sonar-pro` → `low`, `sonar-reasoning` / `sonar-reasoning-pro` → `medium`, `sonar-deep-research` → `high`) or to a direct model id such as `perplexity/sonar`.
  The embedded models.dev price sheets still carry the Sonar ids, so a renamed model no longer gets an auto-filled `cost`; set `cost` explicitly until models.dev lists the Agent API models.
  A `baseURL` override or a gateway `pathTemplate` for this vendor must route the Agent API path (`/v1/agent`) rather than `/chat/completions`.
  Staying on the 4.x SDK is no alternative: Perplexity shut Sonar Chat Completions down on 2026-09-27.
  Every other bundled `@ai-sdk/*` package moves to its current patch release.

### Patch Changes

- c68a4ba: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.13.2

### Patch Changes

- f8c6b5f: Move every example, doc and comment to the current model generation (`gpt-6-astra`, `gpt-6-luna`, `claude-sonnet-5-5`, `claude-opus-5-5`, `gemini-3.8-flash`, `qwen3.8:27b`) and refresh the embedded models.dev cost snapshot so those ids carry price sheets.

## 0.13.1

### Patch Changes

- 9bae386: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.13.0

### Minor Changes

- 877bbf2: feat(catalog)!: bundle `@ai-sdk/xai` 5, which drops the Chat Completions API, and reject `api: "chat"` on an xAI model instead of silently sending it to the Responses API

  **Breaking** (0.x minor): an `xai` vendor or gateway backend now speaks the Responses API only.
  Models that omit `api` are unaffected — Responses was already xAI's default surface.
  A model that sets `api: "chat"` now throws when its handle is resolved; drop the field to use the Responses API, or declare a Chat Completions-only endpoint as an `openai-compatible` vendor or backend.
  Moving a model to `openai-compatible` drops its auto-filled `cost` and changes the `providerOptions` namespace to the block's `name`, so set `cost` and `name: "xai"` explicitly.
  The chat-only provider options `searchParameters` and `parallel_function_calling` are not part of the Responses API and are ignored.
  `catalog.provider<XaiProvider>(key)` returns the v5 provider, which has no `chat()`; `@ai-sdk/xai` 5 also removes the `XaiProviderOptions` and `XaiLanguageModelChatOptions` types.

### Patch Changes

- a93dca3: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.12.3

### Patch Changes

- 7edae13: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.12.2

### Patch Changes

- f8c9629: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.12.1

### Patch Changes

- 3b3eebd: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.12.0

### Minor Changes

- f53cdea: feat(catalog)!: rename every exported Zod schema constant to `<Name>Schema` so it no longer shares its name with the inferred type

  **Breaking** (0.x minor): every exported schema constant gains a `Schema` suffix — `Config`, `Provider`, `Model`, `ModelSettings`, `ModelCost`, `ModelApi`, `VendorBlock`, `Vendor`, `RoleRef`, `RoleTarget`, `GatewayOptions`, `GatewayBackend`, `ApiKey`, `EnvVarRef`, `HeaderValue`, `RequestHeaders`, `QueryParams`. The type exports keep their names, so only value usages change (`Config.parse(...)` → `ConfigSchema.parse(...)`, `z.toJSONSchema(Config)` → `z.toJSONSchema(ConfigSchema)`); `createCatalog(config)` callers are unaffected.

## 0.11.4

### Patch Changes

- 6edc80b: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.11.3

### Patch Changes

- 7fb8de7: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.11.2

### Patch Changes

- 4062db2: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.11.1

### Patch Changes

- 04210da: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.11.0

### Minor Changes

- 78c83ef: feat(catalog): `openai-compatible` vendor blocks and gateway backends accept `supportsStructuredOutputs` and `includeUsage` from the config; the `openai-compatible`-only fields (these two and `name`) now fail validation when written on any other vendor

## 0.10.1

### Patch Changes

- a950d52: chore(catalog): refresh the embedded models.dev cost snapshot

## 0.10.0

### Minor Changes

- 6bba0d1: feat(catalog): `requiredRoles` option — declare the roles the app depends on so `createCatalog` fails at startup when the config misses any, and the declared names narrow `modelForRole`/`metaForRole` (typos fail to compile, `metaForRole` loses `undefined`)

## 0.9.0

### Minor Changes

- 5a8f119: feat(catalog): fill a model's missing `cost` from an embedded models.dev price snapshot resolved via the model's vendor (direct vendor or gateway backend); an explicit `cost` in the config always wins

## 0.8.0

### Minor Changes

- d6af2c0: Add an optional per-model `cost` field — a price sheet in models.dev vocabulary (`input`/`output`/`cacheRead`/`cacheWrite`, USD per 1M tokens; prices above $1,000/1M are rejected as unit mix-ups), exposed via `meta`/`metaForRole` for app-side cost accounting.

## 0.7.0

### Minor Changes

- ece8a8f: feat(catalog): declarative `headers` and `query` for gateways

  - `headers` on a direct provider's `vendor` block, the `gateway` block, and each gateway backend: extra request headers merged over the vendor SDK's own (same-name wins, so an explicit auth header overrides the SDK's default — e.g. an APIM `Ocp-Apim-Subscription-Key`, or `x-api-key` behind a Bearer-unified gateway). An inline value may embed the resolved API key via the `{apiKey}` placeholder (e.g. `"Bearer {apiKey}"`); `{ "envVarName": "..." }` reads the value from an environment variable as lazily as the key itself.
  - `query` on the same three levels: query parameters appended to every request URL (after the gateway path rewriting), e.g. a mandatory `api-version`.
  - Backend-level entries merge over the gateway-level ones (backend wins per name).
  - New validation: `{apiKey}` in a vendor block's headers requires that block to configure an `apiKey`.

- 781971b: feat(catalog)!: restructure the config schema for structural validation and expressiveness

  **Breaking changes** (0.x minor):

  - **Vendor block**: a direct provider's endpoint overrides move from flat provider fields into `vendor`, which is either the vendor id string or a block: `{ "vendor": { "id": "openai", "baseURL": ..., "apiKey": ..., "name": ..., "headers": ..., "query": ... } }`. `vendor.id` defaults to the provider id, so `{ "vendor": { "apiKey": ... } }` works. `vendor` and `gateway` are mutually exclusive.
  - **Unified secrets**: `apiKeyEnvVarName` is removed everywhere. `apiKey` now accepts a literal string or `{ "envVarName": "..." }` — the same union header values use. A gateway with no `apiKey` still falls back to `AI_GATEWAY_API_KEY`.
  - **Free-form gateway backends**: `gateway.backends` is a map under keys of your choice and each entry names its `vendor`, so the same vendor can appear more than once (e.g. two regions): `"backends": { "claude-eu": { "vendor": "anthropic", "pathTemplate": "eu/anthropic/{slug}" } }`. `model.backend` references the key. `actionMap` is validated as `google`-only and `name` as `openai-compatible`-only.
  - **Catalog options**: `CatalogOptions.resolvers` becomes `CatalogOptions.providers`, a per-provider override map with `resolve` (replaces the runtime; the old resolvers) and `fetch` (per-provider base fetch, winning over the global `fetch` — e.g. to inject a short-lived OAuth token for one gateway). `ProviderResolver` now receives the full `ModelEntry` instead of `(modelId, api)`.
  - **Strict schema**: every config object rejects unknown keys instead of silently dropping them, so removed fields (like `apiKeyEnvVarName`) fail loudly with a path.
  - Provider ids must not contain `:`. Removed exports: `FixedPathBackend`, `GoogleBackend`, `OpenAICompatibleBackend`, `Backends` (replaced by `GatewayBackend`).

  **Non-breaking addition**: roles accept the shorthand string `"provider:model"` (split at the first `:`, so model ids may contain colons) alongside the existing `{ "provider": ..., "model": ... }` object form.

  Migration:

  | 0.6                                                                      | 0.7                                                                                        |
  | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
  | `{ "id": "x", "vendor": "openai", "baseURL": B, "apiKeyEnvVarName": E }` | `{ "id": "x", "vendor": { "id": "openai", "baseURL": B, "apiKey": { "envVarName": E } } }` |
  | `gateway.apiKeyEnvVarName: E`                                            | `gateway.apiKey: { "envVarName": E }`                                                      |
  | `backends: { "anthropic": { ... } }`                                     | `backends: { "anthropic": { "vendor": "anthropic", ... } }`                                |
  | `createCatalog(cfg, { resolvers: { x: r } })`                            | `createCatalog(cfg, { providers: { x: { resolve: (m) => r(m.id, m.api) } } })`             |

## 0.6.0

### Minor Changes

- 0562800: Add `CatalogOptions.fetch`: a base fetch every provider's HTTP requests are sent through (default: `globalThis.fetch`). For gateway providers it runs after the gateway path rewriting, so it sees the final gateway URL and body — the place to add logging, auth, or a gateway-specific payload adjustment without patching `globalThis.fetch`. The `FetchFunction` type is re-exported so callers can type a custom fetch without depending on `@ai-sdk/provider-utils` themselves.

## 0.5.0

### Minor Changes

- e2da392: Ship the config file's JSON Schema as `schema.json` in the package (exported as `ai-sdk-catalog/schema.json`). Point a config's `"$schema"` at `./node_modules/ai-sdk-catalog/schema.json` — or a versioned CDN URL such as `https://cdn.jsdelivr.net/npm/ai-sdk-catalog@<version>/schema.json` — for editor validation and autocompletion. Also add JSON example configs at three sizes under `examples/`.
- e2da392: **Breaking:** drop YAML support to keep the package lean — the `yaml` dependency is gone and the documented config format is JSON. To keep loading YAML configs, parse them yourself and hand the object to `createCatalog`:

  ```ts
  import { readFile } from "node:fs/promises";

  import { parse } from "yaml";

  const text = await readFile("./ai-sdk-catalog.yaml", "utf8");
  const config = parse(text);
  const catalog = createCatalog(config);
  ```

- e2da392: **Breaking:** config loading collapses into `createCatalog`, which now validates its input itself and throws a readable issue list when it is invalid. `parseConfig`, `parseConfigString`, and `loadConfig` are removed — read the file however you like and hand the parsed object over:

  ```ts
  import { readFile } from "node:fs/promises";

  import { createCatalog } from "ai-sdk-catalog";

  const text = await readFile("./ai-sdk-catalog.json", "utf8");
  const config = JSON.parse(text);
  const catalog = createCatalog(config);
  ```

  With `loadConfig` gone the package no longer touches `node:fs` at all, so every entry point is runtime-agnostic.

## 0.4.0

### Minor Changes

- f0efa79: Make `ai-sdk-catalog` an all-in-one, batteries-included package: it now bundles
  the official `@ai-sdk/*` providers and resolves every provider from config, with
  no companion package. A provider resolves in one of three ways:

  - **direct** — a bundled vendor used straight. `{ id: openai }` calls
    `@ai-sdk/openai` directly (vendor defaults to `id`); set `vendor`, `baseURL`,
    `apiKey`, `apiKeyEnvVarName`, or `name` to point elsewhere.
  - **gateway** — add a `gateway` block (gateway topology: `baseURL` + `backends`)
    and tag each model with a `backend`; it routes through your own LLM gateway.
    This brings `ai-sdk-gateway-provider`'s gateway routing into this package.
  - **resolver** — a provider whose vendor is not built in (e.g. a local Ollama)
    is wired in code via `createCatalog(config, { resolvers })`.

  All three coexist; roles address any of them by `provider:model`.

  A model's `api` (`responses` | `chat` | `completion`) picks the call surface;
  omit it for the vendor default — **OpenAI defaults to the Responses API**, an
  OpenAI-compatible server to Chat Completions. Set `api: chat` for a gateway or
  server that only speaks Chat Completions.

  New `catalog.provider<P>(key)` returns the underlying AI SDK provider instance
  behind a model (the backend's sub-provider for a gateway model), so
  provider-native features — provider-executed tools, embeddings, image models,
  typed metadata — are reachable from the catalog.

  Breaking changes:

  - `createCatalog(config, resolver)` → `createCatalog(config, { resolvers })`.
    The single global `ModelResolver` is replaced by per-provider overrides keyed
    by provider id (`ProviderResolver = (modelId, api?) => LanguageModel`). An
    override always wins. `ModelResolver` and `gatewayResolver` are removed.
  - The default for a plain provider changed from the Vercel AI Gateway to the
    direct `@ai-sdk/*` vendor matching its `vendor`/`id`. A provider that is
    neither a built-in vendor nor a `gateway` block now requires a resolver.
  - The model `type` field (`default` | `chat`) is replaced by `api` (`responses`
    | `chat` | `completion`); omit for the vendor default.
  - Model handles are resolved lazily and memoized, so a provider's API key is
    only read when one of its models is first used.
  - `RoleEntry` no longer eagerly holds a `model` handle; use `modelForRole(role)`
    (or `model(key)`) to resolve it.
  - The config now rejects direct-vendor fields set alongside a `gateway` block,
    and requires `baseURL` for a direct `openai-compatible` provider.

  Gateway routing that previously required `ai-sdk-gateway-provider` is now built
  in, so `ai-sdk-catalog` is self-contained.

## 0.3.0

### Minor Changes

- fa765b1: Migrate to AI SDK v7.

  All packages now target the AI SDK v7 line (`ai@7`, `@ai-sdk/provider@4` / `@ai-sdk/provider-utils@5`, providers at `^4`) and require `ai@7` (`peerDependencies: ">=7.0.0"`). A single build cannot support both v6 and v7 because the provider spec differs, so v6 is no longer supported.

  - **gateway-provider**: model type `LanguageModelV3` -> `LanguageModelV4`; the v4 providers fix binary (image / PDF / audio) inputs that the v6-era v3 providers mis-encoded under ai@7.
  - **local-fetch**: replace the now-deprecated `result.toUIMessageStreamResponse()` with the standalone `toUIMessageStream` + `createUIMessageStreamResponse` helpers. Public API is unchanged.
  - **ping**: `streamText` result `fullStream` -> `stream`.

## 0.2.0

### Minor Changes

- de45b7e: Add configurable call settings and implement the `chat` model type.

  - **Schema slimmed down**: removed `Model.{name, description, contextWindow, maxOutputTokens, knowledgeCutoff}`, `Provider.name`, and `RoleRef.description`.
  - **`ModelType: "chat"` now does something**: `ModelResolver` receives the model's `type` as a third argument, so a resolver can call `provider.chat(modelId)` instead of `provider(modelId)` for endpoints that only speak chat-completions (e.g. Ollama).
  - **Configurable call settings**: an optional `settings` block (`temperature`, `topP`, `maxOutputTokens`, `seed`, `providerOptions`, …) can be set from YAML/JSON. It is baked into the model handle via `defaultSettingsMiddleware`, so it applies to every call and can still be overridden per call.
  - **Provider-level defaults**: `settings` can also sit on a provider as defaults that each model merges/overrides (scalars: model wins; `providerOptions`: merged per provider namespace). `metaForRole().settings` exposes the effective merged value.
  - Removed the "at most one `type: default` per provider" invariant, which no longer fits the `default`/`chat` (call-surface) semantics.

  BREAKING CHANGE: `ModelResolver` gained a required third `type` argument, and several config fields were removed (see above).

## 0.1.0

### Minor Changes

- 7683625: First release from the ai-sdk-utils monorepo
