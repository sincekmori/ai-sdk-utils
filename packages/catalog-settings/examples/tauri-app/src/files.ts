import { fetch } from "@tauri-apps/plugin-http";
import { type Host, memoryHost } from "ai-sdk-catalog-settings";
import { tauriHost } from "ai-sdk-catalog-settings/tauri";

import { scenarios } from "./scenarios.ts";

/** Whether the page is in the Tauri window. */
const inTauri = "__TAURI_INTERNALS__" in globalThis;

/**
 * Where the example's config is. In the Tauri window it is a real file,
 * reached through the plugin, and requests leave from Rust (the HTTP plugin's
 * `fetch`), so the stand-in server is not asked whether it allows a page. In a
 * browser there is no plugin, and the same screen runs on a config kept in
 * memory.
 */
const filesFor = (scenario: string): Host =>
	inTauri ? tauriHost({ fetch }) : memoryHost(scenarios[scenario]);

export { filesFor, inTauri };
