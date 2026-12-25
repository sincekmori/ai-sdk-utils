// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { FetchFunction } from "ai-sdk-catalog";
import { describe, expect, it } from "vitest";

import { isListed, listModels, offeredBy } from "../src/models.ts";
import { bench, firstProvider, textOf, urlOf } from "./bench.ts";

const text = textOf({
	providers: {
		openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" },
		ollama: { vendor: "openai", baseURL: "http://localhost:11434/v1" },
		acme: {
			vendor: "openai",
			baseURL: "https://gateway.example.test/v1",
			models: { "fast-model": {}, "smart-model": {} },
		},
		proxy: { vendor: "anthropic", baseURL: "https://proxy.example.test/v1" },
	},
	roles: { default: "openai:a-model-of-tomorrow" },
});

describe("the models a role is offered", () => {
	it("come from the config, from the price table, or from the server itself", async () => {
		const { now } = await bench({ text });
		const { providers, roles } = now();

		const offered = offeredBy(providers, roles, { ollama: { models: ["llama3.3", "qwen3"] } });

		expect(offered.acme).toStrictEqual(["fast-model", "smart-model"]);
		expect(offered.ollama).toStrictEqual(["llama3.3", "qwen3"]);
		expect(offered.openai?.length).toBeGreaterThan(5);
		expect(offered.openai?.some((model) => model.includes("embedding"))).toBe(false);
		expect(offered.proxy?.every((model) => model.startsWith("claude-"))).toBe(true);
	});

	it("include a model a role names that no list has", async () => {
		const { now } = await bench({ text });

		const offered = offeredBy(now().providers, now().roles, {});

		expect(offered.openai).toContain("a-model-of-tomorrow");
		expect(offered.ollama).toStrictEqual([]);
	});

	it("are asked of a server only where it speaks OpenAI's API at its own address and the config names none", async () => {
		const { now } = await bench({ text });

		const asked = now()
			.providers.filter((provider) => isListed(provider))
			.map(({ name }) => name);

		expect(asked).toStrictEqual(["ollama"]);
	});
});

/** A server that has no such page. */
const nowhere: FetchFunction = () => Promise.resolve(new Response("no such page", { status: 404 }));

describe("asking a server for its models", () => {
	const local = textOf({
		providers: {
			local: {
				vendor: "openai",
				baseURL: "http://localhost:11434/v1/",
				apiKey: "{env:LOCAL_API_KEY}",
				headers: { "x-team": "a" },
			},
		},
	});

	it("reads the list OpenAI's API gives, with the provider's key and headers", async () => {
		const seen: [string, Headers][] = [];
		const fetch: FetchFunction = (input, init) => {
			seen.push([urlOf(input), new Headers(init?.headers)]);
			return Promise.resolve(Response.json({ data: [{ id: "qwen3" }, { id: "llama3.3" }, {}] }));
		};
		const { now } = await bench({ text: local, keys: { LOCAL_API_KEY: "key" } });

		const models = await listModels(firstProvider(now()), now().found, fetch);

		expect(models).toStrictEqual(["llama3.3", "qwen3"]);
		expect(seen[0]?.[0]).toBe("http://localhost:11434/v1/models");
		expect(seen[0]?.[1].get("authorization")).toBe("Bearer key");
		expect(seen[0]?.[1].get("x-team")).toBe("a");
	});

	it("gives the server's answer as the reason when it refuses", async () => {
		const { now } = await bench({ text: local });

		const asked = listModels(firstProvider(now()), now().found, nowhere);

		await expect(asked).rejects.toThrow("404 no such page");
	});
});
