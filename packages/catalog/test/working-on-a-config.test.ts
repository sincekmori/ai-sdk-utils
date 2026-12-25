// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import {
	type Config,
	createCatalog,
	envNameOf,
	envRef,
	fillEnv,
	parseConfig,
	placesOf,
	splitAddress,
} from "../src/index.ts";

// What a program that edits configs reads one with: the catalog's own rules,
// without a catalog.

describe("parseConfig", () => {
	it("gives the config when the data is one", () => {
		const data = { providers: { openai: { apiKey: "{env:OPENAI_API_KEY}" } } };

		expect(parseConfig(data)).toStrictEqual({ config: data });
	});

	it("gives what stands against the data in the words createCatalog throws", () => {
		const data: object = { providers: { acme: { baseUrl: "https://acme.example/v1" } } };

		const { config, problem = "" } = parseConfig(data);
		const thrown = (): unknown => createCatalog(data as Config, { vendors: {} });

		expect(config).toBeUndefined();
		expect(problem).toContain("at providers.acme");
		expect(thrown).toThrow(problem);
	});
});

describe("placesOf", () => {
	it("gives a provider as one place, and a provider with routes as one place a route", () => {
		const places = placesOf({
			providers: {
				openai: { apiKey: "{env:OPENAI_API_KEY}" },
				local: { vendor: "openai", baseURL: "http://localhost:11434/v1" },
				acme: {
					baseURL: "https://acme.example",
					apiKey: "{env:ACME_API_KEY}",
					models: { "gpt-6-astra": { route: "openai" } },
					routes: {
						openai: { path: "openai/{model}" },
						gemini: { vendor: "google", path: "google/{model}", apiKey: "{env:ACME_GOOGLE_KEY}" },
					},
				},
			},
		});

		expect(places.map(({ path, vendor }) => [path.join("."), vendor])).toStrictEqual([
			["providers.openai", "openai"],
			["providers.local", "openai"],
			["providers.acme.routes.openai", "openai"],
			["providers.acme.routes.gemini", "google"],
		]);
		expect(places[3]).toMatchObject({
			provider: "acme",
			route: "gemini",
			fields: {
				baseURL: "https://acme.example",
				path: "google/{model}",
				apiKey: "{env:ACME_GOOGLE_KEY}",
			},
		});
	});

	it("passes over what is not a table, in data that is no config yet", () => {
		const places = placesOf({
			providers: { openai: "soon", acme: { routes: { a: 1 } } },
		} as object);

		expect(places.map(({ path }) => path.join("."))).toStrictEqual(["providers.acme"]);
	});
});

describe("splitAddress", () => {
	it("splits at the first colon, so a model id may hold more", () => {
		expect(splitAddress("ollama:gemma4:e4b")).toStrictEqual({
			provider: "ollama",
			model: "gemma4:e4b",
		});
		expect(splitAddress("chat")).toStrictEqual({ provider: "chat", model: "" });
	});
});

describe("references to values from outside", () => {
	it("writes a name as a reference, and reads it back from a text that is one and nothing else", () => {
		expect(envRef("OPENAI_API_KEY")).toBe("{env:OPENAI_API_KEY}");
		expect(envNameOf(envRef("OPENAI_API_KEY"))).toBe("OPENAI_API_KEY");
		expect(envNameOf("Bearer {env:ACME_KEY}")).toBeUndefined();
		expect(envNameOf("{env:A}{env:B}")).toBeUndefined();
		expect(envNameOf("sk-plain")).toBeUndefined();
	});

	it("fills every reference in the strings of a value, and asks for the ones with no value", () => {
		const values: Record<string, string> = { HOST: "acme.example", KEY: "secret" };
		const stated = {
			baseURL: "https://{env:HOST}/v1",
			headers: { Authorization: "Bearer {env:KEY}", "x-team": "{env:TEAM}" },
			retries: 2,
		};

		const filled = fillEnv(
			stated,
			(name) => values[name],
			(name) => `<${name}>`,
		);

		expect(filled).toStrictEqual({
			baseURL: "https://acme.example/v1",
			headers: { Authorization: "Bearer secret", "x-team": "<TEAM>" },
			retries: 2,
		});
	});
});
