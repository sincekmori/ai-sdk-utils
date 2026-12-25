// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { FetchFunction } from "ai-sdk-catalog";

import { isListed, type Listed, listModels } from "./models.ts";
import type { ProviderView } from "./providers.ts";
import { providerIn } from "./roles.ts";
import type { Verdict } from "./settings.ts";
import type { Snapshot } from "./snapshot.ts";
import { tableAt } from "./table.ts";
import { reasonOf, verify } from "./verify.ts";

// What a read of the config leaves to be asked of the outside: the servers
// for their models, and the roles' models for an answer. Each request is told
// by a stamp, a text of everything it depends on: it is sent again only when
// its stamp is another.

/** What asking the outside came to. */
interface Asked {
	/** What asking the servers for their models came to, by provider. */
	listed: Listed;
	/** What calling each role's model came to, by role. */
	verdicts: Record<string, Verdict>;
}

/** What the asking works with: whoever holds its results. */
interface Holder {
	/** The fetch to ask the servers with, as it is now. */
	fetch: () => FetchFunction;
	/** The results as they are held now. */
	now: () => Asked;
	/** Takes the results that changed. */
	put: (change: Partial<Asked>) => void;
}

/** Everything a request to a provider depends on, as one text. */
const providerStamp = (provider: ProviderView, snapshot: Snapshot): string =>
	JSON.stringify([
		tableAt(tableAt(snapshot.data, "providers"), provider.name),
		provider.keyNames.map((name) => snapshot.found[name]),
	]);

/**
 * Each role with what calling its model depends on: the role as the config
 * writes it (its address, and the settings it brings when it brings any), its
 * provider and that provider's keys. Empty for a role with nothing to call
 * yet: one that has no model of its own, or whose key is not there.
 *
 * Two roles that say the same thing have the same stamp, and one call answers
 * for both.
 */
const roleStamps = (snapshot: Snapshot): Map<string, string> => {
	const stated = tableAt(snapshot.data, "roles");
	return new Map(
		snapshot.roles.map(({ name, address }) => {
			const provider = snapshot.providers.find(
				(candidate) => address !== undefined && candidate.name === providerIn(address),
			);
			const callable = provider !== undefined && provider.missing.length === 0;
			const stamp = callable
				? JSON.stringify([stated[name], providerStamp(provider, snapshot)])
				: "";
			return [name, stamp];
		}),
	);
};

/**
 * Gives the function that asks, after a read, what the read leaves to ask. The
 * first read is what there was: it calls no model.
 */
function askingOf(holder: Holder): (snapshot: Snapshot) => Promise<void> {
	/** What each provider was last asked with. */
	const asked = new Map<string, string>();
	/** What calling a model came to, by the stamp of the role it was called for. */
	const answers = new Map<string, Promise<string | undefined>>();
	const last: { stamps?: Map<string, string> } = {};

	/** Asks each server that speaks OpenAI's API at its own address for its models. */
	const list = async (snapshot: Snapshot): Promise<void> => {
		const due = snapshot.providers
			.filter((provider) => isListed(provider))
			.filter((provider) => asked.get(provider.name) !== providerStamp(provider, snapshot));
		for (const provider of due) {
			asked.set(provider.name, providerStamp(provider, snapshot));
		}
		const fetch = holder.fetch();
		const results = await Promise.all(
			due.map(async (provider) => {
				try {
					return [provider.name, { models: await listModels(provider, snapshot.found, fetch) }];
				} catch (error) {
					return [provider.name, { models: [], reason: reasonOf(error) }];
				}
			}),
		);
		if (results.length > 0) {
			holder.put({
				listed: { ...holder.now().listed, ...(Object.fromEntries(results) as Listed) },
			});
		}
	};

	/** Calls a role's model. Only an answer is remembered: a model that gave none is called again the next time. */
	const ask = async (
		catalog: NonNullable<Snapshot["catalog"]>,
		role: string,
		stamp: string,
	): Promise<string | undefined> => {
		const reason = await verify(catalog, role);
		if (reason !== undefined) {
			answers.delete(stamp);
		}
		return reason;
	};

	/** Calls the model of each role whose model, provider or key changed. */
	const call = async (snapshot: Snapshot): Promise<void> => {
		const { catalog } = snapshot;
		const stamps = roleStamps(snapshot);
		const before = last.stamps;
		last.stamps = stamps;
		const due = [...stamps].filter(
			([name, stamp]) => before !== undefined && stamp !== "" && before.get(name) !== stamp,
		);
		const { verdicts } = holder.now();
		const kept = Object.entries(verdicts).filter(([name]) => stamps.get(name) !== "");
		if (
			catalog === undefined ||
			(due.length === 0 && kept.length === Object.keys(verdicts).length)
		) {
			return;
		}
		const calling = due.map(([name]) => [name, { pending: true }]);
		holder.put({ verdicts: Object.fromEntries([...kept, ...calling]) as Asked["verdicts"] });
		// A call no role stands behind any more is forgotten.
		const inUse = new Set(stamps.values());
		for (const stamp of [...answers.keys()].filter((known) => !inUse.has(known))) {
			answers.delete(stamp);
		}
		const results = await Promise.all(
			due.map(async ([name, stamp]) => {
				// Roles that say the same thing share one call, made now or before.
				const answer = answers.get(stamp) ?? ask(catalog, name, stamp);
				answers.set(stamp, answer);
				const reason = await answer;
				// A role changed again while its model was called has another call under way.
				return last.stamps?.get(name) === stamp ? [[name, { pending: false, reason }]] : [];
			}),
		);
		holder.put({
			verdicts: {
				...holder.now().verdicts,
				...(Object.fromEntries(results.flat()) as Asked["verdicts"]),
			},
		});
	};

	return async (snapshot): Promise<void> => {
		await Promise.all([list(snapshot), call(snapshot)]);
	};
}

export { type Asked, askingOf };
