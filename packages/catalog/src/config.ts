// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { isRecord } from "@ai-sdk/provider-utils";
import * as z from "zod";

import { envFields, envReference } from "./env.ts";
import { layoutProblem } from "./route.ts";
import {
	type ConfigShape,
	ConfigShapeSchema,
	type Model,
	type ModelKey,
	ModelKeySchema,
	type Provider,
	type Route,
	spelledOut,
} from "./schema.ts";
import { defined, mapStrings, merge, own } from "./tables.ts";

// What a config means beyond its shape (schema.ts): the checks that reach from
// one part of it to another, the way from an address to what serves it, the
// models it names, and the rule for putting configs on top of each other.

/** The route that serves a model, with the provider's own fields filled in. */
interface ServingRoute {
	/** The route's name under `routes`; undefined when the provider itself is the route. */
	name: string | undefined;
	fields: Route;
	/** What the config says about the model, when it lists it. */
	model: Model | undefined;
}

/** What an address leads to. */
interface Served extends ServingRoute {
	providerId: string;
	modelId: string;
	provider: Provider;
}

/**
 * A provider taken apart: the fields that describe one place, its routes, and
 * its models. A route takes over the provider's fields and overrides the ones
 * it states (the same rule as layering files), so each route here is a whole
 * place.
 */
function partsOf(provider: Provider): {
	fields: Route;
	routes: Record<string, Route>;
	models: Record<string, Model>;
} {
	const { routes = {}, models = {}, settings: _settings, ...fields } = provider;
	const places = Object.entries(routes).map(([name, stated]) => [name, merge(fields, stated)]);
	return { fields, routes: Object.fromEntries(places) as Record<string, Route>, models };
}

/**
 * Finds the route that serves a model of a provider. When the config does not
 * say (an unknown route, or several routes and no `route` on the model), the
 * result is the reason instead, as a sentence.
 */
function routeOf(providerId: string, provider: Provider, modelId: string): ServingRoute | string {
	const { fields, routes, models } = partsOf(provider);
	const model = own(models, modelId);
	const names = Object.keys(routes);
	const name = model?.route ?? (names.length === 1 ? names[0] : undefined);
	if (name === undefined) {
		return names.length > 1
			? `Provider "${providerId}": several routes could serve "${modelId}": list it under "models" with its "route" (${names.join(", ")}).`
			: { name, fields, model };
	}
	const place = own(routes, name);
	return place === undefined
		? `Provider "${providerId}": "${modelId}" names the route "${name}", which is not under "routes".`
		: { name, fields: place, model };
}

/**
 * An address taken apart: `"provider:model"` is split at its first `:`, so a
 * model id may hold more (`"ollama:gemma4:e4b"`).
 */
function splitAddress(address: string): { provider: string; model: string } {
	const at = address.indexOf(":");
	return at === -1
		? { provider: address, model: "" }
		: { provider: address.slice(0, at), model: address.slice(at + 1) };
}

/**
 * Follows an address to the provider and the route that serves the model.
 * When it leads nowhere, the result is the reason instead, as a sentence.
 */
function follow(providers: Readonly<Record<string, Provider>>, key: string): Served | string {
	const { provider: providerId, model: modelId } = splitAddress(key);
	const provider = own(providers, providerId);
	if (provider === undefined) {
		return `No provider "${providerId}" for "${key}".`;
	}
	const serving = routeOf(providerId, provider, modelId);
	return typeof serving === "string" ? serving : { providerId, modelId, provider, ...serving };
}

/** The addresses of the models a config lists under `models`. */
function listedModels(config: ConfigShape): string[] {
	return Object.entries(config.providers).flatMap(([providerId, { models = {} }]) =>
		Object.keys(models).map((modelId) => `${providerId}:${modelId}`),
	);
}

/**
 * The addresses of the models a config names: the ones listed under `models`,
 * then the ones only a role points at.
 */
function namedModels(config: ConfigShape): ModelKey[] {
	const pointedAt = Object.values(config.roles ?? {}).map((role) => spelledOut(role).model);
	return [...new Set([...listedModels(config), ...pointedAt])] as ModelKey[];
}

/** The checks that need more than one field: they follow references through the config. */
function checkReferences(config: ConfigShape, ctx: z.core.$RefinementCtx<ConfigShape>): void {
	const report = (path: PropertyKey[], message: string): void => {
		ctx.addIssue({ code: "custom", message, path });
	};
	// ":" separates provider and model in an address, so no name holds one.
	const named = (path: PropertyKey[], name: string): void => {
		if (name.includes(":")) {
			report([...path, name], 'A name must not contain ":".');
		}
	};
	// One place a vendor is reached at. Checked here, for every place the config
	// describes, so that a mistake does not wait for a model to be asked for.
	const placed = (path: PropertyKey[], fields: Route): void => {
		const { baseURL, path: layout, methods, query } = fields;
		const stated = Object.keys(defined({ path: layout, methods, query }));
		const names = stated.map((key) => `"${key}"`).join(", ");
		// The layout's own rules are `route()`'s: asked for rather than repeated.
		const problem =
			baseURL === undefined && stated.length > 0
				? `${names} describe a gateway, so a "baseURL" is needed.`
				: layoutProblem(layout, methods);
		if (problem !== undefined) {
			report(path, problem);
		}
	};
	// What a listed model leads to: reported when it leads nowhere.
	const served = (path: PropertyKey[], found: ServingRoute | string): void => {
		if (typeof found === "string") {
			report(path, found);
		} else if (found.model?.slug !== undefined && found.fields.path === undefined) {
			report(path, `"slug" is the model's name in a "path", but its route has none.`);
		}
	};
	for (const [providerId, provider] of Object.entries(config.providers)) {
		const { fields, routes, models } = partsOf(provider);
		named(["providers"], providerId);
		if (Object.keys(routes).length === 0) {
			placed(["providers", providerId], fields);
		}
		for (const [name, place] of Object.entries(routes)) {
			named(["providers", providerId, "routes"], name);
			placed(["providers", providerId, "routes", name], place);
		}
		for (const modelId of Object.keys(models)) {
			const found = routeOf(providerId, provider, modelId);
			served(["providers", providerId, "models", modelId], found);
		}
	}
	// A mistake is reported once, where it is written: a role answers for an
	// address that leads nowhere, and a model the config lists answers for
	// itself above. What is no address at all is reported by its own schema.
	const listed = new Set(listedModels(config));
	for (const [name, role] of Object.entries(config.roles ?? {})) {
		named(["roles"], name);
		const { model: key, at } = spelledOut(role);
		if (ModelKeySchema.safeParse(key).success && !listed.has(key)) {
			const found = follow(config.providers, key);
			if (typeof found === "string") {
				report(["roles", name, ...at], found);
			}
		}
	}
}

/** The config: its shape, and the references in it that must lead somewhere. */
export const ConfigSchema = ConfigShapeSchema.superRefine(checkReferences);
export type Config = z.infer<typeof ConfigSchema>;

/**
 * Checks data against the config's schema. What stands against it comes back
 * as the text `createCatalog` throws: one complaint a line, each with its place
 * in the config.
 *
 * @example
 * ```ts
 * const checked = parseConfig(JSON.parse(text));
 * if (checked.config === undefined) {
 *   show(checked.problem);
 * }
 * ```
 */
export function parseConfig(
	data: unknown,
): { config: Config; problem?: undefined } | { config?: undefined; problem: string } {
	const parsed = ConfigSchema.safeParse(data);
	// ZodError#message is a raw JSON dump; prettifyError renders each issue
	// with its path in a single readable block.
	return parsed.success ? { config: parsed.data } : { problem: z.prettifyError(parsed.error) };
}

/** One place a config reaches a vendor at: a provider, or each route of a provider that has routes. */
export interface Place {
	/** Where it is written: `["providers", "acme"]`, or `["providers", "acme", "routes", "openai"]`. */
	path: string[];
	provider: string;
	/** The route's name. Undefined when the provider itself is the place. */
	route?: string;
	/** The vendor that speaks to it: what it states, else the route's name, else the provider's. */
	vendor: string;
	/** Its fields, with the provider's own filled in under a route's. */
	fields: Route;
}

/**
 * The places a config describes, in the order it writes them. The config need
 * not be valid yet: what is not a table is passed over.
 */
export function placesOf(config: Partial<Config>): Place[] {
	const providers = isRecord(config.providers) ? Object.entries(config.providers) : [];
	return providers.flatMap(([provider, stated]): Place[] => {
		if (!isRecord(stated)) {
			return [];
		}
		const { routes: under, models: _models, settings: _settings, ...direct } = stated;
		const routes = isRecord(under) ? Object.entries(under).filter(([, to]) => isRecord(to)) : [];
		const whole = (path: string[], fields: Route, route?: string): Place => ({
			path,
			provider,
			route,
			vendor: fields.vendor ?? route ?? provider,
			fields,
		});
		return routes.length === 0
			? [whole(["providers", provider], direct)]
			: routes.map(([name, to]) =>
					whole(["providers", provider, "routes", name], merge(direct, to) as Route, name),
				);
	});
}

/**
 * Puts configs on top of each other, each one over the ones before it: tables
 * are merged key by key, and anything else is replaced by the later value.
 *
 * A layer may be partial (only `roles`, say), and the result is not validated
 * here: `createCatalog` does that.
 *
 * @example
 * ```ts
 * const config = mergeConfigs(base, { roles: { fast: "openai:gpt-6-luna" } });
 * ```
 */
export function mergeConfigs(...layers: readonly object[]): Config {
	let merged: unknown = {};
	for (const layer of layers) {
		merged = merge(merged, layer);
	}
	return merged as Config;
}

/**
 * The names a config asks for as `{env:NAME}`, each once, in the order they are
 * written.
 *
 * A program whose lookup cannot answer at once (a desktop app that keeps keys
 * in the system keychain) fetches these values first and then hands
 * `createCatalog` a lookup over them. The config need not be valid yet: what is
 * not a provider is passed over.
 *
 * @example
 * ```ts
 * const values = await keychain.getAll(envNames(config));
 * const ai = createCatalog(config, { vendors, env: (name) => values[name] });
 * ```
 */
export function envNames(config: Partial<Config>): string[] {
	const names = new Set<string>();
	const note = (text: string): string => {
		for (const { groups } of text.matchAll(envReference)) {
			names.add(groups?.name ?? "");
		}
		return text;
	};
	// What is written, in the order it is written: a provider's own fields, then
	// each route's, whether or not a route says the same field again.
	const providers = isRecord(config.providers) ? Object.values(config.providers) : [];
	for (const provider of providers.filter((stated) => isRecord(stated))) {
		const routes = isRecord(provider.routes) ? Object.values(provider.routes) : [];
		for (const place of [provider, ...routes.filter((stated) => isRecord(stated))]) {
			mapStrings(
				envFields.map((field) => place[field]),
				note,
			);
		}
	}
	return [...names];
}

export { follow, namedModels, splitAddress };
