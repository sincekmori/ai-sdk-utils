import { invoke } from "@tauri-apps/api/core";
import type { Host } from "ai-sdk-catalog-settings";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { standInKey } from "../mock/place.ts";
import { App } from "./app.tsx";
import { type Line, runChecks } from "./checks.ts";
import { filesFor, inTauri } from "./files.ts";
import { Review } from "./review.tsx";
import { standInHost } from "./stand-in.ts";

/** How the Tauri side was started (src-tauri/src/main.rs). */
interface Mode {
	/** Requests go to the vendors' real endpoints, and files to their real places. */
	real: boolean;
	/** Nobody is at the screen: run the checks, report, and quit. */
	selfCheck: boolean;
}

const query = new URLSearchParams(globalThis.location.search);
const scenario = query.get("scenario") ?? "empty";
const mode: Mode = inTauri
	? await invoke<Mode>("mode")
	: { real: query.has("real"), selfCheck: false };

const files = filesFor(scenario);
// Unless asked for the real thing, what is meant for a vendor's own endpoint
// goes to the stand-in server on this machine.
const host: Host = mode.real ? files : standInHost(files);

const where = inTauri
	? "Tauri: the config file through the plugin"
	: "Browser: the config in memory";
const about = `${where} · ${mode.real ? "real endpoints" : `stand-in endpoints (key: ${standInKey})`}`;

if (mode.selfCheck) {
	let lines: Line[] = [];
	try {
		lines = await runChecks(host, async (line) => {
			await invoke("self_check_line", { line });
		});
	} catch (error) {
		lines = [{ ok: false, text: `the checks could not run: ${String(error)}` }];
	}
	await invoke("self_check_done", { lines });
} else {
	const root = document.querySelector("#root");
	if (root instanceof HTMLElement) {
		// `?review` in a browser: every scenario on one page, each on a config of its own.
		const page =
			!inTauri && query.has("review") ? (
				<Review />
			) : (
				<App host={host} about={about} scenario={inTauri ? undefined : scenario} />
			);
		createRoot(root).render(<StrictMode>{page}</StrictMode>);
	}
}
