// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from "vitest";

import { route } from "../../src/route.ts";
import { recorder } from "../network.ts";
import { createFake } from "./fake-vendor.ts";

// What `route` returns and how it treats the vendor's factory and fetch,
// against a stand-in vendor. Where requests go is covered in route.test.ts.

const baseURL = "https://gateway.example.com/v1";

describe("the provider that comes back", () => {
	it("uses the vendor's default API for a direct call and for languageModel", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}" });

		expect(provider("gpt-6-astra").api).toBe("default");
		expect(provider.languageModel("gpt-6-astra").api).toBe("default");
	});

	it("uses the chosen API for a direct call and for languageModel", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}", api: "chat" });

		expect(provider("gpt-6-astra").api).toBe("chat");
		expect(provider.languageModel("gpt-6-astra").api).toBe("chat");
	});

	it("leaves the vendor's other APIs reachable by name", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}", api: "chat" });

		expect(provider.responses("gpt-6-astra").api).toBe("responses");
		expect(provider.chat("gpt-6-astra").api).toBe("chat");
	});

	it("routes every method that is given a model id", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai/{model}", fetch });

		await provider.embeddingModel("text-embedding-3-small").request("/embeddings");
		await provider.realtime("gpt-6-realtime").request("/realtime");

		expect(calls.map((call) => call.url)).toStrictEqual([
			`${baseURL}/openai/text-embedding-3-small/embeddings`,
			`${baseURL}/openai/gpt-6-realtime/realtime`,
		]);
	});

	it("passes every argument of a method on", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}" });

		expect(provider.image("gpt-image-2", { size: "1024x1024" })).toStrictEqual({
			modelId: "gpt-image-2",
			size: "1024x1024",
		});
	});

	it("keeps a method usable after it is taken off the provider", () => {
		const { chat } = route(createFake, { baseURL, path: "openai/{model}" });

		expect(chat("gpt-6-astra").settings.baseURL).toBe(`${baseURL}/openai/gpt-6-astra`);
	});

	it("keeps what names no model as the vendor made it", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}" });

		expect(provider.specificationVersion).toBe("v4");
		expect(provider.tools.search()).toBe("search");
		expect(provider.realtime.describe()).toBe("realtime");
	});

	it("sends what names no model to the gateway's base URL", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai/{model}", fetch });

		await provider.files().request("/files");

		expect(calls[0]?.url).toBe(`${baseURL}/files`);
	});

	it("routes a call made through a method every function has", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}", api: "chat" });
		const bound = provider.bind(provider);
		const model = bound("gpt-6-astra");

		expect(model.api).toBe("chat");
		expect(model.settings.baseURL).toBe(`${baseURL}/openai/gpt-6-astra`);
	});

	it("hands out the methods every function has as they are", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}" });

		expect(Reflect.get(provider, "call")).toBe(Reflect.get(Function.prototype, "call"));
		expect(Reflect.get(provider, "hasOwnProperty")).toBe(
			Reflect.get(Object.prototype, "hasOwnProperty"),
		);
		expect(Object.hasOwn(provider, "chat")).toBe(true);
	});

	it("has no method the vendor's provider lacks", () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}" });

		expect(provider.speechModel).toBeUndefined();
		expect("speechModel" in provider).toBe(false);
		expect("embeddingModel" in provider).toBe(true);
	});
});

describe("the vendor's factory", () => {
	it("gets every other setting unchanged and none of the route's own", () => {
		const headers = { "x-team": "docs" };
		const provider = route(createFake, {
			baseURL,
			path: "google/{model}:{method}",
			methods: { generateContent: "generate" },
			models: { flash: "f" },
			query: { v: "1" },
			api: "chat",
			apiKey: "secret",
			headers,
		});

		const { settings } = provider("flash");

		expect(Object.keys(settings).toSorted()).toStrictEqual([
			"apiKey",
			"baseURL",
			"fetch",
			"headers",
		]);
		expect(settings.apiKey).toBe("secret");
		expect(settings.headers).toBe(headers);
	});

	it("is called once up front and once for every call that names a model", () => {
		const factory = vi.fn(createFake);
		const provider = route(factory, { baseURL, path: "openai/{model}" });
		const created = (): number => factory.mock.calls.length;

		// The first instance answers everything that names no model.
		expect(created()).toBe(1);

		provider.tools.search();
		provider.files();

		expect(created()).toBe(1);

		provider("gpt-6-astra");
		provider.chat("gpt-6-astra");

		expect(created()).toBe(3);
	});
});

describe("the fetch that sends the requests", () => {
	it("is the global fetch as it is when the request is made", async () => {
		const provider = route(createFake, { baseURL, path: "openai/{model}" });
		const model = provider("gpt-6-astra");
		const { calls, fetch } = recorder();
		vi.stubGlobal("fetch", fetch);

		await model.request("/chat/completions");
		vi.unstubAllGlobals();

		expect(calls[0]?.url).toBe(`${baseURL}/openai/gpt-6-astra/chat/completions`);
	});

	it("is the given fetch instead of the global one", async () => {
		const global = recorder();
		vi.stubGlobal("fetch", global.fetch);
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "google/{model}:{method}", fetch });

		await provider("flash").request("/models/flash:generateContent");
		await provider.files().request("/files");
		vi.unstubAllGlobals();

		expect(calls).toHaveLength(2);
		expect(global.calls).toHaveLength(0);
	});

	it("moves a Request object to the gateway's URL with its method, headers and body", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, {
			baseURL,
			path: "google/{model}:{method}",
			query: { v: "1" },
			fetch,
		});

		await provider("flash").requestObject("/models/flash:generateContent", {
			method: "POST",
			headers: { "x-team": "docs" },
			body: "hello",
		});
		const sent = calls[0]?.input as Request;

		expect(sent.url).toBe(`${baseURL}/google/flash:generateContent?v=1`);
		expect(sent.method).toBe("POST");
		expect(sent.headers.get("x-team")).toBe("docs");
		await expect(sent.text()).resolves.toBe("hello");
	});
});
