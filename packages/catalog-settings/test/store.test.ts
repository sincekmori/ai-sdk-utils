// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { FetchFunction } from "ai-sdk-catalog";
import { describe, expect, it } from "vitest";

import { createSettings, type Host, memoryHost, type Seed, type Store } from "../src/index.ts";
import { draft, network, roles, textOf, urlOf } from "./bench.ts";

// The settings as a store: what it holds between the file and the screen, and
// what it asks of the outside after a change.

/** A fetch for the tests that must send nothing. */
const silent: FetchFunction = () => Promise.reject(new Error("Nothing may be sent here."));

/** A store on a config kept in memory, read once. */
const opened = async (
	seed: Seed,
	fetch: FetchFunction = silent,
): Promise<{ store: Store; host: Host }> => {
	const host: Host = { ...memoryHost(seed), fetch };
	const store = createSettings({ host, roles });
	await store.get().reload();
	await store.idle();
	return { store, host };
};

const openai = { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" };
const sameModel = textOf({
	providers: { openai },
	roles: { default: "openai:gpt-6-luna", analysis: "openai:gpt-6-luna" },
});

describe("calling the models of the roles", () => {
	it("calls nothing when the settings are opened", async () => {
		const { fetch, seen } = network("sk-right");

		const { store } = await opened(
			{ text: sameModel, keys: { OPENAI_API_KEY: "sk-right" } },
			fetch,
		);

		expect(seen).toStrictEqual([]);
		expect(store.get().verdicts).toStrictEqual({});
	});

	it("calls one model once for the roles that say the same thing", async () => {
		const { fetch, seen } = network("sk-right");
		const { store } = await opened({ text: sameModel }, fetch);

		await store.get().setKeys({ OPENAI_API_KEY: "sk-right" });
		await store.idle();

		expect(seen.map(({ url, body }) => [url, body.model])).toStrictEqual([
			["https://api.openai.com/v1/responses", "gpt-6-luna"],
		]);
		expect(store.get().verdicts).toStrictEqual({
			default: { pending: false, reason: undefined },
			analysis: { pending: false, reason: undefined },
		});
	});

	it("takes the answer a model already gave for a role that comes to say the same thing", async () => {
		const { fetch, seen } = network("sk-right");
		const { store } = await opened(
			{ text: sameModel, keys: { OPENAI_API_KEY: "sk-right" } },
			fetch,
		);

		await store.get().setRole("default", "openai:gpt-6.3-astra");
		await store.idle();
		await store.get().setRole("analysis", "openai:gpt-6.3-astra");
		await store.idle();

		expect(seen.map(({ body }) => body.model)).toStrictEqual(["gpt-6.3-astra"]);
		expect(store.get().verdicts).toStrictEqual({
			default: { pending: false, reason: undefined },
			analysis: { pending: false, reason: undefined },
		});
	});

	it("calls a model again that gave no answer before", async () => {
		const { fetch, seen } = network("sk-right");
		const { store } = await opened(
			{ text: sameModel, keys: { OPENAI_API_KEY: "sk-wrong" } },
			fetch,
		);

		await store.get().setRole("default", "openai:gpt-6.3-astra");
		await store.idle();
		await store.get().setRole("analysis", "openai:gpt-6.3-astra");
		await store.idle();

		expect(seen.map(({ body }) => body.model)).toStrictEqual(["gpt-6.3-astra", "gpt-6.3-astra"]);
	});

	it("calls only the model of the role that changed, and says why it did not answer", async () => {
		const { fetch, seen } = network("sk-right");
		const { store } = await opened(
			{ text: sameModel, keys: { OPENAI_API_KEY: "sk-wrong" } },
			fetch,
		);

		await store.get().setRole("analysis", "openai:gpt-6.3-astra");
		await store.idle();

		expect(seen.map(({ body }) => body.model)).toStrictEqual(["gpt-6.3-astra"]);
		expect(store.get().verdicts).toStrictEqual({
			analysis: { pending: false, reason: "401 Incorrect API key provided." },
		});
	});
});

describe("asking a server for its models", () => {
	it("asks once, and not again while nothing about the provider changes", async () => {
		const asked: string[] = [];
		const fetch: FetchFunction = (input) => {
			asked.push(urlOf(input));
			return Promise.resolve(Response.json({ data: [{ id: "llama3.3" }] }));
		};
		const local = { vendor: "openai", baseURL: "http://localhost:11434/v1" };

		const { store } = await opened({ text: textOf({ providers: { local } }) }, fetch);
		await store.get().reload();
		await store.idle();

		expect(asked).toStrictEqual(["http://localhost:11434/v1/models"]);
		expect(store.get().listed).toStrictEqual({ local: { models: ["llama3.3"] } });
		expect(store.get().offered.local).toStrictEqual(["llama3.3"]);
	});
});

describe("holding what is not saved yet", () => {
	it("gives the same settings until something changes, and tells who listens when it does", async () => {
		const { store } = await opened({});
		const before = store.get();
		const told: number[] = [];
		const stop = store.subscribe(() => {
			told.push(told.length);
		});

		store.get().showJson(true);
		stop();
		store.get().showJson(false);

		expect(before.json.shown).toBe(false);
		expect(told).toStrictEqual([0]);
		expect(store.get()).toBe(store.get());
		expect(store.get()).not.toBe(before);
	});

	it("shows in the form what was changed as text, and saves it only when asked", async () => {
		const { store, host } = await opened({ keys: { OPENAI_API_KEY: "key" } });

		store.get().showJson(true);
		store.get().typeJson(textOf({ providers: { openai } }));
		store.get().showJson(false);
		const unsaved = store.get();
		const fileBefore = await host.load();
		await store.get().saveJson();
		const fileAfter = await host.load();

		expect(unsaved).toMatchObject({ dirty: true, json: { shown: false } });
		expect(unsaved.providers.map(({ name }) => name)).toStrictEqual(["openai"]);
		expect(fileBefore.text).toBe("");
		expect(JSON.parse(fileAfter.text)).toStrictEqual({ providers: { openai }, roles: {} });
		expect(store.get().dirty).toBe(false);
	});

	it("keeps text that is no config where it is, with what stands against it", async () => {
		const { store } = await opened({});

		store.get().showJson(true);
		store.get().typeJson('{ "providers": {');
		store.get().showJson(false);

		expect(store.get().json.shown).toBe(true);
		expect(store.get().json.problem).toBeDefined();
		expect(store.get().dirty).toBe(false);
	});

	it("shows the open form's provider in the text, and takes its key when the text is saved", async () => {
		const { store, host } = await opened({});

		store.get().setPending({ draft: draft({ apiKey: "sk-typed" }) });
		store.get().showJson(true);
		const { text } = store.get().json;
		await store.get().saveJson();

		expect(JSON.parse(text)).toStrictEqual({ providers: { openai }, roles: {} });
		expect(text).not.toContain("sk-typed");
		await expect(host.lookup(["OPENAI_API_KEY"])).resolves.toStrictEqual({
			OPENAI_API_KEY: "sk-typed",
		});
		expect(store.get().pending).toBeUndefined();
		expect(store.get().json.shown).toBe(true);
	});

	it("goes back to the form when the saved text names a key nobody has entered", async () => {
		const { store } = await opened({});

		store.get().showJson(true);
		store.get().typeJson(textOf({ providers: { openai } }));
		await store.get().saveJson();

		expect(store.get().json.shown).toBe(false);
		expect(store.get().providers.map(({ missing }) => missing)).toStrictEqual([["OPENAI_API_KEY"]]);
	});

	it("shows a file the form cannot work with as text, and nothing else", async () => {
		const { store } = await opened({ text: textOf({ providers: { mistral: {} } }) });

		store.get().showJson(false);

		expect(store.get().json).toMatchObject({ shown: true, only: true, unsaved: false });
		expect(store.get().json.problem).toContain('No vendor "mistral"');
	});
});

/** A host with a way to the browser, and the pages it was asked to show. */
const browsing = (base: Host): { host: Host; shown: string[] } => {
	const shown: string[] = [];
	const open = (url: string): Promise<void> => {
		shown.push(url);
		return Promise.resolve();
	};
	return { host: { ...base, open }, shown };
};

describe("following a link of the screen", () => {
	const page = "https://sincekmori.github.io/ai-sdk-utils/catalog/configuration/";

	it("leaves the link to the window when the host says no way to the browser", async () => {
		const { store } = await opened({});

		expect(store.get().open(page)).toBeUndefined();
	});

	it("shows the page the way the host says", async () => {
		const { host, shown } = browsing(memoryHost());
		const store = createSettings({ host, roles });

		const refusal = await store.get().open(page);

		expect(shown).toStrictEqual([page]);
		expect(refusal).toBeUndefined();
	});

	it("gives the reason the host could not, in the host's own words", async () => {
		const host: Host = {
			...memoryHost(),
			open: () => Promise.reject(new Error("The system has no browser.")),
		};
		const store = createSettings({ host, roles });

		const refusal = await store.get().open(page);

		expect(refusal).toStrictEqual({ reason: "The system has no browser." });
	});

	it("goes by the host the app has now", async () => {
		const { store, host: without } = await opened({});
		const { host, shown } = browsing(without);

		store.use({ host, roles });
		await store.get().open(page);
		store.use({ host: without, roles });

		expect(shown).toStrictEqual([page]);
		expect(store.get().open(page)).toBeUndefined();
	});
});
