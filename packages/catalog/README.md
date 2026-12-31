# ai-sdk-catalog

> Describe [Vercel AI SDK](https://ai-sdk.dev) providers, gateway layouts, and roles in one config file, and get a standard provider back.

An app should not know where its models live.
With `ai-sdk-catalog` the app says which vendors it can speak to and asks for models by **role** (`"chat"`, `"fast"`).
Everything else is data: which providers there are, how a gateway lays out its URLs, which model a role points at.
So the same build reaches OpenAI directly on one machine and a gateway on another, and only the config differs.

```ts
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { createCatalog } from "ai-sdk-catalog";

const ai = createCatalog(config, {
  vendors: { anthropic: createAnthropic, google: createGoogle, openai: createOpenAI },
});

await generateText({ model: ai("chat"), prompt: "Hello!" }); // a role
await generateText({ model: ai("openai:gpt-6-astra"), prompt: "Hello!" }); // an address
```

`ai` is a standard AI SDK provider, so nothing else in the app is specific to this package.

## Install

```bash
npm install ai-sdk-catalog ai
```

Add the `@ai-sdk/*` package of every vendor your app is meant to support.
`ai` is a peer dependency.

## The config

A config is plain data: JSON, or an object built in code.

```json
{
  "providers": {
    "openai": {},
    "anthropic": { "apiKey": "{env:MY_ANTHROPIC_KEY}" }
  },
  "roles": {
    "chat": "anthropic:claude-sonnet-5-5",
    "fast": "openai:gpt-6-luna"
  }
}
```

`"openai": {}` is reached at the vendor's own endpoint, with the vendor SDK's own default key.

A provider is one place models are reached at, and a role points at a model by its address, `provider:model`.
The address splits at the first `:`, so a model id may contain more (`ollama:gpt-oss:20b`).
A role can also be a table that holds [call settings of its own](#default-call-settings).

| Field      | Meaning                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| `vendor`   | Which of the app's vendors speaks to this place. Left out, the name of the table: `"openai": {}` uses `openai`. |
| `baseURL`  | The endpoint. Left out, the vendor's own.                                                                       |
| `apiKey`   | The key. Left out at the vendor's own endpoint, the vendor SDK's default (such as `OPENAI_API_KEY`).            |
| `headers`  | Extra request headers. A header named here wins over the SDK's own.                                             |
| `path`     | Where a model lives below `baseURL` on a gateway: `{model}`, and `{method}` for a vendor like Google.           |
| `methods`  | The gateway's names for the vendor's methods. Needs `{method}` in `path`.                                       |
| `query`    | Query parameters set on every request to the gateway.                                                           |
| `api`      | Which of the vendor's APIs serves language models, such as `chat`.                                              |
| `options`  | The vendor factory's other settings, passed on as they are.                                                     |
| `settings` | Default call settings (`temperature`, ...) of every model of the provider.                                      |
| `routes`   | The vendors' APIs behind one gateway, each with the fields above.                                               |
| `models`   | What there is to say about single models.                                                                       |

Every object is strict: a key the schema does not know fails validation instead of being dropped.
`createCatalog` validates the config itself, every provider and route in it whether or not a role points there, and throws one readable error listing every issue with its path.
Ready-made configs at three sizes are in [`examples/`](examples/).

### Another server that speaks OpenAI's API

`vendor` names one of the factories the app passed in, so a provider can have any name.
A server that speaks OpenAI's Chat Completions API, local or hosted, is reached with the OpenAI vendor at its own `baseURL`.

```json
{
  "providers": {
    "ollama": {
      "vendor": "openai",
      "baseURL": "http://localhost:11434/v1",
      "api": "chat"
    },
    "fireworks": {
      "vendor": "openai",
      "baseURL": "https://api.fireworks.ai/inference/v1",
      "apiKey": "{env:FIREWORKS_API_KEY}",
      "api": "chat"
    }
  }
}
```

`api` is the name of a method on the vendor's provider.
Left out, the vendor's own default applies, which for `@ai-sdk/openai` is the Responses API, so a server that only has Chat Completions needs `"api": "chat"`.

### Your own gateway

A gateway speaks each vendor's protocol unchanged, but at its own URLs.
`path`, `methods`, and `query` describe that layout.
They are the options of [`route`](#without-a-config-route), the one function that does the work.
When several vendors' APIs live behind one endpoint, each gets an entry under `routes`.

```json
{
  "providers": {
    "acme": {
      "baseURL": "https://gateway.example.com/v1",
      "apiKey": "{env:ACME_API_KEY}",
      "query": { "api-version": "2026-01-01" },
      "routes": {
        "google": {
          "path": "google/{model}:{method}",
          "methods": { "streamGenerateContent": "customStreamGenerateContent" }
        },
        "openai": { "path": "openai/{model}", "api": "chat" }
      },
      "models": {
        "gemini-3.8-flash": { "route": "google" },
        "gpt-6-astra": { "route": "openai" }
      }
    }
  },
  "roles": {
    "chat": "acme:gpt-6-astra",
    "search": "acme:gemini-3.8-flash"
  }
}
```

A route takes over the provider's fields and overrides the ones it states, tables merged key by key.
Its vendor is `vendor`, or the route's name.
With several routes, a model is listed under `models` with the `route` that serves it; with one route or none, models need no listing at all.

### Models

List a model only to say something about it.

| Field      | Meaning                                                                     |
| ---------- | --------------------------------------------------------------------------- |
| `route`    | Which of the provider's routes serves it.                                   |
| `as`       | The id the vendor's SDK is given, when the model goes by another name here. |
| `slug`     | The model's name in the gateway's URL, when that differs.                   |
| `api`      | The API for this model, over its route's.                                   |
| `settings` | Default call settings, merged over the provider's.                          |
| `cost`     | The model's price sheet.                                                    |

`as` matters because vendor SDKs shape a request by the model id: a gateway's alias such as `flash-latest` should still be treated as `gemini-3.8-flash`.

```json
{
  "providers": {
    "acme": {
      "models": {
        "flash-latest": { "route": "google", "as": "gemini-3.8-flash" },
        "claude-sonnet-5-5": { "route": "anthropic", "slug": "sonnet" }
      }
    }
  }
}
```

### Secrets

`{env:NAME}` stands for a value looked up by name, each time a model of the provider is asked for.
It works in `baseURL`, `apiKey`, `headers`, `query`, and `options`, inside a longer string too, such as `"Authorization": "Bearer {env:ACME_API_KEY}"`.

By default the name is an environment variable.
An app that gets none (a desktop app, a web page) passes its own lookup, and the same config works there:

```ts
const ai = createCatalog(config, { vendors, env: (name) => keychain.get(name) });
```

A lookup answers at once.
A program that gets its keys from somewhere slow (the system keychain, another process) fetches them first, and `envNames(config)` says which: the names a config asks for, each once.

```ts
const values = await keychain.getAll(envNames(config));
const ai = createCatalog(config, { vendors, env: (name) => values[name] });
```

The lookup only serves `{env:NAME}`.
A provider without an `apiKey` at the vendor's own endpoint is left to the vendor's SDK, which reads its own environment variable, so a config meant to work outside a shell names its key: `"apiKey": "{env:OPENAI_API_KEY}"`.

A provider with a `baseURL` and no `apiKey` is handed an empty key.
The vendor's SDK is never left to fall back to its own environment variable there, because that key belongs to the vendor, not to your gateway.

## What the app passes

| Option          | Meaning                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------ |
| `vendors`       | The vendor factories the app has, by the name a config's `vendor` uses. Required.          |
| `env`           | The lookup for `{env:NAME}`. Default: environment variables.                               |
| `requiredRoles` | Roles the app depends on. A config that lacks one, or cannot serve it, is refused at once. |
| `fetch`         | The fetch every provider's requests are sent with.                                         |

`vendors` is what makes a config enough to move an app: list every vendor the app is meant to support, not only the ones it uses today.
Any function that takes settings and returns an AI SDK provider is a vendor, so Amazon Bedrock, Google Vertex, or a provider of your own fit the same way:

```ts
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";

const ai = createCatalog(config, {
  vendors: { openai: createOpenAI, bedrock: createAmazonBedrock },
});
```

Nothing happens until a model is asked for: no key is read, no vendor is touched, no request is made.
So a config may hold providers the app never uses.

## What you get back

`ai` is a standard AI SDK provider: `ai("chat")`, `ai.languageModel(...)`, `ai.embeddingModel(...)`, and `ai.imageModel(...)` each take a role or an address.
It works wherever a provider does.

```ts
import { createProviderRegistry, generateText } from "ai";

// As the AI SDK's default provider, a role is a plain string.
globalThis.AI_SDK_DEFAULT_PROVIDER = ai;
await generateText({ model: "chat", prompt: "Hello!" });

// Or as one provider among others.
const registry = createProviderRegistry({ ai, other });
```

`ai.describe("chat")` returns what the config says about the model behind a role or an address: its provider, its vendor, the names it goes by, and its effective `settings` and `cost`.
The type `ModelInfo` lists every field.
Vendor-native tools come from the vendor's package as usual (`google.tools.googleSearch({})`).

The catalog also lists what its config names, for a settings screen or a model picker:

```ts
ai.providers(); // ["acme"]
ai.roles(); // ["chat", "search"]
ai.configuredModels("acme"); // ["acme:gemini-3.8-flash", "acme:gpt-6-astra"]
```

`configuredModels` gives the addresses of the models the config names, of one provider or, with no argument, of all: the ones listed under `models`, then the ones only a role points at.
A model needs no naming to be used, so this is what the config says, not everything a provider serves.
Each address goes into `ai(...)` or `ai.describe(...)`.

[`ai-sdk-catalog-settings`](../catalog-settings) is a ready-made settings screen: a React component, with a Tauri plugin for the config file and the keys.

## Layering configs

`mergeConfigs` puts configs on top of each other: tables are merged key by key, and anything else is replaced by the later value.
A config on top may be partial, so one that only names a role changes that role and nothing else.

```ts
import { createCatalog, mergeConfigs } from "ai-sdk-catalog";

const ai = createCatalog(mergeConfigs(config, { roles: { chat: "acme:gpt-6-astra" } }), {
  vendors,
});
```

For programs on the user's own machine, `ai-sdk-catalog/node` finds and reads the files:

```ts
import { loadConfig } from "ai-sdk-catalog/node";

const ai = createCatalog(await loadConfig(), { vendors });
```

`loadConfig` reads, in this order, each on top of the one before:

1. the project's file: the nearest `ai-sdk-catalog.json` at or above the current directory,
2. any files passed as `files`.

The main entry never touches the file system, so it also runs in a browser.
There, hand `createCatalog` an object from wherever you got it.

## Default call settings

`settings` sets AI SDK call parameters (`temperature`, `topP`, `maxOutputTokens`, `seed`, ...) from the config.
They are baked into the model with the AI SDK's `defaultSettingsMiddleware`, so they apply to every call and can still be overridden per call.

`settings` can sit on a provider (for all its models), on a model, and on a role.
Each is put on top of the one before by the same rule as everything else: tables are merged key by key, and anything else is replaced.

```json
{
  "providers": {
    "openai": {
      "settings": {
        "temperature": 0.7,
        "providerOptions": { "openai": { "reasoningEffort": "low" } }
      },
      "models": {
        "gpt-6-luna": { "settings": { "temperature": 0.2 } }
      }
    }
  },
  "roles": {
    "review": {
      "model": "openai:gpt-6-luna",
      "settings": { "temperature": 0 }
    }
  }
}
```

`review` is a role written as a table: its model, and the settings of this use of it.
A role's settings apply when the model is asked for by that role: `ai("review")`, not `ai("openai:gpt-6-luna")`.
When configs are layered, a table put on top of a role written as an address replaces it, so that table names its `model` too.

## Model prices

A model's `cost` is its price sheet in the billing buckets of [models.dev](https://models.dev): USD per 1 million tokens for `input`, `output`, `cacheRead`, and `cacheWrite`.
The catalog never computes with it; it is read back through `describe` for your own accounting.

You rarely write it.
The package ships a snapshot of models.dev, and a model without a `cost` gets the sheet for its vendor and the id the vendor's SDK is given.
The match is exact: the vendor is looked up by the name models.dev gives it, and the id as the vendor spells it.
The snapshot holds the language models of nine vendors (`anthropic`, `cohere`, `deepseek`, `google`, `groq`, `mistral`, `openai`, `perplexity`, `xai`); a model of any other vendor has a price only when its config states one.
A model the snapshot does not list has no `cost`: an embedding or image model, for one, has a price only when its config states it.
The snapshot itself is exported as `modelCosts`, by vendor and then by model id, each vendor's newest model first, for a program that offers the models it knows or shows their prices.
The snapshot is as current as the release you installed, so pin a price in the config where exactness matters.
A `cost` in the config always wins, and a price above $1,000 per 1M tokens fails validation as a unit mix-up.

## Working on a config

A program that edits configs (a settings screen, a linter) reads one by the same rules as `createCatalog`, without creating a catalog.

```ts
import { envNameOf, envRef, fillEnv, parseConfig, placesOf, splitAddress } from "ai-sdk-catalog";

const checked = parseConfig(JSON.parse(text));
if (checked.config === undefined) {
  show(checked.problem); // one complaint a line, each with where it is
}
```

| Function                    | What it gives                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `parseConfig(data)`         | The config, or what stands against it in the words `createCatalog` throws.                                       |
| `placesOf(config)`          | Each place a vendor is reached at (a provider, or each of its routes), with its vendor and its merged fields.    |
| `splitAddress(address)`     | The provider and the model of `provider:model`.                                                                  |
| `envRef(name)`              | `{env:NAME}`, as a config writes it.                                                                             |
| `envNameOf(text)`           | The name, when a text is one `{env:NAME}` and nothing else.                                                      |
| `fillEnv(value, env, miss)` | A value with every `{env:NAME}` in its strings filled in from a lookup; `miss` answers for a name with no value. |

## Without a config: `route`

The gateway handling is one function, and it works on its own.
`route` takes a vendor's factory and a gateway's layout, and returns the vendor's own provider (same type, same methods) whose requests go to the gateway.

```ts
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { route } from "ai-sdk-catalog";

const gateway = {
  baseURL: "https://gateway.example.com/v1",
  apiKey: process.env.GATEWAY_API_KEY,
};

const gpt = route(createOpenAI, { ...gateway, path: "openai/{model}", api: "chat" });
const gemini = route(createGoogle, {
  ...gateway,
  path: "google/{model}:{method}",
  methods: { streamGenerateContent: "customStreamGenerateContent" },
});

gpt("gpt-6-astra"); // POST .../openai/gpt-6-astra/chat/completions
gemini("gemini-3.8-flash"); // POST .../google/gemini-3.8-flash:generateContent
```

| Option    | Meaning                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------ |
| `baseURL` | The gateway's base URL. Required.                                                                |
| `path`    | Where a model lives below `baseURL`: `{model}`, and `{method}` for a vendor like Google.         |
| `methods` | The gateway's names for the vendor's methods, by the vendor's name. Needs `{method}` in `path`.  |
| `models`  | The gateway's names for models, by the id you give the SDK. Only the URL changes.                |
| `query`   | Query parameters set on every request to the gateway, such as `{ "api-version": "2026-01-01" }`. |
| `api`     | Which of the vendor's APIs a direct call and `languageModel()` use, such as `"chat"`.            |
| `fetch`   | The fetch every request is sent with. It sees the gateway's URL.                                 |

Every other option is the vendor's own setting (`apiKey`, `headers`, ...) and reaches the vendor's factory unchanged.
Always pass a key: without one, a vendor's SDK falls back to its own environment variable and would send that key to your gateway.

A path without `{method}` goes in front of the vendor's own path, which fits a vendor that names the model in the request body (OpenAI, Anthropic).
A path with `{method}` replaces the vendor's own, which fits a vendor whose URLs end in `{model}:{method}` (Google); the query string of the vendor's URL is kept.
Either way only the URL changes: headers and body go out exactly as the vendor's SDK made them.

Names and roles then come from the AI SDK itself, so an app that sets its providers up in code needs nothing else:

```ts
import { createProviderRegistry, customProvider } from "ai";

const acme = customProvider({
  languageModels: { fast: gemini("gemini-3.8-flash"), smart: gpt("gpt-6-astra") },
  fallbackProvider: gpt,
});
const registry = createProviderRegistry({ acme });

registry.languageModel("acme:fast");
```

A model's id and its name on the gateway become part of a URL, so both must be plain URL path text: anything else (`../`, `?`, a space) is refused before a request is made.
The tests cover `@ai-sdk/openai`, `@ai-sdk/google`, and `@ai-sdk/anthropic`; any other factory that takes `baseURL` and `fetch` is routed the same way.

## Editor support

The package ships a JSON Schema for JSON configs.
Point a `$schema` key at it and your editor validates and autocompletes the file; `createCatalog` ignores the key.

```json
{ "$schema": "./node_modules/ai-sdk-catalog/schema.json" }
```

Any npm CDN serves it too, pinned per version:

```json
{ "$schema": "https://cdn.jsdelivr.net/npm/ai-sdk-catalog@0.15.0/schema.json" }
```
