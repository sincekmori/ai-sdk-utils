// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { Host } from "./host.ts";

/** What a memory host starts with. */
interface Seed {
	/** The config file's text. Left out, there is no file yet. */
	text?: string;
	/** The keys already stored, by name. */
	keys?: Readonly<Record<string, string>>;
	/** The environment variables, by name. They win over a stored key. */
	env?: Readonly<Record<string, string>>;
	/** What storing a key is refused with: a key store that says no, such as a keychain that stays locked. */
	keyRefusal?: string;
}

/**
 * A host that keeps everything in memory: for a page outside Tauri, a preview
 * in a browser, and tests. It behaves like the Tauri plugin.
 */
function memoryHost(seed: Seed = {}): Host {
	let text = seed.text ?? "";
	const keys = new Map(Object.entries(seed.keys ?? {}));
	const env = new Map(Object.entries(seed.env ?? {}));
	return {
		load: () => Promise.resolve({ path: "ai-sdk-catalog.json", text }),
		save: (next): Promise<void> => {
			text = next;
			return Promise.resolve();
		},
		lookup: (names): Promise<Record<string, string>> => {
			const found = names.flatMap((name) => {
				const value = env.get(name) ?? keys.get(name);
				return value === undefined ? [] : [[name, value] as const];
			});
			return Promise.resolve(Object.fromEntries(found));
		},
		setKey: (name, value): Promise<void> => {
			if (seed.keyRefusal !== undefined) {
				return Promise.reject(new Error(seed.keyRefusal));
			}
			if (value === undefined) {
				keys.delete(name);
			} else {
				keys.set(name, value);
			}
			return Promise.resolve();
		},
	};
}

export { memoryHost, type Seed };
