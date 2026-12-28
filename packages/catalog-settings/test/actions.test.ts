// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { bench, draft, textOf } from "./bench.ts";

describe("adding a provider", () => {
	it("names the key in the config and keeps its value in the key store", async () => {
		const { act, file, now, host } = await bench();

		const refusal = await act().saveProvider(draft({ apiKey: "sk-secret" }));

		expect(refusal).toBeUndefined();
		expect(file()).toStrictEqual({
			providers: { openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" } },
		});
		expect(now().text).not.toContain("sk-secret");
		await expect(host.lookup(["OPENAI_API_KEY"])).resolves.toStrictEqual({
			OPENAI_API_KEY: "sk-secret",
		});
	});

	it("writes what differs from the vendor's own: the address, the options, the headers", async () => {
		const { act, file } = await bench();

		await act().saveProvider(
			draft({
				vendorId: "anthropic",
				name: "work",
				apiKey: "key",
				baseURL: "https://proxy.example.test/anthropic/",
				headers: [
					{ id: 0, name: "x-team", value: "a" },
					{ id: 1, name: "", value: "" },
				],
			}),
		);

		expect(file()).toStrictEqual({
			providers: {
				work: {
					vendor: "anthropic",
					baseURL: "https://proxy.example.test/anthropic",
					apiKey: "{env:WORK_API_KEY}",
					headers: { "x-team": "a" },
				},
			},
		});
	});

	it("takes a second entry of a vendor at another address, with no key, and tells OpenAI's SDK to keep nothing there", async () => {
		const { act, file } = await bench();
		await act().saveProvider(draft({ apiKey: "sk-secret", options: { organization: "org-1" } }));

		const refusal = await act().saveProvider(
			draft({ name: "ollama", baseURL: "http://localhost:11434/v1" }),
		);

		expect(refusal).toBeUndefined();
		expect(file()).toStrictEqual({
			providers: {
				openai: {
					vendor: "openai",
					apiKey: "{env:OPENAI_API_KEY}",
					options: { organization: "org-1" },
				},
				ollama: {
					vendor: "openai",
					baseURL: "http://localhost:11434/v1",
					settings: { providerOptions: { openai: { store: false } } },
				},
			},
		});
	});

	it("refuses what the form itself can tell is wrong, and writes nothing", async () => {
		const { act, now } = await bench();
		await act().saveProvider(draft({ apiKey: "sk-secret" }));
		const before = now().text;

		const taken = await act().saveProvider(draft({ apiKey: "another" }));
		const unnamed = await act().saveProvider(draft({ name: " ", apiKey: "key" }));
		const colon = await act().saveProvider(draft({ name: "a:b", apiKey: "key" }));
		const keyless = await act().saveProvider(draft({ name: "second" }));
		const noUrl = await act().saveProvider(draft({ name: "local", baseURL: "localhost" }));

		expect([taken, unnamed, colon, keyless, noUrl]).toStrictEqual([
			{ name: "taken" },
			{ name: "required" },
			{ name: "invalid" },
			{ apiKey: "required" },
			{ baseURL: "invalid" },
		]);
		expect(now().text).toBe(before);
	});

	it("says why when the key store refuses, and leaves the config as it was", async () => {
		const { act, now } = await bench({ keyRefusal: "The keychain is locked." });

		const refusal = await act().saveProvider(draft({ apiKey: "sk-secret" }));

		expect(refusal).toStrictEqual({ reason: "The keychain is locked." });
		expect(now().text).toBe("");
	});
});

describe("changing a provider", () => {
	const seed = {
		text: textOf({
			providers: {
				openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" },
				ollama: { vendor: "openai", baseURL: "http://localhost:11434/v1" },
			},
			roles: {
				default: "openai:gpt-6-luna",
				analysis: { model: "openai:gpt-6.1-sol", settings: { temperature: 0 } },
			},
		}),
		keys: { OPENAI_API_KEY: "sk-secret" },
	};

	it("gives it another name in place, and its roles follow", async () => {
		const { act, file } = await bench(seed);

		const refusal = await act().saveProvider(draft({ name: "main" }), "openai");

		expect(refusal).toBeUndefined();
		expect(file()).toStrictEqual({
			providers: {
				main: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" },
				ollama: { vendor: "openai", baseURL: "http://localhost:11434/v1" },
			},
			roles: {
				default: "main:gpt-6-luna",
				analysis: { model: "main:gpt-6.1-sol", settings: { temperature: 0 } },
			},
		});
	});

	it("keeps the stored key when none is typed, and replaces it when one is", async () => {
		const { act, host } = await bench(seed);

		await act().saveProvider(draft({ options: { project: "p-1" } }), "openai");
		const kept = await host.lookup(["OPENAI_API_KEY"]);
		await act().saveProvider(draft({ apiKey: "sk-new" }), "openai");
		const replaced = await host.lookup(["OPENAI_API_KEY"]);

		expect(kept).toStrictEqual({ OPENAI_API_KEY: "sk-secret" });
		expect(replaced).toStrictEqual({ OPENAI_API_KEY: "sk-new" });
	});

	it("takes it away with its key and the roles that pointed at it", async () => {
		const { act, file, host } = await bench(seed);

		const refusal = await act().removeProvider("openai");

		expect(refusal).toBeUndefined();
		expect(file()).toStrictEqual({
			providers: { ollama: { vendor: "openai", baseURL: "http://localhost:11434/v1" } },
			roles: {},
		});
		await expect(host.lookup(["OPENAI_API_KEY"])).resolves.toStrictEqual({});
	});
});

describe("giving a role a model", () => {
	const seed = {
		text: textOf({
			providers: { openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" } },
			roles: { analysis: { model: "openai:gpt-6.1-sol", settings: { temperature: 0 } } },
		}),
	};

	it("writes the address, and keeps the settings of a role that has some", async () => {
		const { act, file } = await bench(seed);

		await act().setRole("default", "openai:gpt-6-luna");
		await act().setRole("analysis", "openai:gpt-6-luna");

		expect(file()).toMatchObject({
			roles: {
				default: "openai:gpt-6-luna",
				analysis: { model: "openai:gpt-6-luna", settings: { temperature: 0 } },
			},
		});
	});

	it("takes a role out when it is left to the default", async () => {
		const { act, file } = await bench(seed);

		await act().setRole("analysis");

		expect(file()).toMatchObject({ roles: {} });
	});
});

describe("saving the config as text", () => {
	it("takes a config as it is written", async () => {
		const { act, now } = await bench();
		const text =
			'{ "providers": { "acme": { "vendor": "openai", "baseURL": "https://gateway.example.test/v1", "api": "chat" } } }';

		const refusal = await act().saveText(text);

		expect(refusal).toBeUndefined();
		expect(now().text).toBe(text);
		expect(now().providers.map(({ name, simple }) => [name, simple])).toStrictEqual([
			["acme", false],
		]);
	});

	it("refuses a text that is not JSON, in the parser's words", async () => {
		const { act, now } = await bench();

		const refusal = await act().saveText('{ "providers": {');

		expect(refusal?.reason).toMatch(/JSON/u);
		expect(now().text).toBe("");
	});

	it("refuses what the library has against a config, each complaint with its place", async () => {
		const { act } = await bench();

		const refusal = await act().saveText(
			textOf({
				providers: { acme: { vendor: "openai", baseUrl: "https://gateway.example.test/v1" } },
				roles: { default: "compan:fast-model" },
			}),
		);

		expect(refusal?.reason).toContain('Unrecognized key: "baseUrl"');
		expect(refusal?.reason).toContain("at providers.acme");
		expect(refusal?.reason).toContain('No provider "compan"');
	});

	it("stores the keys it is handed with the text, each only when the config names it", async () => {
		const { act, host } = await bench();
		const text = textOf({
			providers: { google: { vendor: "google", apiKey: "{env:GOOGLE_API_KEY}" } },
		});

		const refusal = await act().saveText(text, { GOOGLE_API_KEY: "typed", OTHER: "left out" });

		expect(refusal).toBeUndefined();
		await expect(host.lookup(["GOOGLE_API_KEY", "OTHER"])).resolves.toStrictEqual({
			GOOGLE_API_KEY: "typed",
		});
	});

	it("forgets a key the saved text no longer names, and keeps one it still names", async () => {
		const google = { vendor: "google", apiKey: "{env:GOOGLE_API_KEY}" };
		const { act, host } = await bench({
			text: textOf({
				providers: { openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" }, google },
			}),
			keys: { OPENAI_API_KEY: "sk-secret", GOOGLE_API_KEY: "g-secret" },
		});

		const refusal = await act().saveText(textOf({ providers: { google } }));

		expect(refusal).toBeUndefined();
		await expect(host.lookup(["OPENAI_API_KEY", "GOOGLE_API_KEY"])).resolves.toStrictEqual({
			GOOGLE_API_KEY: "g-secret",
		});
	});

	it("refuses a vendor this screen does not have", async () => {
		const { act } = await bench();

		const refusal = await act().saveText(textOf({ providers: { mistral: {} } }));

		expect(refusal?.reason).toContain('No vendor "mistral"');
		expect(refusal?.reason).toContain("at providers.mistral");
	});
});
