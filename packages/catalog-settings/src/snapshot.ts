// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import {
	type Catalog,
	type Config,
	createCatalog,
	envNames,
	parseConfig,
	placesOf,
} from "ai-sdk-catalog";

import type { RoleSpec } from "./app.ts";
import type { Host } from "./host.ts";
import { providersOf, type ProviderView } from "./providers.ts";
import { rolesOf, type RoleState, withFallbacks } from "./roles.ts";
import { parse, type Table } from "./table.ts";
import { factories, vendors } from "./vendors.ts";

// Everything the config file says at one moment, read and checked: what the
// screen shows, and what an app needs to call a model. Nothing is kept that the
// file does not say, so a hand edit and a click cannot disagree.

/** What an app passes: where its file is reached, and what it uses models for. */
interface AppSpec {
	host: Host;
	/** What this app uses models for, besides the default role every app has. */
	roles?: readonly RoleSpec[];
}

interface Snapshot {
	/** Where the config file is, or will be made. */
	path: string;
	/** The file's text. */
	text: string;
	/** What the text holds. Empty when it cannot be read. */
	data: Table;
	/** Why the file is not a config this screen can work with, in the library's own words. */
	problem?: string;
	/** The values of the config's `{env:NAME}` names. */
	found: Record<string, string>;
	providers: ProviderView[];
	/** The default role, then the ones the app declares. */
	roles: RoleState[];
	/** The catalog the file describes: what the app calls models through. */
	catalog?: Catalog;
	/** Whether every role the app needs has a model and its key. */
	ready: boolean;
}

/** What stands against a config: the library's own complaints, then the vendors this screen does not have. */
const check = (data: Table): { config?: Config; problem?: string } => {
	// Roles may be written before any provider is.
	const { config, problem } = parseConfig({ providers: {}, ...data });
	if (config === undefined) {
		return { problem };
	}
	const unknown = placesOf(config).filter(({ vendor }) => vendors[vendor] === undefined);
	const offered = Object.keys(vendors).join(", ");
	return unknown.length === 0
		? { config }
		: {
				problem: unknown
					.map(
						({ path, vendor }) =>
							`✖ No vendor "${vendor}": this screen has ${offered}.\n  → at ${path.join(".")}`,
					)
					.join("\n"),
			};
};

/** A config's text, read. */
interface Read {
	/** What the text holds. Empty when it cannot be read. */
	data: Table;
	/** The config, when the text is one. */
	config?: Config;
	/** Why it is not one: that it cannot be read, or what stands against what it says. */
	problem?: string;
}

/** Reads a config's text and checks it: the one place that says whether a text is a config. */
function readText(text: string): Read {
	const { data, problem } = parse(text);
	return problem === undefined ? { data, ...check(data) } : { data, problem };
}

/** Whether the app can call every model it needs: each required role has a model, and its key is there. */
const isReady = (catalog: Catalog | undefined, roles: readonly RoleState[]): boolean =>
	catalog !== undefined &&
	roles
		.filter(({ required }) => required)
		.every(({ name }) => {
			try {
				// Asking for the model reads its key and builds the vendor's provider, and sends nothing.
				catalog.languageModel(name);
				return true;
			} catch {
				return false;
			}
		});

/** The snapshot of nothing: what the screen shows before the first read. */
const emptySnapshot: Snapshot = {
	path: "",
	text: "",
	data: {},
	found: {},
	providers: [],
	roles: [],
	ready: false,
};

/**
 * Reads the config file through the host and checks it with the library.
 *
 * This is also all an app needs in a window that has no settings screen:
 *
 * @example
 * ```ts
 * const { catalog, ready } = await readSnapshot({ host: tauriHost(), roles });
 * if (catalog !== undefined && ready) {
 *   streamText({ model: catalog("default"), prompt });
 * }
 * ```
 */
async function readSnapshot({ host, roles: specs = [] }: AppSpec): Promise<Snapshot> {
	const { path, text } = await host.load();
	const { data, config, problem } = readText(text);
	const names = config === undefined ? [] : envNames(config);
	// A config that names no key has nothing to look up.
	const found = names.length === 0 ? {} : await host.lookup(names);
	const catalog =
		config === undefined
			? undefined
			: createCatalog(withFallbacks(config, specs), {
					vendors: factories,
					env: (name) => found[name],
					fetch: host.fetch,
				});
	const roles = rolesOf(data, specs);
	return {
		path,
		text,
		data,
		problem,
		found,
		providers: providersOf(data, found),
		roles,
		catalog,
		ready: isReady(catalog, roles),
	};
}

export { type AppSpec, emptySnapshot, readSnapshot, readText, type Snapshot };
