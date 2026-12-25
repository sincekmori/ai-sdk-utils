// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createProviderRegistry, customProvider, embed, generateText, streamText } from "ai";
import { describe, expect, it } from "vitest";

import { route } from "../../src/route.ts";
import { answer, recorder, sent } from "../network.ts";

// `route` with the real `@ai-sdk/*` vendors, driven through the AI SDK's own
// functions. The gateway is a fetch that records each request and answers in
// the vendor's format, so these tests also notice when a vendor SDK changes
// the shape of its URLs.

const baseURL = "https://gateway.example.com/v1";

describe("@ai-sdk/openai behind a gateway", () => {
	it("reaches Chat Completions below the model's path", async () => {
		const { calls, fetch } = recorder(answer);
		const gpt = route(createOpenAI, {
			baseURL,
			apiKey: "gateway-key",
			path: "openai/{model}",
			api: "chat",
			fetch,
		});

		const { text } = await generateText({ model: gpt("gpt-6-astra"), prompt: "hi" });

		expect(text).toBe("ok");
		expect(calls[0]?.url).toBe(`${baseURL}/openai/gpt-6-astra/chat/completions`);
		expect(sent(calls[0]).headers.get("authorization")).toBe("Bearer gateway-key");
		expect(sent(calls[0]).body.model).toBe("gpt-6-astra");
	});

	it("keeps the vendor's default API unless one is chosen", () => {
		const options = { baseURL, apiKey: "gateway-key", path: "openai/{model}" };

		expect(route(createOpenAI, options)("gpt-6-astra").provider).toBe("openai.responses");
		expect(route(createOpenAI, { ...options, api: "chat" })("gpt-6-astra").provider).toBe(
			"openai.chat",
		);
	});

	it("reaches embeddings below the embedding model's path", async () => {
		const { calls, fetch } = recorder(answer);
		const gpt = route(createOpenAI, { baseURL, apiKey: "k", path: "openai/{model}", fetch });

		const { embedding } = await embed({
			model: gpt.embedding("text-embedding-3-small"),
			value: "hi",
		});

		expect(embedding).toStrictEqual([0.1, 0.2]);
		expect(calls[0]?.url).toBe(`${baseURL}/openai/text-embedding-3-small/embeddings`);
	});

	it("covers a deployment layout with an API version and a key header of its own", async () => {
		const { calls, fetch } = recorder(answer);
		const gpt = route(createOpenAI, {
			baseURL,
			apiKey: "unused",
			headers: { "api-key": "gateway-key" },
			path: "deployments/{model}",
			models: { "gpt-6-astra": "astra-prod" },
			query: { "api-version": "2026-01-01" },
			api: "chat",
			fetch,
		});

		await generateText({ model: gpt("gpt-6-astra"), prompt: "hi" });

		expect(calls[0]?.url).toBe(
			`${baseURL}/deployments/astra-prod/chat/completions?api-version=2026-01-01`,
		);
		expect(sent(calls[0]).headers.get("api-key")).toBe("gateway-key");
		expect(sent(calls[0]).body.model).toBe("gpt-6-astra");
	});

	it("reads a key given as a function only when a request is made", async () => {
		const { calls, fetch } = recorder(answer);
		const vault = { key: "" };
		const gpt = route(createOpenAI, {
			baseURL,
			apiKey: () => vault.key,
			path: "openai/{model}",
			api: "chat",
			fetch,
		});
		const model = gpt("gpt-6-astra");
		vault.key = "late-key";

		await generateText({ model, prompt: "hi" });

		expect(sent(calls[0]).headers.get("authorization")).toBe("Bearer late-key");
	});
});

describe("@ai-sdk/google behind a gateway", () => {
	const google = {
		baseURL,
		apiKey: "gateway-key",
		path: "google/{model}:{method}",
		methods: { streamGenerateContent: "customStreamGenerateContent" },
	};

	it("reaches generateContent on the gateway's path", async () => {
		const { calls, fetch } = recorder(answer);
		const gemini = route(createGoogle, { ...google, fetch });

		const { text } = await generateText({ model: gemini("gemini-3.8-flash"), prompt: "hi" });

		expect(text).toBe("ok");
		expect(calls[0]?.url).toBe(`${baseURL}/google/gemini-3.8-flash:generateContent`);
		expect(sent(calls[0]).headers.get("x-goog-api-key")).toBe("gateway-key");
	});

	it("streams from the gateway's own name for the streaming method", async () => {
		const { calls, fetch } = recorder(answer);
		const gemini = route(createGoogle, { ...google, fetch });

		const result = streamText({ model: gemini("gemini-3.8-flash"), prompt: "hi" });

		await expect(result.text).resolves.toBe("ok");
		expect(calls[0]?.url).toBe(
			`${baseURL}/google/gemini-3.8-flash:customStreamGenerateContent?alt=sse`,
		);
	});

	it("reaches the embedding method on the same path", async () => {
		const { calls, fetch } = recorder(answer);
		const gemini = route(createGoogle, { ...google, fetch });

		await embed({ model: gemini.embedding("gemini-embedding-001"), value: "hi" });

		expect(calls[0]?.url).toBe(`${baseURL}/google/gemini-embedding-001:embedContent`);
	});

	it("shapes the request for the model id and names the model the gateway's way", async () => {
		const { calls, fetch } = recorder(answer);
		const gemini = route(createGoogle, {
			...google,
			models: { "gemini-3.8-flash": "flash-latest" },
			fetch,
		});
		const model = gemini("gemini-3.8-flash");

		await generateText({ model, prompt: "hi" });

		expect(model.modelId).toBe("gemini-3.8-flash");
		expect(calls[0]?.url).toBe(`${baseURL}/google/flash-latest:generateContent`);
	});

	it("offers the vendor's tools on the routed provider", async () => {
		const { calls, fetch } = recorder(answer);
		const gemini = route(createGoogle, { ...google, fetch });

		await generateText({
			model: gemini("gemini-3.8-flash"),
			tools: { search: gemini.tools.googleSearch({}) },
			prompt: "hi",
		});

		expect(sent(calls[0]).body.tools).toStrictEqual([{ googleSearch: {} }]);
	});
});

describe("@ai-sdk/anthropic behind a gateway", () => {
	it("reaches Messages below the model's path", async () => {
		const { calls, fetch } = recorder(answer);
		const claude = route(createAnthropic, {
			baseURL,
			apiKey: "gateway-key",
			path: "anthropic/{model}",
			models: { "claude-sonnet-5-5": "sonnet" },
			fetch,
		});

		const { text } = await generateText({ model: claude("claude-sonnet-5-5"), prompt: "hi" });

		expect(text).toBe("ok");
		expect(calls[0]?.url).toBe(`${baseURL}/anthropic/sonnet/messages`);
		expect(sent(calls[0]).headers.get("x-api-key")).toBe("gateway-key");
		expect(sent(calls[0]).body.model).toBe("claude-sonnet-5-5");
	});
});

describe("names and roles from the AI SDK itself", () => {
	it("resolves provider:model ids and roles through a registry", async () => {
		const { calls, fetch } = recorder(answer);
		const endpoint = { baseURL, apiKey: "gateway-key", fetch };
		const gpt = route(createOpenAI, { ...endpoint, path: "openai/{model}", api: "chat" });
		const gemini = route(createGoogle, { ...endpoint, path: "google/{model}:{method}" });
		const registry = createProviderRegistry({
			acme: customProvider({
				languageModels: { fast: gemini("gemini-3.8-flash"), smart: gpt("gpt-6-astra") },
				fallbackProvider: gpt,
			}),
		});

		await generateText({ model: registry.languageModel("acme:fast"), prompt: "hi" });
		await generateText({ model: registry.languageModel("acme:smart"), prompt: "hi" });
		await generateText({ model: registry.languageModel("acme:gpt-6-luna"), prompt: "hi" });

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/google/gemini-3.8-flash:generateContent`,
			`${baseURL}/openai/gpt-6-astra/chat/completions`,
			`${baseURL}/openai/gpt-6-luna/chat/completions`,
		]);
	});
});
