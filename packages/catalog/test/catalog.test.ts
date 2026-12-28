// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { NoSuchModelError } from "@ai-sdk/provider";
import { describe, expect, it } from "vitest";

import { type Catalog, type Config, createCatalog } from "../src/index.ts";
import { type FakeVendor, fakeVendor, send } from "./fake-vendor.ts";
import { type RecordedCall, recorder } from "./network.ts";

// How a config becomes models, against a stand-in vendor: which vendor is
// asked, for which model, with which settings. The options of createCatalog
// are covered in options.test.ts, the real `@ai-sdk/*` vendors in
// vendors.test.ts.

const gateway: Config = {
	providers: {
		acme: {
			baseURL: "https://gateway.example.com/v1",
			apiKey: "gateway-key",
			headers: { "x-team": "docs" },
			routes: {
				google: {
					path: "google/{model}:{method}",
					methods: { streamGenerateContent: "customStreamGenerateContent" },
				},
				openai: { path: "openai/{model}", api: "chat", headers: { "x-route": "openai" } },
			},
			models: {
				"gemini-3.8-flash": { route: "google" },
				flash: { route: "google", as: "gemini-3.8-flash", slug: "flash-latest" },
				"gpt-6-astra": { route: "openai", cost: { input: 1, output: 2 } },
			},
		},
		openai: {},
	},
	roles: { fast: "acme:gemini-3.8-flash", smart: "acme:gpt-6-astra" },
};

const configWith = (api: string): Config => ({ providers: { openai: { api } } });

function setup(config: Config = gateway): {
	ai: Catalog;
	google: FakeVendor;
	openai: FakeVendor;
	calls: RecordedCall[];
} {
	const google = fakeVendor("google");
	const openai = fakeVendor("openai", ["chat", "responses"]);
	const { calls, fetch } = recorder();
	const vendors = { google: google.factory, openai: openai.factory };
	return { ai: createCatalog(config, { vendors, fetch }), google, openai, calls };
}

describe("asking for a model", () => {
	it("by role gives the model the role points at", () => {
		const { ai, google } = setup();

		expect(ai("fast").modelId).toBe("gemini-3.8-flash");
		expect(google.asked).toHaveLength(1);
	});

	it("by address gives that provider's model", () => {
		const { ai, openai } = setup();

		expect(ai("openai:gpt-6-luna").provider).toBe("openai.languageModel");
		expect(openai.asked[0]?.modelId).toBe("gpt-6-luna");
	});

	it("by a role written as a table gives the model the table names", () => {
		const { ai } = setup({
			providers: { openai: {} },
			roles: { review: { model: "openai:gpt-6-luna", settings: { temperature: 0 } } },
		});

		expect(ai("review").modelId).toBe("gpt-6-luna");
	});

	it("splits an address at the first colon, so a model id may hold more", () => {
		const { ai, openai } = setup();

		ai("openai:qwen3.8:27b");

		expect(openai.asked[0]?.modelId).toBe("qwen3.8:27b");
	});

	it("works through languageModel, embeddingModel and imageModel alike", () => {
		const { ai, openai } = setup();

		ai.languageModel("openai:gpt-6-astra");
		ai.embeddingModel("openai:text-embedding-3-small");
		ai.imageModel("openai:gpt-image-2");

		expect(openai.asked.map((asked) => asked.method)).toStrictEqual([
			"languageModel",
			"embeddingModel",
			"imageModel",
		]);
	});

	it("fails as the AI SDK's own providers do for a role or a provider that is not there", () => {
		const { ai } = setup();

		expect(() => ai("careful")).toThrow(NoSuchModelError);
		expect(() => ai("careful")).toThrow('No role "careful".');
		expect(() => ai("mistral:mistral-large")).toThrow(
			'No provider "mistral" for "mistral:mistral-large".',
		);
	});

	it("does not take an inherited property name for a role or a provider", () => {
		const { ai } = setup();

		expect(() => ai("constructor")).toThrow('No role "constructor".');
		expect(() => ai("toString:m")).toThrow('No provider "toString" for "toString:m".');
	});

	it("takes for an address only what has the form of one", () => {
		const { ai } = setup();

		expect(() => ai("openai:")).toThrow('No role "openai:".');
		expect(() => ai.describe(":gpt-6-astra")).toThrow('No role ":gpt-6-astra".');
	});
});

describe("the vendor that is asked", () => {
	it("is the one named after the route for a provider with routes", () => {
		const { ai, google, openai } = setup();

		ai("acme:gemini-3.8-flash");
		ai("acme:gpt-6-astra");

		expect(google.asked).toHaveLength(1);
		expect(openai.asked).toHaveLength(1);
	});

	it("is the one `vendor` names", () => {
		const { ai, openai } = setup({ providers: { proxy: { vendor: "openai" } } });

		ai("proxy:gpt-6-astra");

		expect(openai.asked).toHaveLength(1);
	});
});

describe("a provider without a gateway layout", () => {
	it("gets the vendor's factory called with nothing of the catalog's own", () => {
		const { ai, openai } = setup({
			providers: { openai: { apiKey: "key", options: { organization: "org" } } },
		});

		ai("openai:gpt-6-astra");

		expect(openai.asked[0]?.settings).toMatchObject({ organization: "org", apiKey: "key" });
		expect(openai.asked.map((asked) => Object.keys(asked.settings).toSorted())).toStrictEqual([
			["apiKey", "fetch", "organization"],
		]);
	});

	it("keeps its base URL as it is", () => {
		const { ai, openai } = setup({
			providers: { local: { vendor: "openai", baseURL: "http://localhost:11434/v1" } },
		});

		ai("local:qwen3.8:27b");

		expect(openai.asked[0]?.settings.baseURL).toBe("http://localhost:11434/v1");
	});
});

describe("a provider with routes", () => {
	it("places each model on its route's path", async () => {
		const { ai, google, openai, calls } = setup();

		ai("acme:gemini-3.8-flash");
		ai("acme:gpt-6-astra");
		await send(google.asked[0], "/models/gemini-3.8-flash:streamGenerateContent?alt=sse");
		await send(openai.asked[0], "/chat/completions");

		expect(calls.map((call) => call.url)).toStrictEqual([
			"https://gateway.example.com/v1/google/gemini-3.8-flash:customStreamGenerateContent?alt=sse",
			"https://gateway.example.com/v1/openai/gpt-6-astra/chat/completions",
		]);
	});

	it("hands the provider's fields to every route, with the route's own on top", () => {
		const { ai, google, openai } = setup();

		ai("acme:gemini-3.8-flash");
		ai("acme:gpt-6-astra");

		expect(google.asked[0]?.settings.apiKey).toBe("gateway-key");
		expect(google.asked[0]?.settings.headers).toStrictEqual({ "x-team": "docs" });
		expect(openai.asked[0]?.settings.headers).toStrictEqual({
			"x-team": "docs",
			"x-route": "openai",
		});
	});

	it("gives the vendor's SDK the id in `as` and the gateway the name in `slug`", async () => {
		const { ai, google, calls } = setup();

		expect(ai("acme:flash").modelId).toBe("gemini-3.8-flash");

		await send(google.asked[0], "/models/gemini-3.8-flash:generateContent");

		expect(calls.map((call) => call.url)).toStrictEqual([
			"https://gateway.example.com/v1/google/flash-latest:generateContent",
		]);
	});

	it("refuses a model it cannot tell the route of", () => {
		const { ai } = setup();

		expect(() => ai("acme:gpt-6-luna")).toThrow(
			'Provider "acme": several routes could serve "gpt-6-luna": list it under "models" with its "route" (google, openai).',
		);
	});
});

describe("the api of a model", () => {
	it("is the method of that name on the vendor's provider", () => {
		const { ai } = setup(configWith("chat"));

		expect(ai("openai:gpt-6-astra").provider).toBe("openai.chat");
	});

	it("can be named for one model, over its route's", () => {
		const { ai } = setup({
			providers: { openai: { api: "chat", models: { "gpt-6-luna": { api: "responses" } } } },
		});

		expect(ai("openai:gpt-6-luna").provider).toBe("openai.responses");
		expect(ai("openai:gpt-6-astra").provider).toBe("openai.chat");
	});

	it("is refused when the vendor's provider has no such method", () => {
		const { ai } = setup(configWith("messages"));

		expect(() => ai("openai:gpt-6-astra")).toThrow(
			new TypeError('"openai:gpt-6-astra": the vendor "openai" has no "messages" API.'),
		);
	});
});

describe("what the config says about a model", () => {
	it("tells what the config says about the model behind a role", () => {
		const { ai } = setup();

		expect(ai.describe("smart")).toStrictEqual({
			key: "acme:gpt-6-astra",
			provider: "acme",
			model: "gpt-6-astra",
			route: "openai",
			vendor: "openai",
			as: "gpt-6-astra",
			slug: "gpt-6-astra",
			api: "chat",
			cost: { input: 1, output: 2 },
		});
	});

	it("is a copy each time, so changing it changes nothing in the catalog", () => {
		const { ai } = setup();

		expect(ai.describe("smart").cost).toStrictEqual({ input: 1, output: 2 });
		expect(ai.describe("smart").cost).not.toBe(ai.describe("smart").cost);
	});

	it("asks no vendor for anything", () => {
		const { ai, google } = setup();

		ai.describe("acme:flash");

		expect(google.asked).toHaveLength(0);
	});
});

describe("the names in a config", () => {
	it("are those of its providers and of its roles", () => {
		const { ai } = setup();

		expect(ai.providers()).toStrictEqual(["acme", "openai"]);
		expect(ai.roles()).toStrictEqual(["fast", "smart"]);
	});

	it("are the addresses of the models it lists, of one provider or of all", () => {
		const { ai } = setup();
		const ofAcme = ["acme:gemini-3.8-flash", "acme:flash", "acme:gpt-6-astra"];

		expect(ai.configuredModels("acme")).toStrictEqual(ofAcme);
		expect(ai.configuredModels("openai")).toStrictEqual([]);
		expect(ai.configuredModels()).toStrictEqual(ofAcme);
	});

	it("include a model that only a role points at, once", () => {
		const { ai } = setup({
			providers: { openai: { models: { "gpt-6-luna": {} } }, google: {} },
			roles: {
				chat: "openai:gpt-6-astra",
				again: { model: "openai:gpt-6-astra" },
				summarize: "openai:gpt-6-luna",
				search: "google:gemini-3.8-flash",
			},
		});

		expect(ai.configuredModels("openai")).toStrictEqual([
			"openai:gpt-6-luna",
			"openai:gpt-6-astra",
		]);
		expect(ai.configuredModels()).toStrictEqual([
			"openai:gpt-6-luna",
			"openai:gpt-6-astra",
			"google:gemini-3.8-flash",
		]);
	});

	it("are not asked of a provider that is not there", () => {
		const { ai } = setup();

		expect(() => ai.configuredModels("mistral")).toThrow('No provider "mistral".');
		expect(() => ai.configuredModels("constructor")).toThrow('No provider "constructor".');
	});
});
