# tauri-plugin-ai-sdk-catalog

[![crates.io](https://img.shields.io/crates/v/tauri-plugin-ai-sdk-catalog.svg)](https://crates.io/crates/tauri-plugin-ai-sdk-catalog)
[![docs.rs](https://docs.rs/tauri-plugin-ai-sdk-catalog/badge.svg)](https://docs.rs/tauri-plugin-ai-sdk-catalog)
[![license](https://img.shields.io/crates/l/tauri-plugin-ai-sdk-catalog.svg)](./LICENSE)

The Tauri side of [`ai-sdk-catalog-settings`](https://www.npmjs.com/package/ai-sdk-catalog-settings), the settings screen for apps that use [`ai-sdk-catalog`](https://www.npmjs.com/package/ai-sdk-catalog).

The screen runs in a webview, which can neither write a file nor reach the system keychain.
This plugin does both for it: it reads and saves the app's config file, and it stores and looks up the keys the config names.
It also shows the screen's documentation in the system's browser.

## Use

```toml
# src-tauri/Cargo.toml
tauri-plugin-ai-sdk-catalog = "0.1"
```

```rust
// src-tauri/src/lib.rs
tauri::Builder::default()
    .plugin(tauri_plugin_ai_sdk_catalog::init())
```

```json
// src-tauri/capabilities/default.json
"permissions": ["ai-sdk-catalog:default"]
```

The capability is for every window that reads the config: the one with the settings screen, and each one that calls a model.

The page side is `tauriHost()` of the npm package:

```ts
import { tauriHost } from "ai-sdk-catalog-settings/tauri";

const host = tauriHost();
```

The crate and the npm package are released together, under the same version.
An app keeps both on the same minor version, as it does with the plugins of Tauri itself.

The [package's README](https://github.com/sincekmori/ai-sdk-utils/tree/main/packages/catalog-settings#readme) shows the screen and the rest of the page side.

## Where things are stored

An app has a config and keys of its own.
Nothing is shared between apps.

| What       | Where                                               |
| ---------- | --------------------------------------------------- |
| The config | `ai-sdk-catalog.json` in the app's config directory |
| Keys       | The system keychain, under the app's identifier     |

A config names its key (`"apiKey": "{env:OPENAI_API_KEY}"`) and never holds it.
The value of such a name is looked for in this order: the environment variable, the system keychain, and `keys.json` beside the config.
The keychain is Keychain on macOS, Credential Manager on Windows and the Secret Service on Linux.
Where the system has no keychain to offer, such as a Linux machine with no Secret Service running, an entered key goes to `keys.json` instead.

`Builder` changes the places:

```rust
use tauri_plugin_ai_sdk_catalog::{Builder, KeyStore};

tauri::Builder::default().plugin(
    Builder::new()
        .app_dir("/path/to/the/app's/files") // the config and keys.json
        .keychain_service("another-name") // the name keys go under in the keychain
        .key_store(KeyStore::File) // always keys.json, as plain text
        .build(),
)
```

Deleting the app's directories does not delete its keys, since the keychain is not in them.
An app that offers to put everything back as it was installed calls `forget_keys(&app)`: it removes every entry the keychain holds under the app's service name, and `keys.json`.
The file names are `CONFIG_FILE` and `KEYS_FILE`, for an app that shows its user where the config is.

The plugin's commands do not run on the main thread, since a keychain may ask the user a question and wait for the answer.
For the same reason, call `forget_keys` off the main thread.

## The link to the documentation

The screen has a link to the page of the documentation that explains the config file.
A Tauri window opens no new window for a link unless its app says so, so the plugin follows the link: it hands the page to the system's browser.
The command is `open_docs`, and `ai-sdk-catalog:default` allows it.
It opens the pages under `https://sincekmori.github.io/ai-sdk-utils/` and refuses every other address, so the permission cannot be used to send the user anywhere else.

## License

[Apache-2.0](./LICENSE)
