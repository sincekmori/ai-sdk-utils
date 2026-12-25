// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { mergeConfigs } from "../src/index.ts";

describe("mergeConfigs", () => {
	const base = {
		providers: {
			acme: {
				baseURL: "https://gateway.example.com",
				headers: { "x-team": "docs" },
				models: { "gpt-6-astra": { settings: { stopSequences: ["a", "b"] } } },
			},
			openai: {},
		},
		roles: { fast: "openai:gpt-6-luna" },
	};

	it("merges tables key by key, so a later config adds to the ones before it", () => {
		const over = {
			providers: { acme: { headers: { "x-project": "blog" }, models: { "gpt-6-luna": {} } } },
			roles: { smart: "acme:gpt-6-astra" },
		};

		expect(mergeConfigs(base, over)).toStrictEqual({
			providers: {
				acme: {
					baseURL: "https://gateway.example.com",
					headers: { "x-team": "docs", "x-project": "blog" },
					models: { "gpt-6-astra": { settings: { stopSequences: ["a", "b"] } }, "gpt-6-luna": {} },
				},
				openai: {},
			},
			roles: { fast: "openai:gpt-6-luna", smart: "acme:gpt-6-astra" },
		});
	});

	it("replaces anything that is not a table with the later value, lists included", () => {
		const over = {
			providers: {
				acme: {
					baseURL: "https://other.example.com",
					models: { "gpt-6-astra": { settings: { stopSequences: ["c"] } } },
				},
			},
			roles: { fast: "acme:gpt-6-astra" },
		};
		const merged = mergeConfigs(base, over);

		expect(merged.providers.acme?.baseURL).toBe("https://other.example.com");
		expect(merged.providers.acme?.models?.["gpt-6-astra"]?.settings?.stopSequences).toStrictEqual([
			"c",
		]);
		expect(merged.roles?.fast).toBe("acme:gpt-6-astra");
	});

	it("lets each later layer win over all the ones before it", () => {
		const layers = [
			{ roles: { fast: "a:1" } },
			{ roles: { fast: "b:2" } },
			{ roles: { fast: "c:3" } },
		];

		expect(mergeConfigs(...layers).roles?.fast).toBe("c:3");
	});

	it("lets a later undefined say nothing, rather than erase", () => {
		const built = {
			providers: { acme: { baseURL: undefined, headers: undefined } },
			roles: undefined,
		};
		const merged = mergeConfigs(base, built);

		expect(merged.providers.acme?.baseURL).toBe("https://gateway.example.com");
		expect(merged.providers.acme?.headers).toStrictEqual({ "x-team": "docs" });
		expect(merged.roles).toStrictEqual({ fast: "openai:gpt-6-luna" });
	});

	it("changes none of the layers", () => {
		const before = structuredClone(base);

		mergeConfigs(base, { providers: { acme: { headers: { "x-project": "blog" } } } });

		expect(base).toStrictEqual(before);
	});

	it("keeps a key named __proto__ as plain data", () => {
		const hostile = JSON.parse('{ "roles": { "__proto__": { "polluted": "yes" } } }') as object;
		const { roles } = mergeConfigs({ roles: { fast: "a:1" } }, hostile) as { roles: object };

		expect(Object.keys(roles).toSorted()).toStrictEqual(["__proto__", "fast"]);
		expect(Reflect.get(roles, "polluted")).toBeUndefined();
	});

	it("gives an empty config for no layers", () => {
		expect(mergeConfigs()).toStrictEqual({});
	});
});
