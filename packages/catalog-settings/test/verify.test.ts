// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { FetchFunction } from "ai-sdk-catalog";
import { describe, expect, it } from "vitest";

import { type Host, memoryHost, verify } from "../src/index.ts";
import { bench, catalogOf, network, textOf } from "./bench.ts";

// A role's model is really called: through the catalog and the vendor's own
// SDK, up to a fetch that stands in for the network.

const text = textOf({
	providers: {
		openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" },
		local: {
			vendor: "openai",
			baseURL: "http://localhost:11434/v1",
			apiKey: "{env:LOCAL_API_KEY}",
			settings: { providerOptions: { openai: { store: false } } },
		},
	},
	roles: { default: "openai:gpt-6-luna", analysis: "local:llama3.3" },
});

const hostWith = (fetch: FetchFunction, keys: Record<string, string>): Host => ({
	...memoryHost({ text, keys }),
	fetch,
});

describe("calling a role's model", () => {
	it("says nothing when the provider takes the request", async () => {
		const { fetch, seen } = network("sk-right");
		const { now } = await bench({}, hostWith(fetch, { OPENAI_API_KEY: "sk-right" }));

		const reason = await verify(catalogOf(now()), "default");

		expect(reason).toBeUndefined();
		expect(seen).toMatchObject([
			{ url: "https://api.openai.com/v1/responses", authorization: "Bearer sk-right" },
		]);
		expect(seen[0]?.body.model).toBe("gpt-6-luna");
	});

	it("gives the provider's own words when the key is wrong", async () => {
		const { fetch } = network("sk-right");
		const { now } = await bench({}, hostWith(fetch, { OPENAI_API_KEY: "sk-wrong" }));

		const reason = await verify(catalogOf(now()), "default");

		expect(reason).toBe("401 Incorrect API key provided.");
	});

	it("says which key is missing, without sending anything", async () => {
		const { fetch, seen } = network("sk-right");
		const { now } = await bench({}, hostWith(fetch, {}));

		const reason = await verify(catalogOf(now()), "default");

		expect(reason).toContain("OPENAI_API_KEY");
		expect(seen).toStrictEqual([]);
	});

	it("asks a server at another address to keep nothing, and OpenAI's own as its SDK does", async () => {
		const { fetch, seen } = network("key");
		const keys = { OPENAI_API_KEY: "key", LOCAL_API_KEY: "key" };
		const { now } = await bench({}, hostWith(fetch, keys));

		await verify(catalogOf(now()), "analysis");
		await verify(catalogOf(now()), "default");

		expect(seen.map(({ url }) => url)).toStrictEqual([
			"http://localhost:11434/v1/responses",
			"https://api.openai.com/v1/responses",
		]);
		expect(seen[0]?.body.store).toBe(false);
		expect(seen[1]?.body.store).toBeUndefined();
	});
});

/** A network that remembers one header of each request, and answers that it will not go on. */
const hearing = (header: string): { fetch: FetchFunction; said: (string | undefined)[] } => {
	const said: (string | undefined)[] = [];
	const fetch: FetchFunction = (_input, init) => {
		said.push(new Headers(init?.headers).get(header) ?? undefined);
		return Promise.resolve(Response.json({ error: { message: "stop" } }, { status: 400 }));
	};
	return { fetch, said };
};

describe("calling Anthropic's API from a page", () => {
	it("says that calling it directly is meant, which Anthropic asks of a page", async () => {
		const { fetch, said } = hearing("anthropic-dangerous-direct-browser-access");
		const config = {
			providers: { anthropic: { vendor: "anthropic", apiKey: "{env:ANTHROPIC_API_KEY}" } },
			roles: { default: "anthropic:claude-haiku-5-5" },
		};
		const host: Host = {
			...memoryHost({ text: textOf(config), keys: { ANTHROPIC_API_KEY: "key" } }),
			fetch,
		};
		const { now } = await bench({}, host);

		await verify(catalogOf(now()), "default");

		expect(said).toStrictEqual(["true"]);
	});
});
