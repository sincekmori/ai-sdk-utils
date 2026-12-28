// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createProviderRegistry, embed, generateText, streamText } from "ai";
import { describe, expect, it } from "vitest";

import { type Catalog, type Config, createCatalog } from "../src/index.ts";
import { answer, type RecordedCall, recorder, sent } from "./network.ts";

// The catalog with real `@ai-sdk/*` vendors, driven through the AI SDK's own
// functions. The network is a fetch that records each request and answers in
// the vendor's format.

const vendors = {
	anthropic: createAnthropic,
	google: createGoogle,
	openai: createOpenAI,
};

const gateway: Config = {
	providers: {
		acme: {
			baseURL: "https://gateway.example.com/v1",
			apiKey: "{env:ACME_KEY}",
			routes: {
				google: {
					path: "google/{model}:{method}",
					methods: { streamGenerateContent: "customStreamGenerateContent" },
				},
				openai: { path: "openai/{model}", api: "chat" },
			},
			models: {
				"gemini-3.8-flash": { route: "google", settings: { temperature: 0.2 } },
				"gemini-embedding-001": { route: "google" },
				"gpt-6-astra": { route: "openai" },
			},
		},
	},
	roles: {
		fast: "acme:gemini-3.8-flash",
		smart: "acme:gpt-6-astra",
		careful: { model: "acme:gemini-3.8-flash", settings: { temperature: 0 } },
	},
};

const env = (name: string): string => `value-of-${name}`;

/** The catalog of a config over a recording network. */
function setup(config: Config): { ai: Catalog; calls: RecordedCall[] } {
	const { calls, fetch } = recorder(answer);
	return { ai: createCatalog(config, { vendors, env, fetch }), calls };
}

describe("each vendor's own endpoint", () => {
	const direct: Config = {
		providers: {
			anthropic: { apiKey: "{env:ANTHROPIC_KEY}" },
			google: { apiKey: "{env:GOOGLE_KEY}" },
			openai: { apiKey: "{env:OPENAI_KEY}", api: "chat" },
		},
	};

	it("is reached with the key the config names", async () => {
		const { ai, calls } = setup(direct);

		await generateText({ model: ai("anthropic:claude-sonnet-5-5"), prompt: "hi" });
		await generateText({ model: ai("google:gemini-3.8-flash"), prompt: "hi" });
		await generateText({ model: ai("openai:gpt-6-astra"), prompt: "hi" });

		expect(calls.map((call) => call.url)).toStrictEqual([
			"https://api.anthropic.com/v1/messages",
			"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
			"https://api.openai.com/v1/chat/completions",
		]);
		expect(sent(calls[0]).headers.get("x-api-key")).toBe("value-of-ANTHROPIC_KEY");
		expect(sent(calls[1]).headers.get("x-goog-api-key")).toBe("value-of-GOOGLE_KEY");
		expect(sent(calls[2]).headers.get("authorization")).toBe("Bearer value-of-OPENAI_KEY");
	});
});

describe("a gateway with two vendors' APIs behind it", () => {
	it("serves each role from its route, with the gateway's key", async () => {
		const { ai, calls } = setup(gateway);

		await generateText({ model: ai("fast"), prompt: "hi" });
		await generateText({ model: ai("smart"), prompt: "hi" });

		expect(calls.map((call) => call.url)).toStrictEqual([
			"https://gateway.example.com/v1/google/gemini-3.8-flash:generateContent",
			"https://gateway.example.com/v1/openai/gpt-6-astra/chat/completions",
		]);
		expect(sent(calls[0]).headers.get("x-goog-api-key")).toBe("value-of-ACME_KEY");
		expect(sent(calls[1]).headers.get("authorization")).toBe("Bearer value-of-ACME_KEY");
	});

	it("streams from the gateway's own name for the streaming method", async () => {
		const { ai, calls } = setup(gateway);

		await expect(streamText({ model: ai("fast"), prompt: "hi" }).text).resolves.toBe("ok");
		expect(calls[0]?.url).toBe(
			"https://gateway.example.com/v1/google/gemini-3.8-flash:customStreamGenerateContent?alt=sse",
		);
	});

	it("sends the config's default call settings, which a call can still override", async () => {
		const { ai, calls } = setup(gateway);

		await generateText({ model: ai("fast"), prompt: "hi" });
		await generateText({ model: ai("fast"), prompt: "hi", temperature: 0.9 });

		expect(calls.map((call) => sent(call).body)).toMatchObject([
			{ generationConfig: { temperature: 0.2 } },
			{ generationConfig: { temperature: 0.9 } },
		]);
	});

	it("sends a role's own settings over the model's", async () => {
		const { ai, calls } = setup(gateway);

		await generateText({ model: ai("careful"), prompt: "hi" });

		expect(sent(calls[0]).body).toMatchObject({ generationConfig: { temperature: 0 } });
	});

	it("serves embedding models the same way", async () => {
		const { ai, calls } = setup(gateway);

		await embed({ model: ai.embeddingModel("acme:gemini-embedding-001"), value: "hi" });

		expect(calls[0]?.url).toBe(
			"https://gateway.example.com/v1/google/gemini-embedding-001:embedContent",
		);
	});
});

describe("the catalog as an AI SDK provider", () => {
	it("is addressed by a plain string once it is the AI SDK's default provider", async () => {
		const { ai, calls } = setup(gateway);
		globalThis.AI_SDK_DEFAULT_PROVIDER = ai;

		await generateText({ model: "smart", prompt: "hi" });
		globalThis.AI_SDK_DEFAULT_PROVIDER = undefined;

		expect(calls[0]?.url).toBe(
			"https://gateway.example.com/v1/openai/gpt-6-astra/chat/completions",
		);
	});

	it("takes its place in a provider registry", async () => {
		const { ai, calls } = setup(gateway);
		const registry = createProviderRegistry({ ai }, { separator: " > " });

		await generateText({ model: registry.languageModel("ai > acme:gpt-6-astra"), prompt: "hi" });

		expect(calls[0]?.url).toBe(
			"https://gateway.example.com/v1/openai/gpt-6-astra/chat/completions",
		);
	});
});

describe("another server that speaks OpenAI's Chat Completions API", () => {
	const local: Config = {
		providers: { ollama: { vendor: "openai", baseURL: "http://localhost:11434/v1", api: "chat" } },
	};

	it("is reached with the OpenAI vendor at its base URL, with no key of OpenAI's", async () => {
		const { ai, calls } = setup(local);

		await generateText({ model: ai("ollama:gpt-oss:20b"), prompt: "hi" });

		expect(calls[0]?.url).toBe("http://localhost:11434/v1/chat/completions");
		expect(sent(calls[0]).body).toMatchObject({ model: "gpt-oss:20b" });
		// An empty key: the SDK did not go looking for OpenAI's own.
		expect(sent(calls[0]).headers.get("authorization")).toBe("Bearer");
	});
});
