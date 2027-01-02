# ai-sdk-catalog-settings

[![npm version](https://img.shields.io/npm/v/ai-sdk-catalog-settings.svg)](https://www.npmjs.com/package/ai-sdk-catalog-settings)
[![license](https://img.shields.io/npm/l/ai-sdk-catalog-settings.svg)](./LICENSE)

The settings screen for apps that use [`ai-sdk-catalog`](../catalog): the user adds a provider, and chooses a model for each thing the app does.

It is one part in two halves.
The npm package holds the screen (a React component) and the state behind it.
The Rust crate [`tauri-plugin-ai-sdk-catalog`](https://crates.io/crates/tauri-plugin-ai-sdk-catalog) is a Tauri plugin that reads and writes the app's config file, keeps keys in the system keychain, and shows the screen's documentation in the system's browser.
An app tells the part what it uses models for, and nothing else.
Which providers there are, and which model each use gets, is the user's to set, and is stored as an `ai-sdk-catalog` config.

The [documentation](https://sincekmori.github.io/ai-sdk-utils/catalog-settings/getting-started/) shows the screen, and has two pages to send the users of an app to, in 19 languages: [how to use the screen](https://sincekmori.github.io/ai-sdk-utils/catalog-settings/using-the-screen/), and [how to get a Gemini key that costs nothing](https://sincekmori.github.io/ai-sdk-utils/catalog-settings/free-ai/).

## The screen

```tsx
import {
  CatalogSettings,
  labelsFor,
  type RoleSpec,
  useCatalogSettings,
} from "ai-sdk-catalog-settings";
import { tauriHost } from "ai-sdk-catalog-settings/tauri";

import "ai-sdk-catalog-settings/styles.css";

const host = tauriHost();

// What the app uses models for, besides the default role every app has.
// The names are the ones its code asks the catalog for.
const roles: RoleSpec[] = [{ name: "analysis", label: "Long analysis", required: false }];

export function AiSettings() {
  const settings = useCatalogSettings({ host, roles });
  return <CatalogSettings settings={settings} labels={labelsFor("ja")} />;
}
```

The screen has two sections, and a switch and a link on its last row.

1. **Providers.**
   The user chooses a vendor (Google, OpenAI, Anthropic) and gets a form with every setting that vendor's SDK takes, each already filled in with the vendor's own value.
   A provider has a name, so a vendor can be there more than once: OpenAI itself, and a server that speaks OpenAI's API at another address, such as Ollama.
2. **Model assignments.**
   One row for each role, with every provider's models to choose from.
   The role `default` is there in every app and is always required.
   A role the app declares with `required: false` can be left _Not set_: the default role's model then serves it.
3. **Edit as JSON.**
   The switch shows the whole config as text.
   Whoever was handed a config, for a gateway for instance, pastes it here, and whatever the form has no field for is written here.
   The form and the JSON are two views of one thing: what is typed into the form and not saved yet shows in the JSON, and what is changed in the JSON and not saved yet shows in the form.
   Saving a text that names a key nobody has entered yet brings the form back, which is where the key is asked for.
4. **Examples.**
   The link beside the switch leads to the page of the documentation that explains the config file, with configs to start from: [Configuration file](https://sincekmori.github.io/ai-sdk-utils/catalog/configuration/).
   It is there with the form and with the JSON.
   In a Tauri app the page opens in the system's browser.

The screen keeps nothing but what is being typed.
Everything it shows is read from the config file, and every change is written straight to it, so a hand edit and a click cannot disagree.

Each part of the screen carries its name in a `data-acs-part` attribute, for an app's styles and tests to find it by: `providers`, `provider`, `add-provider`, `roles`, `json` and `foot`.

## What is checked, and when

Whether a change is saved is decided by its form alone, with nothing sent anywhere.
A provider needs a name no other provider has, and a key when its address is the vendor's own.
A config written as JSON has to be one `ai-sdk-catalog` takes; what stands against it is shown in the library's own words, each complaint with its place in the config.

Whether a key, an address and a model's name are right shows in one way only: by calling the model.
So what is checked is a role, the one thing that names a model, and never a provider by itself.
After a change, each role the change touches (its model, its provider, a key) has its model called once with [`ai-sdk-ping`](../ping): the smallest request there is, stopped as soon as the provider takes it.
Roles that say the same thing, the same model of the same provider, share one call.
If the model does not answer, the reason is shown under that role, in the provider's own words.
Opening the screen calls nothing.

## The models on offer

No vendor is asked for a list of its models, since a gateway has none to give.
A role is offered:

- the models a provider's config names under `models`, when it names any;
- otherwise, for a server that speaks OpenAI's API at another address, what that server reports at `/models`;
- otherwise, the models of the price table that comes with `ai-sdk-catalog`: the vendor's language models, the newest first.

A model in none of these is written into the config as JSON.

## What the form writes

```json
{
  "providers": {
    "openai": { "vendor": "openai", "apiKey": "{env:OPENAI_API_KEY}" },
    "ollama": {
      "vendor": "openai",
      "baseURL": "http://localhost:11434/v1",
      "settings": { "providerOptions": { "openai": { "store": false } } }
    }
  },
  "roles": { "default": "openai:gpt-6-luna", "analysis": "ollama:llama3.3" }
}
```

A key is never written into the config.
The config names it (`{env:OPENAI_API_KEY}`), and the value goes to the key store.
A key the config stops naming leaves the key store with that save, whether a provider was deleted on the form or its line was cut from the JSON: nothing on the screen would show such a key any more.

OpenAI's SDK speaks the Responses API and, unless told otherwise, refers to earlier turns by ids kept on OpenAI's servers.
A server at another address keeps none, so for an OpenAI entry there the form writes `store: false`, and each request carries the turns themselves.
A server that only speaks Chat Completions gets `"api": "chat"`, written as JSON.

## Calling a model

The app's own code asks the catalog for a model by role.

```ts
const { catalog, ready } = settings;
if (catalog !== undefined && ready) {
  streamText({ model: catalog("default"), prompt });
}
```

`ready` says whether every role the app needs has a model and its key.
It is never true without a `catalog`: checking both is for TypeScript.
A window without the settings screen reads the same thing once, without React:

```ts
const { catalog, ready } = await readSnapshot({ host, roles });
```

## The Tauri side

```toml
# src-tauri/Cargo.toml
tauri-plugin-ai-sdk-catalog = "0.2"
```

```rust
// src-tauri/src/lib.rs
tauri::Builder::default()
    .plugin(tauri_plugin_ai_sdk_catalog::init()) // the config file and the keys
```

```json
// src-tauri/capabilities/default.json
"permissions": ["ai-sdk-catalog:default"]
```

The crate and this package are released together, under the same version.
An app keeps both on the same minor version, as it does with the plugins of Tauri itself.

The capability is for every window that reads the config: the one with the settings screen, and each one that calls a model.
The plugin's commands do not run on the main thread, since a keychain may ask the user a question and wait for the answer.

The screen's link to the documentation is followed by the plugin too, which hands the page to the system's browser.
A Tauri window opens no new window for a link unless its app says so, so an ordinary link would do nothing there.
The plugin opens the pages of this repository's documentation and refuses every other address: its permission cannot be used to send the user anywhere else.

### Where requests leave from

With `tauriHost()`, a request to a provider leaves from the webview, as it does from a page, so the endpoint has to allow a page to call it (CORS).
The vendors' own endpoints do, and so does Ollama.
Anthropic's does only for a request that says calling it from a page is meant, so the screen's Anthropic vendor always sends `anthropic-dangerous-direct-browser-access: true`.

An app whose users point it at servers that allow no page sends its requests from Rust instead, with Tauri's HTTP plugin:

```ts
import { fetch } from "@tauri-apps/plugin-http";

const host = tauriHost({ fetch });
```

```json
// src-tauri/capabilities/default.json
"permissions": [
  "ai-sdk-catalog:default",
  { "identifier": "http:default", "allow": [{ "url": "http://*:*" }, { "url": "https://*:*" }] }
]
```

A user can type any address, so such an app allows every host and port.
The pattern `http://**` looks like it does the same and does not: it leaves out every port but the default one, so `http://localhost:11434` is refused.
A request sent from Rust does not go through the webview's network stack: which certificates it trusts and which proxy it uses are the HTTP plugin's to say.

## Where things are stored

An app has a config and keys of its own.
Nothing is shared between apps: a config written for one version of `ai-sdk-catalog` is not read by another app's.

| What       | Where                                               |
| ---------- | --------------------------------------------------- |
| The config | `ai-sdk-catalog.json` in the app's config directory |
| Keys       | The system keychain, under the app's identifier     |

The value of a name such as `{env:OPENAI_API_KEY}` is looked for in this order: the environment variable, the system keychain, and `keys.json` beside the config.
Where the system has no keychain to offer, such as a Linux machine with no Secret Service running, an entered key goes to `keys.json` instead.
`Builder::new().key_store(KeyStore::File)` always keeps entered keys there, `.keychain_service("name")` gives the keychain entries another name, and `.app_dir(path)` puts both files elsewhere.

Deleting the app's directories does not delete its keys, since the keychain is not in them.
An app that offers to put everything back as it was installed calls `tauri_plugin_ai_sdk_catalog::forget_keys(&app)`: it removes every entry the keychain holds under the app's service name, and `keys.json`.
Call it off the main thread, since a keychain may ask the user a question and wait for the answer.
The file names are `CONFIG_FILE` and `KEYS_FILE`, for an app that shows its user where the config is.

## Languages and looks

Every word of the screen comes from `labels`.
The package ships 19 languages (`ar`, `de`, `en`, `es`, `fa`, `fr`, `he`, `id`, `it`, `ja`, `ko`, `pl`, `ptBR`, `ru`, `th`, `tr`, `vi`, `zhHans`, `zhHant`), and `labelsFor("pt-BR")` picks the one for a language tag, or English when there is none.
An app with another language passes its own object of the same shape.
Where the screen's link leads comes from `labels` as well, since the screen does not know its language: `configGuideUrl` is the documentation's page in that language, and without it the link leads to the page in the language the user's browser asks for.
Each of the 19 languages has one.
The names of its roles are the app's, given with them.
The screen follows the page's text direction, so a right-to-left language needs only `dir="rtl"` on a parent element.
What is code in any language (the JSON, a key, an address, a header) stays left to right there.

`styles.css` reads its colours from the names shadcn/ui gives a theme (`--background`, `--muted`, `--input`, `--primary`, ...), so in an app with such a theme the screen takes that app's colours, light or dark.
An app can also say a value itself, by setting a name on an element around the screen: `--acs-bg`, `--acs-fg`, `--acs-soft`, `--acs-quiet`, `--acs-line`, `--acs-field`, `--acs-main`, `--acs-on-main`, `--acs-ring`, `--acs-bad` and `--acs-radius`.
The headings of the two sections take `--acs-title-size` and `--acs-title-weight`, so that they can match the app's own headings.
Each level of the screen is told apart by a means of its own: a section by its heading, a provider and the roles by a muted surface with no line, a field by a box with a line.
Every size is written in `rem`, so the screen is as large as the page's text makes it: it follows the page's root font size, as it follows a zoom of the whole page.

## Outside Tauri

The screen talks to the outside through a `Host`: four functions for the config file and the keys, a `fetch`, and `open`, which shows a page in the user's browser.
`tauriHost()` is one; `memoryHost(seed)` keeps everything in memory, for a web page, a preview or a test; an app on another runtime writes its own.

A host without `open` leaves the screen's link an ordinary one (`target="_blank"`), which a browser opens in a new tab.
A host is a plain object, so an app that opens pages its own way says so over the host it has.
A Tauri app whose `labels` lead to a page of its own does, since the plugin opens the documentation only:

```ts
import { openUrl } from "@tauri-apps/plugin-opener";

const host = { ...tauriHost(), open: openUrl };
```

When a host cannot open the page, what it says is shown under the link.

Everything the screen shows and does is held by a store that knows nothing of React; `useCatalogSettings` makes one and draws it.
A window with no settings screen makes its own, and writes the config the way the screen does, for a first-run page that takes one key, for instance:

```ts
import { blankDraft, createSettings } from "ai-sdk-catalog-settings";

const store = createSettings({ host });
await store.get().reload();
const refusal = await store.get().saveProvider({ ...blankDraft("google", []), apiKey });
await store.get().setRole("default", "google:gemini-3.1-flash-lite");
await store.idle(); // the model of each role the changes touched has been called
const { reason } = store.get().verdicts.default ?? {};
```

`store.get()` is the same `settings` the hook returns, and `useSettingsOf(store)` draws a store the app made itself.

## The example

[`examples/tauri-app`](examples/tauri-app) is a whole app around the screen.
It never touches a real config: the Tauri window reads and writes `.sandbox/` beside it, a browser keeps the config in memory, and requests meant for the vendors' own endpoints go to a stand-in server on the same machine whose key is `mock-key`.

```bash
pnpm --filter ai-sdk-catalog-settings-example mock
```

```bash
pnpm --filter ai-sdk-catalog-settings-example tauri dev
```

`pnpm --filter ai-sdk-catalog-settings-example dev` shows the same screen in a browser.
`http://localhost:5183/?review` puts every situation the screen meets on one page, each on a config of its own: the first start, one provider, two providers, a gateway's config saved as JSON with and without its key, a wrong key, a file that is no longer JSON, and a key store that refuses.
`?scenario=two` opens one of them alone, with the app's own feature below it; the names are in [`src/scenarios.ts`](examples/tauri-app/src/scenarios.ts).
The **Part names** button draws each part's `data-acs-part` on it, to point at a part by.
The commands below are run in `examples/tauri-app`.
`node scripts/sandbox.ts two` puts a scenario into `.sandbox/`.
`tauri dev -- -- --real` uses the real places, the system keychain and the vendors' real endpoints.

`node scripts/check.ts` runs the example's checks in Node, on a config in memory.
It uses the built packages and the stand-in server, so run `pnpm build` at the root of the repository and start `mock` first.
`node scripts/self-check.ts` builds the app and runs the same checks inside it, with no window and nobody at the screen: it adds every vendor, adds a server at its own address, saves a gateway's config as JSON, and has every model called at the stand-in server, through the plugin and the HTTP plugin.

## License

[Apache-2.0](./LICENSE)
