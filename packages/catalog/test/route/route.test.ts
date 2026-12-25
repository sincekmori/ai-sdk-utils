// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { route } from "../../src/route.ts";
import { recorder } from "../network.ts";
import { createFake } from "./fake-vendor.ts";

// Where `route` sends requests, against a stand-in vendor. What it returns is
// covered in provider.test.ts, what it refuses in refusals.test.ts, and the
// real `@ai-sdk/*` vendors in vendors.test.ts.

const baseURL = "https://gateway.example.com/v1";

describe("a path that holds the model", () => {
	it("puts the vendor's own path after the model's place on the gateway", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai/{model}", fetch });

		await provider("gpt-6-astra").request("/chat/completions");

		expect(calls[0]?.url).toBe(`${baseURL}/openai/gpt-6-astra/chat/completions`);
	});

	it("passes the request on exactly as the vendor's SDK made it", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai/{model}", fetch });
		const init = { method: "POST", headers: { a: "b" }, body: '{"model":"gpt-6-astra"}' };

		await provider("gpt-6-astra").request("/chat/completions", init);

		expect(calls[0]?.input).toBe(`${baseURL}/openai/gpt-6-astra/chat/completions`);
		expect(calls[0]?.init).toBe(init);
	});

	it("ignores a trailing slash on the base URL and a leading one on the path", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			baseURL: `${baseURL}//`,
			path: "/openai/{model}",
			fetch,
		});

		await provider("gpt-6-astra").request("/chat/completions");

		expect(calls[0]?.url).toBe(`${baseURL}/openai/gpt-6-astra/chat/completions`);
	});

	it("uses the gateway's name for a model in the URL and leaves the model id alone", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			baseURL,
			path: "anthropic/{model}",
			models: { "claude-sonnet-5-5": "sonnet" },
			fetch,
		});
		const model = provider("claude-sonnet-5-5");

		await model.request("/messages");
		await provider("claude-opus-5-5").request("/messages");

		expect(model.modelId).toBe("claude-sonnet-5-5");
		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/anthropic/sonnet/messages`,
			`${baseURL}/anthropic/claude-opus-5-5/messages`,
		]);
	});

	it("does not mistake an inherited property name for a renamed model", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "m/{model}", models: {}, fetch });

		await provider("constructor").request("/chat");

		expect(calls[0]?.url).toBe(`${baseURL}/m/constructor/chat`);
	});

	it("serves every model from the base URL itself when there is no path", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, query: { "api-version": "2026-01-01" }, fetch });

		await provider("gpt-6-astra").request("/chat/completions");

		expect(calls[0]?.url).toBe(`${baseURL}/chat/completions?api-version=2026-01-01`);
	});

	it("serves every model from one URL when the path names no model", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai", fetch });

		await provider("gpt-6-astra").request("/chat/completions");
		await provider("gpt-6-luna").request("/chat/completions");

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/openai/chat/completions`,
			`${baseURL}/openai/chat/completions`,
		]);
	});
});

describe("a path that holds the model and the method", () => {
	const google = { baseURL, path: "google/{model}:{method}" };

	it("moves a request that ends in model:method to the gateway's path", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { ...google, fetch });

		await provider("gemini-3.8-flash").request("/models/gemini-3.8-flash:generateContent");

		expect(calls[0]?.url).toBe(`${baseURL}/google/gemini-3.8-flash:generateContent`);
	});

	it("keeps the query string of the vendor's URL", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { ...google, fetch });

		await provider("gemini-3.8-flash").request(
			"/models/gemini-3.8-flash:streamGenerateContent?alt=sse",
		);

		expect(calls[0]?.url).toBe(`${baseURL}/google/gemini-3.8-flash:streamGenerateContent?alt=sse`);
	});

	it("uses the gateway's name for a method and keeps the name of any other", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			...google,
			methods: { streamGenerateContent: "customStreamGenerateContent" },
			fetch,
		});
		const model = provider("gemini-3.8-flash");

		await model.request("/models/gemini-3.8-flash:streamGenerateContent?alt=sse");
		await model.request("/models/gemini-3.8-flash:generateContent");

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/google/gemini-3.8-flash:customStreamGenerateContent?alt=sse`,
			`${baseURL}/google/gemini-3.8-flash:generateContent`,
		]);
	});

	it("uses the gateway's name for a model", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			...google,
			models: { "gemini-3.8-flash": "flash" },
			fetch,
		});

		await provider("gemini-3.8-flash").request("/models/gemini-3.8-flash:generateContent");

		expect(calls[0]?.url).toBe(`${baseURL}/google/flash:generateContent`);
	});

	it("recognizes a model id that is a path of its own", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { ...google, fetch });

		await provider("tunedModels/my-model").request("/tunedModels/my-model:generateContent");

		expect(calls[0]?.url).toBe(`${baseURL}/google/tunedModels/my-model:generateContent`);
	});

	it("inserts a name with a dollar sign literally", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			...google,
			models: { flash: "$&-$1" },
			methods: { generateContent: "$$" },
			fetch,
		});

		await provider("flash").request("/models/flash:generateContent");

		expect(calls[0]?.url).toBe(`${baseURL}/google/$&-$1:$$`);
	});

	it("passes on any other request of the model's instance as it is", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { ...google, fetch });
		const model = provider("veo-4");

		await model.request("/operations/op-1");
		await model.request("/batches/batch-1:cancel");

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/operations/op-1`,
			`${baseURL}/batches/batch-1:cancel`,
		]);
	});

	it("moves only a URL that names the model as a whole path segment", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { ...google, fetch });

		await provider("flash").request("/files/gemini-flash:download");
		await provider("1").request("/batches/batch-1:cancel");

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/files/gemini-flash:download`,
			`${baseURL}/batches/batch-1:cancel`,
		]);
	});

	it("is not confused by a port in the gateway's URL", async () => {
		const { calls, fetch } = recorder();
		const local = "http://localhost:8080/v1";
		const provider = route(createFake, { baseURL: local, path: "google/{model}:{method}", fetch });
		const model = provider("gemini-3.8-flash");

		await model.request("/files");
		await model.request("/models/gemini-3.8-flash:generateContent");

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${local}/files`,
			`${local}/google/gemini-3.8-flash:generateContent`,
		]);
	});
});

describe("query parameters", () => {
	it("are set on the URL of every request to the gateway", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			baseURL,
			path: "openai/{model}",
			query: { "api-version": "2026-01-01" },
			fetch,
		});

		await provider("gpt-6-astra").request("/chat/completions");

		expect(calls[0]?.url).toBe(
			`${baseURL}/openai/gpt-6-astra/chat/completions?api-version=2026-01-01`,
		);
	});

	it("replace a same-name parameter of the vendor's URL and keep the others", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			baseURL,
			path: "google/{model}:{method}",
			query: { "api-version": "2026-01-01", alt: "json" },
			fetch,
		});

		await provider("flash").request("/models/flash:streamGenerateContent?alt=sse&x=1");

		expect(calls[0]?.url).toBe(
			`${baseURL}/google/flash:streamGenerateContent?alt=json&x=1&api-version=2026-01-01`,
		);
	});

	it("leave the URL alone when there are none", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai/{model}", query: {}, fetch });

		await provider("gpt-6-astra").request("/chat/completions");

		expect(calls[0]?.url).toBe(`${baseURL}/openai/gpt-6-astra/chat/completions`);
	});

	it("are set on requests that name no model too", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			baseURL,
			path: "openai/{model}",
			query: { "api-version": "2026-01-01" },
			fetch,
		});

		await provider.files().request("/files");

		expect(calls[0]?.url).toBe(`${baseURL}/files?api-version=2026-01-01`);
	});
});

describe("a relative base URL", () => {
	it("is routed like an absolute one", async () => {
		const { calls, fetch } = recorder();
		const options = { baseURL: "/llm", query: { v: "1" }, fetch };
		const gpt = route(createFake, { ...options, path: "openai/{model}" });
		const gemini = route(createFake, { ...options, path: "google/{model}:{method}" });

		await gpt("gpt-6-astra").request("/chat/completions");
		await gemini("flash").request("/models/flash:streamGenerateContent?alt=sse");

		expect(calls.map((call) => call.url)).toStrictEqual([
			"/llm/openai/gpt-6-astra/chat/completions?v=1",
			"/llm/google/flash:streamGenerateContent?alt=sse&v=1",
		]);
	});
});

describe("a request that does not go to the gateway", () => {
	it("goes out as it is, without the route's path or query", async () => {
		const { calls, fetch } = recorder();
		const options = { baseURL, query: { "api-version": "2026-01-01" }, fetch };
		const gpt = route(createFake, { ...options, path: "openai/{model}" });
		const gemini = route(createFake, { ...options, path: "google/{model}:{method}" });
		const signed = "https://cdn.example.com/cat.png?signature=abc";
		const lookalike = "https://cdn.example.com/models/flash:generateContent";
		const sibling = `${baseURL}-internal/models/flash:generateContent`;

		await gpt("gpt-6-astra").download(signed);
		await gemini("flash").download(lookalike);
		await gemini("flash").download(sibling);

		expect(calls.map((call) => call.url)).toStrictEqual([signed, lookalike, sibling]);
	});
});
