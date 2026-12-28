---
"ai-sdk-catalog": minor
---

Rewrite `ai-sdk-catalog` around one idea: the app says which vendors it can speak to, and everything else is config.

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
