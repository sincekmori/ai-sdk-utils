// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";

import { envNames } from "../src/index.ts";

describe("envNames", () => {
	it("lists each name once, in the order a config writes them", () => {
		const names = envNames({
			providers: {
				openai: { apiKey: "{env:OPENAI_API_KEY}" },
				acme: {
					baseURL: "https://{env:ACME_HOST}/v1",
					headers: { Authorization: "Bearer {env:ACME_KEY}", "x-team": "{env:ACME_TEAM}" },
					query: { "api-version": "{env:ACME_VERSION}" },
					options: { organization: "{env:OPENAI_API_KEY}" },
					routes: { google: { apiKey: "{env:ACME_GOOGLE_KEY}", path: "google/{model}" } },
				},
			},
		});

		expect(names).toStrictEqual([
			"OPENAI_API_KEY",
			"ACME_HOST",
			"ACME_KEY",
			"ACME_TEAM",
			"ACME_VERSION",
			"ACME_GOOGLE_KEY",
		]);
	});

	it("passes over the fields that are read as written", () => {
		const names = envNames({
			providers: { acme: { baseURL: "https://acme.test", path: "{env:NOT_A_VALUE}/{model}" } },
			roles: { chat: "acme:{env:NOR_THIS}" },
		});

		expect(names).toStrictEqual([]);
	});

	it("reads a config that is not valid yet as far as it goes", () => {
		const broken = {
			providers: { openai: "not a table", acme: { apiKey: "{env:ACME_KEY}", routes: 3 } },
		};

		expect(envNames(broken as never)).toStrictEqual(["ACME_KEY"]);
		expect(envNames({})).toStrictEqual([]);
	});
});
