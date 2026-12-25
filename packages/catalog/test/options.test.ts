// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from "vitest";

import { type Catalog, type CatalogOptions, type Config, createCatalog } from "../src/index.ts";
import { type FakeVendor, fakeVendor, send } from "./fake-vendor.ts";
import { recorder } from "./network.ts";

// What an app tells createCatalog besides the config: where secrets are, which
// vendors it has, which roles it needs.

const config: Config = {
	providers: {
		acme: {
			vendor: "openai",
			baseURL: "https://{env:ACME_HOST}/v1",
			apiKey: "{env:ACME_KEY}",
			headers: { Authorization: "Bearer {env:ACME_KEY}", "x-team": "docs" },
			options: { organization: "{env:ACME_ORG}", includeUsage: true },
		},
		openai: {},
		spare: { vendor: "bedrock", apiKey: "{env:SPARE_KEY}" },
	},
	roles: { default: "acme:gpt-6-astra", spare: "spare:nova" },
};
const secrets: Record<string, string> = {
	ACME_HOST: "gateway.example.com",
	ACME_KEY: "acme-key",
	ACME_ORG: "acme-org",
};

const noSecrets: Record<string, string> = {};
const withSecrets: Partial<CatalogOptions> = { env: (name) => secrets[name] };

function setup(options: Partial<CatalogOptions> = withSecrets): {
	ai: Catalog;
	openai: FakeVendor;
} {
	const openai = fakeVendor("openai");
	const ai = createCatalog(config, { vendors: { openai: openai.factory }, ...options });
	return { ai, openai };
}

describe("a secret written as {env:NAME}", () => {
	it("is looked up wherever it stands in a field that takes it", () => {
		const { ai, openai } = setup();

		ai("default");

		expect(openai.asked[0]?.settings).toMatchObject({
			baseURL: "https://gateway.example.com/v1",
			apiKey: "acme-key",
			headers: { Authorization: "Bearer acme-key", "x-team": "docs" },
			organization: "acme-org",
			includeUsage: true,
		});
	});

	it("is an environment variable when the app says nothing else", () => {
		vi.stubEnv("ACME_HOST", "from-the-environment.example.com");
		vi.stubEnv("ACME_KEY", "environment-key");
		vi.stubEnv("ACME_ORG", "environment-org");
		const { ai, openai } = setup({});

		ai("default");
		vi.unstubAllEnvs();

		expect(openai.asked[0]?.settings.baseURL).toBe("https://from-the-environment.example.com/v1");
		expect(openai.asked[0]?.settings.apiKey).toBe("environment-key");
	});

	it("is needed only when a model of its provider is asked for", () => {
		const { ai } = setup({ env: (name) => noSecrets[name] });

		expect(() => ai("default")).toThrow(
			'Provider "acme" needs "ACME_HOST", but no value was found for it.',
		);
	});
});

describe("the layout of a gateway", () => {
	it("is read as written: it takes no {env:NAME}", () => {
		const layout = { vendor: "openai", baseURL: "https://gateway.example.com" };
		const withPath = { providers: { acme: { ...layout, path: "{env:REGION}/{model}" } } };

		expect(() => createCatalog(withPath, { vendors: {} })).toThrow(
			'Unknown placeholder "{env:REGION}" in path "{env:REGION}/{model}"',
		);
	});
});

describe("a provider without a key", () => {
	it("leaves the key to the vendor's SDK at the vendor's own endpoint", () => {
		const { ai, openai } = setup();

		ai("openai:gpt-6-astra");

		expect(openai.asked[0]?.settings).not.toHaveProperty("apiKey");
	});

	it("hands an endpoint of its own an empty key, rather than the vendor's default one", () => {
		const openai = fakeVendor("openai");
		const ai = createCatalog(
			{ providers: { local: { vendor: "openai", baseURL: "http://localhost:11434/v1" } } },
			{ vendors: { openai: openai.factory } },
		);

		ai("local:qwen3.8:27b");

		expect(openai.asked[0]?.settings.apiKey).toBe("");
	});
});

describe("the vendors of the app", () => {
	it("need not cover a provider the app never uses", () => {
		const { ai } = setup();

		expect(ai("default").modelId).toBe("gpt-6-astra");
	});

	it("are named when a model needs one the app does not have", () => {
		const { ai } = setup();

		expect(() => ai("spare")).toThrow(
			'"spare:nova" needs the vendor "bedrock", which this app does not provide (it provides: openai).',
		);
	});
});

describe("the roles an app requires", () => {
	it("must all be in the config", () => {
		expect(() => setup({ ...withSecrets, requiredRoles: ["default", "fast", "careful"] })).toThrow(
			'Config roles are missing "fast", "careful" required by createCatalog\'s "requiredRoles".',
		);
	});

	it("must be served by a vendor the app has", () => {
		expect(() => setup({ ...withSecrets, requiredRoles: ["spare"] })).toThrow(
			'Role "spare" needs the vendor "bedrock", which this app does not provide (it provides: openai).',
		);
	});

	it("are checked without reading a secret or asking a vendor", () => {
		const { openai } = setup({ requiredRoles: ["default"], env: (name) => noSecrets[name] });

		expect(openai.asked).toHaveLength(0);
	});
});

describe("the fetch of the app", () => {
	it("is the last hop of every provider, gateway or not", async () => {
		const { calls, fetch } = recorder();
		const openai = fakeVendor("openai");
		const ai = createCatalog(
			{
				providers: {
					openai: {},
					acme: { vendor: "openai", baseURL: "https://gateway.example.com", path: "gpt/{model}" },
				},
			},
			{ vendors: { openai: openai.factory }, fetch },
		);

		ai("acme:gpt-6-astra");
		ai("openai:gpt-6-astra");
		await send(openai.asked[0], "/chat/completions");

		expect(calls.map((call) => call.url)).toStrictEqual([
			"https://gateway.example.com/gpt/gpt-6-astra/chat/completions",
		]);
		expect(openai.asked[1]?.settings.fetch).toBe(fetch);
	});
});

describe("default call settings", () => {
	const withSettings: Config = {
		providers: {
			openai: {
				settings: { temperature: 0.7, providerOptions: { openai: { reasoningEffort: "low" } } },
				models: {
					"gpt-6-luna": {
						settings: {
							temperature: 0.2,
							providerOptions: { openai: { parallelToolCalls: false } },
						},
					},
				},
			},
		},
		roles: {
			summarize: "openai:gpt-6-luna",
			review: {
				model: "openai:gpt-6-luna",
				settings: { temperature: 0, providerOptions: { openai: { reasoningEffort: "high" } } },
			},
		},
	};
	const ai = createCatalog(withSettings, { vendors: { openai: fakeVendor("openai").factory } });

	it("are the provider's for a model that states none", () => {
		expect(ai.describe("openai:gpt-6-astra").settings).toStrictEqual(
			withSettings.providers.openai?.settings,
		);
	});

	it("are the provider's with the model's on top, merged table by table", () => {
		expect(ai.describe("openai:gpt-6-luna").settings).toStrictEqual({
			temperature: 0.2,
			providerOptions: { openai: { reasoningEffort: "low", parallelToolCalls: false } },
		});
	});

	it("get a role's own on top of both, for that role only", () => {
		expect(ai.describe("review").settings).toStrictEqual({
			temperature: 0,
			providerOptions: { openai: { reasoningEffort: "high", parallelToolCalls: false } },
		});
		expect(ai.describe("summarize").settings).toStrictEqual(
			ai.describe("openai:gpt-6-luna").settings,
		);
	});
});

describe("an invalid config", () => {
	it("is refused with every issue and its path", () => {
		const invalid = { providers: { openai: { apiKy: "typo" } }, roles: { fast: "no-colon" } };

		expect(() => createCatalog(invalid as unknown as Config, { vendors: {} })).toThrow(
			/Unrecognized key: "apiKy"[\s\S]*→ at providers\.openai[\s\S]*expected "provider:model"[\s\S]*→ at roles\.fast/u,
		);
	});
});
