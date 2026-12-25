// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type FetchFunction, fillEnv, modelCosts, splitAddress } from "ai-sdk-catalog";

import type { ProviderView } from "./providers.ts";
import type { RoleState } from "./roles.ts";
import { isOwn, trimmed } from "./vendors.ts";

// The models a role is offered. No vendor is asked for its list: a gateway has
// none to give, so the list comes from what is already here.
//
// 1. A provider whose config names its models offers those.
// 2. A provider at its vendor's own address offers the models of the price
//    table that comes with ai-sdk-catalog.
// 3. A server that speaks OpenAI's API at another address (Ollama, LM Studio)
//    is asked for its models, the one such request there is a common form of.
//
// A model in none of these is written into the config as JSON.

/** The models on offer, by provider. */
type Offered = Record<string, string[]>;

/** What asking the servers for their models came to, by provider: the models, or why there are none. */
type Listed = Record<string, { models: string[]; reason?: string }>;

/** Whether a provider's models are only known to the server itself. */
const isListed = (provider: ProviderView): boolean =>
	provider.models.length === 0 &&
	provider.vendor?.elsewhere?.listsModels === true &&
	!isOwn(provider.vendor, provider.baseURL);

/**
 * The models the price table has for a vendor, in the table's own order: it
 * holds the vendor's language models, the newest first.
 */
const pricedModels = (vendorId: string): string[] => Object.keys(modelCosts[vendorId] ?? {});

/**
 * The models a server that speaks OpenAI's API reports: `GET <baseURL>/models`.
 * This is how a local server says what it has.
 */
async function listModels(
	provider: ProviderView,
	found: Readonly<Record<string, string>>,
	fetch: FetchFunction,
): Promise<string[]> {
	const key = provider.keyName === undefined ? undefined : found[provider.keyName];
	// The address and the headers as the catalog would send them: a value they
	// name is put in, and one that is not there yet stops the request.
	const filled = fillEnv(
		{ baseURL: trimmed(provider.baseURL), headers: Object.fromEntries(provider.headers) },
		(name) => found[name],
		(name) => {
			throw new Error(`"${name}" has no value yet.`);
		},
	);
	const response = await fetch(`${filled.baseURL}/models`, {
		headers: {
			...filled.headers,
			...(key === undefined ? {} : { Authorization: `Bearer ${key}` }),
		},
		signal: AbortSignal.timeout(15_000),
	});
	if (!response.ok) {
		const said = await response.text();
		throw new Error(`${response.status} ${said.slice(0, 200)}`);
	}
	const { data = [] } = (await response.json()) as { data?: { id?: unknown }[] };
	return data
		.map(({ id }) => id)
		.filter((id) => typeof id === "string")
		.toSorted();
}

/** The models each provider offers, with the ones the roles already use. */
function offeredBy(
	providers: readonly ProviderView[],
	roles: readonly RoleState[],
	listed: Readonly<Listed>,
): Offered {
	const used = roles.flatMap(({ address }) => (address === undefined ? [] : [address]));
	return Object.fromEntries(
		providers.map((provider) => {
			const own = provider.models.length > 0 ? provider.models : pricedModels(provider.vendorId);
			const models = isListed(provider) ? (listed[provider.name]?.models ?? []) : own;
			// A model a role names is on offer even where no list has it: it was
			// written as JSON, and the field has to be able to show it.
			const named = used
				.map((address) => splitAddress(address))
				.filter((address) => address.provider === provider.name)
				.map((address) => address.model);
			return [provider.name, [...new Set([...models, ...named])]];
		}),
	);
}

export { isListed, type Listed, listModels, type Offered, offeredBy };
