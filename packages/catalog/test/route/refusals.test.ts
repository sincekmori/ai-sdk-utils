// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { route } from "../../src/route.ts";
import { recorder } from "../network.ts";
import { createFake } from "./fake-vendor.ts";

// What `route` refuses, against a stand-in vendor: a model id that could point
// a URL somewhere else, and a route that cannot work as written.

const baseURL = "https://gateway.example.com/v1";

describe("a model id that is not plain URL path text", () => {
	const strays = [
		"../admin",
		"a/./b",
		"gpt?x=1",
		"gpt#x",
		String.raw`a\b`,
		"%2e%2e/admin",
		"a b",
		"",
	];

	it.each(strays)("is refused before any request is made: %j", (modelId) => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "openai/{model}", fetch });

		expect(() => provider(modelId)).toThrow(
			new TypeError(
				`Cannot route model "${modelId}": its id and its name on the gateway must be plain URL path text.`,
			),
		);
		expect(calls).toHaveLength(0);
	});

	it("is refused for the gateway's name of a model too", () => {
		const provider = route(createFake, {
			baseURL,
			path: "google/{model}:{method}",
			models: { flash: "../admin" },
		});

		expect(() => provider("flash")).toThrow(TypeError);
	});

	it("is not what an id with dots, colons, slashes or an at sign is", async () => {
		const { calls, fetch } = recorder();
		const provider = route(createFake, { baseURL, path: "m/{model}", fetch });
		const ids = ["us.anthropic.claude-3:0", "accounts/acme/models/x", "ft:gpt-6:org::id", "v@001"];

		await Promise.all(ids.map((id) => provider(id).request("/chat")));

		expect(calls.map((call) => call.url)).toStrictEqual(ids.map((id) => `${baseURL}/m/${id}/chat`));
	});
});

describe("a mistake in the route", () => {
	it("is reported for a placeholder that is not filled in", () => {
		expect(() => route(createFake, { baseURL, path: "openai/{slug}" })).toThrow(
			new TypeError(
				'Unknown placeholder "{slug}" in path "openai/{slug}": only "{model}" and "{method}" are filled in.',
			),
		);
	});

	it("is reported for method names without a method in the path", () => {
		expect(() =>
			route(createFake, { baseURL, path: "openai/{model}", methods: { a: "b" } }),
		).toThrow(
			new TypeError('"methods" renames the "{method}" of the path, but "openai/{model}" has none.'),
		);
	});

	it("is reported for an API the vendor's provider does not have", () => {
		const options = { baseURL, path: "openai/{model}", api: "tools" as "chat" };

		expect(() => route(createFake, options)).toThrow(
			new TypeError('The provider has no "tools" API.'),
		);
	});
});
