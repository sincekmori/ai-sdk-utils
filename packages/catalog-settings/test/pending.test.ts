// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { repended, typedKeys, unanswered, withPending } from "../src/pending.ts";
import { bench, draft, textOf } from "./bench.ts";

// The form and the config as text are two views of one thing: what is typed
// into the form shows in the text before it is saved, and comes back from it.

describe("the open provider form, as config", () => {
	it("shows a new provider the way saving the form would write it, key named and not yet typed", async () => {
		const { now } = await bench();
		const pending = { draft: draft({ vendorId: "google", name: "google", baseURL: "" }) };

		const held = withPending(now().data, pending, now());

		expect(held).toStrictEqual({
			providers: { google: { vendor: "google", apiKey: "{env:GOOGLE_API_KEY}" } },
		});
		expect(typedKeys(pending, now())).toStrictEqual({});
	});

	it("gives the key that was typed, under the name the config has for it", async () => {
		const { now } = await bench();
		const pending = { draft: draft({ apiKey: " sk-secret " }) };

		const keys = typedKeys(pending, now());

		expect(keys).toStrictEqual({ OPENAI_API_KEY: "sk-secret" });
	});

	it("shows a change to a provider that is there in its place, with its roles", async () => {
		const { now } = await bench({
			text: textOf({
				providers: { openai: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" } },
				roles: { default: "openai:gpt-6-luna" },
			}),
		});
		const pending = { draft: draft({ name: "main" }), previous: "openai" };

		const held = withPending(now().data, pending, now());

		expect(held).toStrictEqual({
			providers: { main: { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" } },
			roles: { default: "main:gpt-6-luna" },
		});
	});

	it("leaves the config as it is while the form has no vendor, or no name to go under", async () => {
		const { now } = await bench();

		const unchosen = withPending(now().data, {}, now());
		const unnamed = withPending(now().data, { draft: draft({ name: " " }) }, now());

		expect(unchosen).toBe(now().data);
		expect(unnamed).toBe(now().data);
	});
});

describe("the open provider form, after the config changed as text", () => {
	const text = textOf({
		providers: {
			google: { vendor: "google", apiKey: "{env:GOOGLE_API_KEY}", headers: { "x-team": "a" } },
			acme: { vendor: "openai", baseURL: "https://gateway.example.test/v1", api: "chat" },
		},
	});

	it("is the form of the provider that has its name now, with what the text says and the key that was typed", async () => {
		const { now } = await bench({ text });
		const pending = { draft: draft({ vendorId: "google", name: "google", apiKey: "typed" }) };

		const again = repended(pending, now().providers);

		expect(again).toMatchObject({
			previous: "google",
			draft: { name: "google", apiKey: "typed", headers: [{ id: 0, name: "x-team", value: "a" }] },
		});
	});

	it("is closed when the text has no such provider, or one that says more than the form knows", async () => {
		const { now } = await bench({ text });

		const gone = repended({ draft: draft({ name: "openai" }) }, now().providers);
		const beyond = repended({ draft: draft({ name: "acme" }) }, now().providers);

		expect(gone).toBeUndefined();
		expect(beyond).toBeUndefined();
	});
});

describe("the keys a config saved as text still needs", () => {
	it("names the ones nobody has entered, and none when each has a value", () => {
		const text = textOf({
			providers: {
				acme: {
					baseURL: "https://gateway.example.test/{env:ACME_REGION}",
					apiKey: "{env:ACME_API_KEY}",
					routes: { openai: { path: "openai/{model}" } },
				},
			},
		});

		const missing = unanswered(text, { ACME_REGION: "eu" });
		const none = unanswered(text, { ACME_REGION: "eu", ACME_API_KEY: "key" });

		expect(missing).toStrictEqual(["ACME_API_KEY"]);
		expect(none).toStrictEqual([]);
	});
});
