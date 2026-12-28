// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { Catalog, FetchFunction } from "ai-sdk-catalog";

import { actionsOf } from "../src/actions.ts";
import {
	type Actions,
	blankDraft,
	type Host,
	memoryHost,
	type ProviderDraft,
	type ProviderView,
	readSnapshot,
	type RoleSpec,
	type Seed,
	type Snapshot,
} from "../src/index.ts";
import { print } from "../src/table.ts";

// An app on a config kept in memory, for the tests: what it shows now, and what it can do.

/** The roles of the tests' app, besides the default one. */
const roles: RoleSpec[] = [{ name: "analysis", label: "Analysis", required: false }];

interface Bench {
	host: Host;
	now: () => Snapshot;
	act: () => Actions;
	/** The config file as data. */
	file: () => unknown;
}

async function bench(seed: Seed = {}, host: Host = memoryHost(seed)): Promise<Bench> {
	const app = { host, roles };
	let snapshot = await readSnapshot(app);
	const reload = async (_written: boolean): Promise<void> => {
		snapshot = await readSnapshot(app);
	};
	return {
		host,
		now: () => snapshot,
		act: () => actionsOf(app, snapshot, reload),
		file: () => JSON.parse(snapshot.text) as unknown,
	};
}

/** What the form holds for a new provider of a vendor, with the vendor's own values. */
const draft = (change: Partial<ProviderDraft>): ProviderDraft => ({
	...blankDraft("openai", []),
	...change,
});

/** A config as the text of its file. */
const textOf = (config: object): string => print({ ...config });

/** The catalog of a snapshot whose config is valid. */
const catalogOf = (snapshot: Snapshot): Catalog => {
	if (snapshot.catalog === undefined) {
		throw new Error(`The config gave no catalog: ${snapshot.problem ?? ""}`);
	}
	return snapshot.catalog;
};

/** The first provider of a snapshot that has one. */
const firstProvider = (snapshot: Snapshot): ProviderView => {
	const [provider] = snapshot.providers;
	if (provider === undefined) {
		throw new Error("The config has no provider.");
	}
	return provider;
};

/** Where a request goes, whichever way fetch was told. */
const urlOf = (input: Parameters<FetchFunction>[0]): string => {
	if (typeof input === "string") {
		return input;
	}
	return input instanceof URL ? input.href : input.url;
};

/** One request the stand-in network got. */
interface Seen {
	url: string;
	authorization: string | undefined;
	body: Record<string, unknown>;
}

/** A network that takes one key, answers as a server that streams, and remembers what it was sent. */
const network = (key: string): { fetch: FetchFunction; seen: Seen[] } => {
	const seen: Seen[] = [];
	const fetch: FetchFunction = (input, init) => {
		const headers = new Headers(init?.headers);
		const authorization = headers.get("authorization") ?? undefined;
		const sent = typeof init?.body === "string" ? init.body : "{}";
		seen.push({
			url: urlOf(input),
			authorization,
			body: JSON.parse(sent) as Record<string, unknown>,
		});
		const accepted = authorization === `Bearer ${key}`;
		return Promise.resolve(
			accepted
				? new Response("data: {}\n\n", { headers: { "content-type": "text/event-stream" } })
				: Response.json(
						{ error: { message: "Incorrect API key provided.", type: "invalid_request_error" } },
						{ status: 401 },
					),
		);
	};
	return { fetch, seen };
};

export { bench, catalogOf, draft, firstProvider, network, roles, textOf, urlOf };
