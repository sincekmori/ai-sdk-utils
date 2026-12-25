// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import * as z from "zod";

import { modelCosts } from "../src/costs.ts";
import { type Config, createCatalog, ModelCostSchema } from "../src/index.ts";

// A model's price: the config's own, or else the sheet of the snapshot that
// ships with the package. Assertions compare against the snapshot itself, and
// name the model by it, so a price refresh never breaks them: nobody reads a
// refresh before it is merged.

/** A model the snapshot lists for Anthropic. */
const [claude = ""] = Object.keys(modelCosts.anthropic ?? {});

/**
 * What the config's schema has against the snapshot, one line per price it
 * refuses, naming the vendor, the model and the bucket. This is the check of
 * a refresh's content: its pull request is merged once CI passes.
 */
function refused(): string[] {
	const sheets = z.record(z.string(), z.record(z.string(), ModelCostSchema));
	const issues = sheets.safeParse(modelCosts).error?.issues ?? [];
	return issues.map((issue) => `${issue.path.join(" / ")}: ${issue.message}`);
}

const config: Config = {
	providers: {
		acme: {
			baseURL: "https://gateway.example.com",
			routes: { anthropic: { path: "anthropic/{model}" } },
			models: {
				sonnet: { as: claude },
				pinned: { as: claude, cost: { input: 1, output: 2 } },
			},
		},
		anthropic: {},
		local: { vendor: "ollama" },
		odd: { vendor: "constructor" },
	},
};
// Describing a model asks no vendor for anything, so the app needs none here.
const ai = createCatalog(config, { vendors: {} });

describe("a model's price", () => {
	it("is the snapshot's sheet for its vendor and the id the vendor's SDK is given", () => {
		const sheet = modelCosts.anthropic?.[claude];

		expect(sheet).toBeDefined();
		expect(ai.describe("acme:sonnet").cost).toStrictEqual(sheet);
		expect(ai.describe(`anthropic:${claude}`).cost).toStrictEqual(sheet);
	});

	it("is a copy of that sheet, so no caller can change the snapshot through it", () => {
		const sheet = modelCosts.anthropic?.[claude];

		expect(ai.describe(`anthropic:${claude}`).cost).not.toBe(sheet);
	});

	it("is the config's own when it states one", () => {
		expect(ai.describe("acme:pinned").cost).toStrictEqual({ input: 1, output: 2 });
	});

	it("is absent for a model the snapshot does not list", () => {
		expect(ai.describe("anthropic:claude-imaginary-9")).not.toHaveProperty("cost");
	});

	it("is absent for a vendor the snapshot does not hold", () => {
		expect(ai.describe(`local:${claude}`)).not.toHaveProperty("cost");
	});

	it("is not an inherited property under a vendor's or a model's name", () => {
		expect(ai.describe("odd:name")).not.toHaveProperty("cost");
		expect(ai.describe("anthropic:toString")).not.toHaveProperty("cost");
	});
});

describe("the snapshot", () => {
	it("holds at least one priced model for every vendor in it", () => {
		const counts = Object.values(modelCosts).map((byModel) => Object.keys(byModel).length);

		expect(counts.length).toBeGreaterThan(0);
		expect(Math.min(...counts)).toBeGreaterThan(0);
	});

	it("holds nothing the config would refuse: the four buckets, each a sane price", () => {
		expect(refused()).toStrictEqual([]);
	});
});
