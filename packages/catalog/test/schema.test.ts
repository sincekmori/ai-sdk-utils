// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import buildConfigJsonSchema from "../scripts/generate-schema.ts";
import { type Config, ConfigSchema, createCatalog } from "../src/index.ts";

// What a config may and may not say. `issues` gives each problem as
// "path: message", so a test names exactly the one it is about.

const issues = (config: unknown): string[] =>
	(ConfigSchema.safeParse(config).error?.issues ?? []).map(
		(issue) => `${issue.path.join(".")}: ${issue.message}`,
	);

const gateway = { baseURL: "https://gateway.example.com", path: "openai/{model}" };

const undecided = (model: string): string =>
	`Provider "acme": several routes could serve "${model}": list it under "models" with its "route" (google, openai).`;

const readExample = (name: string): Promise<string> =>
	readFile(`./examples/ai-sdk-catalog.${name}`, "utf8");

describe("a config", () => {
	it("needs nothing but providers", () => {
		expect(issues({ providers: { openai: {} } })).toStrictEqual([]);
	});

	it("is refused for a key it does not know, wherever that is", () => {
		expect(issues({ providers: { openai: { apiKy: "typo" } }, rols: {} })).toStrictEqual([
			'providers.openai: Unrecognized key: "apiKy"',
			': Unrecognized key: "rols"',
		]);
		expect(
			issues({ providers: { openai: { models: { "gpt-6-astra": { temperature: 1 } } } } }),
		).toStrictEqual(['providers.openai.models.gpt-6-astra: Unrecognized key: "temperature"']);
	});

	it("has no colon in the name of a provider, a route or a role", () => {
		const config = {
			providers: { "a:b": {}, acme: { ...gateway, routes: { "c:d": {} } } },
			roles: { "e:f": "acme:gpt-6-astra" },
		};

		expect(issues(config)).toStrictEqual([
			'providers.a:b: A name must not contain ":".',
			'providers.acme.routes.c:d: A name must not contain ":".',
			'roles.e:f: A name must not contain ":".',
		]);
	});

	it("points each role at a provider:model, as text or as the model of a table", () => {
		const roles = { fast: "gpt-6-astra", empty: "openai:", review: { model: "gpt-6-astra" } };

		expect(issues({ providers: { openai: {} }, roles })).toStrictEqual([
			'roles.fast: expected "provider:model"',
			'roles.empty: expected "provider:model"',
			'roles.review.model: expected "provider:model"',
		]);
	});

	it("says what is wrong with a role that is neither", () => {
		const roles = {
			number: 5,
			noModel: { settings: { temperature: 0 } },
			wrongInside: { model: "openai:gpt-6-astra", settings: { temperature: "cold" } },
			typo: { model: "openai:gpt-6-astra", setings: {} },
		};

		expect(issues({ providers: { openai: {} }, roles })).toStrictEqual([
			'roles.number: expected "provider:model", or a table with "model"',
			"roles.noModel: model: Invalid input: expected string, received undefined",
			"roles.wrongInside: settings.temperature: Invalid input: expected number, received string",
			'roles.typo: Unrecognized key: "setings"',
		]);
	});

	it("refuses a price no model could have", () => {
		const cost = { input: 1200, output: -1 };

		expect(issues({ providers: { openai: { models: { m: { cost } } } } })).toStrictEqual([
			"providers.openai.models.m.cost.input: unrealistically large — prices are USD per 1 MILLION tokens",
			"providers.openai.models.m.cost.output: Too small: expected number to be >=0",
		]);
	});
});

describe("what a config refers to", () => {
	it("must be there: a role's provider, a model's route", () => {
		const config = {
			providers: { acme: { ...gateway, routes: { openai: {} }, models: { m: { route: "gpt" } } } },
			roles: { fast: "mistral:mistral-large", review: { model: "cohere:command" } },
		};

		expect(issues(config)).toStrictEqual([
			'providers.acme.models.m: Provider "acme": "m" names the route "gpt", which is not under "routes".',
			'roles.fast: No provider "mistral" for "mistral:mistral-large".',
			'roles.review.model: No provider "cohere" for "cohere:command".',
		]);
	});

	it("must say which route serves a model when there are several", () => {
		const routes = {
			google: { path: "google/{model}:{method}" },
			openai: { path: "openai/{model}" },
		};
		const config = {
			providers: { acme: { baseURL: gateway.baseURL, routes, models: { listed: {} } } },
			roles: { fast: "acme:unlisted", smart: "acme:listed" },
		};

		// Once each, where it is written: the listed model answers for itself, so
		// the role that points at it (`smart`) does not repeat it.
		expect(issues(config)).toStrictEqual([
			`providers.acme.models.listed: ${undecided("listed")}`,
			`roles.fast: ${undecided("unlisted")}`,
		]);
	});

	it("has a slug only where there is a path for it", () => {
		const config = { providers: { openai: { models: { "gpt-6-astra": { slug: "astra" } } } } };

		expect(issues(config)).toStrictEqual([
			'providers.openai.models.gpt-6-astra: "slug" is the model\'s name in a "path", but its route has none.',
		]);
	});
});

describe("each place a config describes", () => {
	const layout = { path: "openai/{model}", query: { "api-version": "2026-01-01" } };

	it("needs a base URL for a gateway layout, whether or not a model points there", () => {
		const config = {
			providers: {
				bare: { vendor: "openai", ...layout },
				onProvider: { baseURL: gateway.baseURL, routes: { openai: layout } },
				onRoute: { routes: { openai: { ...layout, baseURL: gateway.baseURL }, google: layout } },
			},
		};

		expect(issues(config)).toStrictEqual([
			'providers.bare: "path", "query" describe a gateway, so a "baseURL" is needed.',
			'providers.onRoute.routes.google: "path", "query" describe a gateway, so a "baseURL" is needed.',
		]);
	});

	it("has a layout `route` takes, checked before any model is asked for", () => {
		const config = {
			providers: {
				typo: { vendor: "google", baseURL: gateway.baseURL, path: "google/{modle}:{method}" },
				renamed: {
					vendor: "google",
					baseURL: gateway.baseURL,
					methods: { streamGenerateContent: "customStreamGenerateContent" },
				},
			},
		};

		expect(issues(config)).toStrictEqual([
			'providers.typo: Unknown placeholder "{modle}" in path "google/{modle}:{method}": only "{model}" and "{method}" are filled in.',
			'providers.renamed: "methods" renames the "{method}" of the path, but "" has none.',
		]);
	});

	it("keeps out of `options` what has a field of its own", () => {
		const options = { baseURL: "https://elsewhere.example.com", apiKey: "k", organization: "org" };

		expect(issues({ providers: { openai: { options } } })).toStrictEqual([
			'providers.openai.options: "baseURL", "apiKey" cannot be an option: it is a field of its own.',
		]);
	});

	it("reports such an option where it is written, once, however many routes take it over", () => {
		const acme = { ...gateway, options: { fetch: "mine" }, routes: { google: {}, openai: {} } };

		expect(issues({ providers: { acme } })).toStrictEqual([
			'providers.acme.options: "fetch" cannot be an option: it is a field of its own.',
		]);
	});
});

describe("the shipped examples", () => {
	it.each(["minimal.json", "standard.json", "advanced.json"])(
		"%s is a valid config",
		async (name) => {
			const config = JSON.parse(await readExample(name)) as Config;
			const ai = createCatalog(config, { vendors: {} });

			expect(ai.describe("chat").model).toBeTypeOf("string");
		},
	);
});

describe("the shipped schema.json", () => {
	it("is in sync with the Zod schema", async () => {
		// Guards the committed (and published) schema.json against drifting from
		// src/schema.ts; regenerate with `pnpm generate-schema && pnpm format`.
		const committed: unknown = JSON.parse(await readFile("./schema.json", "utf8"));

		expect(committed).toStrictEqual(buildConfigJsonSchema());
	});
});
