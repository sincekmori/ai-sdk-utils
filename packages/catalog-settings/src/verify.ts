// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { APICallError } from "ai";
import type { Catalog } from "ai-sdk-catalog";
import { ping } from "ai-sdk-ping";

// Whether a key, an address and a model's name are right shows in one way
// only: by calling the model. So what is checked is a role, the one thing that
// names a model, and never a provider by itself.

/** How long a model is waited for, in milliseconds. */
const patience = 60_000;

/** Why something failed, as a sentence. A Tauri command rejects with plain text, not an Error. */
const reasonOf = (error: unknown): string => {
	if (APICallError.isInstance(error)) {
		return `${error.statusCode ?? ""} ${error.message}`.trim().slice(0, 300);
	}
	return error instanceof Error ? error.message : String(error);
};

/**
 * Calls the model behind a role or an address once, the way the app will, and
 * gives the reason it did not answer. Nothing when it did. The request is the
 * smallest there is, and is stopped as soon as the provider takes it, or when
 * the provider has said nothing for a minute.
 */
async function verify(catalog: Catalog, id: string): Promise<string | undefined> {
	try {
		const model = catalog.languageModel(id);
		const result = await ping(model, { abortSignal: AbortSignal.timeout(patience) });
		if (result.success) {
			return undefined;
		}
		const late = result.error instanceof Error && result.error.name === "TimeoutError";
		return late ? `No answer in ${patience / 1000} seconds.` : reasonOf(result.error);
	} catch (error) {
		// What stands in the way before anything is sent: a key that is not there.
		return reasonOf(error);
	}
}

export { reasonOf, verify };
