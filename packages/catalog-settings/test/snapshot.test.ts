// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { bench, textOf } from "./bench.ts";

const providers = {
	openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" },
	acme: {
		vendor: "openai",
		baseURL: "https://gateway.example.test/v1",
		apiKey: "{env:ACME_API_KEY}",
		api: "chat",
		models: { "fast-model": {}, "smart-model": {} },
	},
};

describe("reading the config", () => {
	it("starts with nothing: no provider, the app's roles unset, not ready", async () => {
		const { now } = await bench();

		expect(now().providers).toStrictEqual([]);
		expect(now().roles).toStrictEqual([
			{ name: "default", label: undefined, required: true, address: undefined },
			{ name: "analysis", label: "Analysis", required: false, address: undefined },
		]);
		expect(now().ready).toBe(false);
		expect(now().problem).toBeUndefined();
	});

	it("shows a provider the form wrote whole, and one that says more by its keys alone", async () => {
		const { now } = await bench({
			text: textOf({ providers }),
			keys: { OPENAI_API_KEY: "sk-secret" },
		});

		expect(now().providers).toMatchObject([
			{ name: "openai", vendorId: "openai", simple: true, keyName: "OPENAI_API_KEY", missing: [] },
			{
				name: "acme",
				simple: false,
				keyName: "ACME_API_KEY",
				missing: ["ACME_API_KEY"],
				models: ["fast-model", "smart-model"],
			},
		]);
	});

	it("is ready once the default role has a model and its key", async () => {
		const text = textOf({ providers, roles: { default: "acme:fast-model" } });
		const keyless = await bench({ text });
		const keyed = await bench({ text, env: { ACME_API_KEY: "from the environment" } });

		expect(keyless.now().ready).toBe(false);
		expect(keyed.now().ready).toBe(true);
	});

	it("serves a role the user left alone with the default role's model", async () => {
		const { now } = await bench({
			text: textOf({ providers, roles: { default: "openai:gpt-6-luna" } }),
			keys: { OPENAI_API_KEY: "sk-secret" },
		});

		const described = now().catalog?.describe("analysis");

		expect(described?.key).toBe("openai:gpt-6-luna");
		expect(now().roles[1]?.address).toBeUndefined();
	});

	it("says what stands against a file it cannot work with", async () => {
		const broken = await bench({ text: '{ "providers": {' });
		const wrong = await bench({ text: textOf({ providers: { openai: { apikey: "x" } } }) });

		expect(broken.now().problem).toMatch(/JSON/u);
		expect(broken.now().catalog).toBeUndefined();
		expect(wrong.now().problem).toContain('Unrecognized key: "apikey"');
	});
});
