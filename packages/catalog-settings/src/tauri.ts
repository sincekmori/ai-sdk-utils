// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { invoke } from "@tauri-apps/api/core";
import type { FetchFunction } from "ai-sdk-catalog";

import type { Host } from "./host.ts";

/** The name the Tauri plugin registers its commands under. */
const pluginName = "ai-sdk-catalog";

const call = <T>(command: string, args?: Record<string, unknown>): Promise<T> =>
	invoke<T>(`plugin:${pluginName}|${command}`, args);

/** What an app chooses about its Tauri host. */
interface TauriHostOptions {
	/**
	 * The fetch requests are sent with. Default: the webview's own, so a request
	 * leaves as it does from a page and the endpoint has to allow it (CORS).
	 * The `fetch` of `@tauri-apps/plugin-http` sends them from Rust instead,
	 * where no endpoint is asked whether it allows a page.
	 */
	fetch?: FetchFunction;
}

/**
 * The host of a Tauri app: the config file, the keys and the user's browser
 * through the `ai-sdk-catalog` plugin (the crate `tauri-plugin-ai-sdk-catalog`).
 *
 * The app registers the plugin and allows `"ai-sdk-catalog:default"` in a
 * capability file, for every window that reads the config: the one with the
 * settings screen, and each one that calls a model.
 *
 * @example
 * ```ts
 * import { fetch } from "@tauri-apps/plugin-http";
 *
 * const host = tauriHost(); // requests leave from the webview
 * const viaRust = tauriHost({ fetch }); // requests leave from Rust
 * ```
 */
const tauriHost = ({ fetch }: TauriHostOptions = {}): Host => ({
	load: () => call("load"),
	save: (text) => call("save", { text }),
	lookup: (names) => call("lookup", { names }),
	// A value left out reaches the command as no value: that is "remove it".
	setKey: (name, value) => call("set_key", { name, value }),
	fetch,
	// The plugin opens the pages of the documentation, and refuses every other address.
	open: (url) => call("open_docs", { url }),
});

export { pluginName, tauriHost, type TauriHostOptions };
