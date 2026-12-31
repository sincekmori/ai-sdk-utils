// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { envNames } from "ai-sdk-catalog";

import { problemsOf, type ProviderDraft, type Refusal, writtenAs } from "./providers.ts";
import { withoutProvider, withProvider, withRole } from "./roles.ts";
import { type AppSpec, readText, type Snapshot } from "./snapshot.ts";
import { print, type Table } from "./table.ts";
import { reasonOf } from "./verify.ts";

// Every change the screen makes, as writes through the host. Whether a change
// is written is decided by its form alone: nothing here calls a model. A key is
// never written into the config: the config names it (`{env:NAME}`) and the
// value goes to the key store. A key the config stops naming leaves the key
// store with that write: nothing on the screen would show it any more, and
// nothing could remove it.

/** Why a change was not made. Nothing when it was. */
type Outcome = Promise<Refusal | undefined>;

interface Actions {
	/** Adds a provider, or changes the one that went by the name `previous`. */
	saveProvider(draft: ProviderDraft, previous?: string): Outcome;
	/** Takes a provider away, with the roles that pointed at it. */
	removeProvider(name: string): Outcome;
	/** Stores keys under their names. A value left empty changes nothing. */
	setKeys(values: Readonly<Record<string, string>>): Outcome;
	/** Points a role at a model, or leaves it to the default role's. */
	setRole(name: string, address?: string): Outcome;
	/**
	 * Replaces the config with a text, when the text is a config. `keys` are
	 * values to store with it: each is kept when the config names it.
	 */
	saveText(text: string, keys?: Readonly<Record<string, string>>): Outcome;
}

/** Why some work was not done, or nothing when it was. */
const refusalOf = async (work: () => Promise<void>): Outcome => {
	try {
		await work();
	} catch (error) {
		return { reason: reasonOf(error) };
	}
	return undefined;
};

/**
 * `after` runs once a change is over, whether or not it was written, and is
 * told whether the config file was: the screen then shows the file as it is.
 */
function actionsOf(
	app: AppSpec,
	snapshot: Snapshot,
	after: (written: boolean) => Promise<void>,
): Actions {
	/** A change that writes the config file. */
	const change = async (work: () => Promise<void>): Outcome => {
		const refusal = await refusalOf(work);
		await after(refusal === undefined);
		return refusal;
	};
	const store = async (keys: readonly (readonly [string, string])[]): Promise<void> => {
		await Promise.all(keys.map(([name, value]) => app.host.setKey(name, value)));
	};
	/** Saves a config as a text, then forgets the keys it no longer names. */
	const put = async (text: string, data: Table): Promise<void> => {
		await app.host.save(text);
		const named = new Set(envNames(data));
		// `found` has the names of the file as it was, each with its value.
		const dropped = Object.keys(snapshot.found).filter((name) => !named.has(name));
		await Promise.all(dropped.map((name) => app.host.setKey(name)));
	};
	const write = (data: Table): Promise<void> => put(print(data), data);
	return {
		saveProvider: (draft, previous): Outcome => {
			const typed = draft.apiKey.trim();
			const { name, entry, keyName, hasKey, taken } = writtenAs(draft, snapshot, previous);
			const refusal = problemsOf(draft, taken, hasKey);
			return refusal === undefined
				? change(async () => {
						// The key first: the config must not name a key that is not there.
						await store(typed === "" ? [] : [[keyName, typed]]);
						await write(withProvider(snapshot.data, { name, entry, previous }));
					})
				: Promise.resolve(refusal);
		},
		removeProvider: (name) => change(() => write(withoutProvider(snapshot.data, name))),
		setKeys: async (values): Outcome => {
			const typed = Object.entries(values)
				.map(([name, value]) => [name, value.trim()] as const)
				.filter(([, value]) => value !== "");
			const refusal = await refusalOf(() => store(typed));
			// The config file is as it was: only what it names has a value now.
			await after(false);
			return refusal;
		},
		setRole: (name, address) => change(() => write(withRole(snapshot.data, name, address))),
		saveText: (text, keys = {}): Outcome => {
			const { data, config, problem } = readText(text);
			const named = new Set(config === undefined ? [] : envNames(config));
			const typed = Object.entries(keys).filter(([name, value]) => named.has(name) && value !== "");
			return problem === undefined
				? change(async () => {
						await store(typed);
						await put(text, data);
					})
				: Promise.resolve({ reason: problem });
		},
	};
}

export { type Actions, actionsOf, type Outcome, refusalOf };
