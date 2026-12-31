// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { site } from "../src/docs.ts";
import * as languages from "../src/languages.ts";

// The link of the screen's last row, in every language the screen ships in.

const { labelsFor: _, ...shipped } = languages;

describe("the link to the documentation", () => {
	it("is there in each of the 19 languages, in words of that language's own", () => {
		const words = Object.values(shipped).map(({ configGuide }) => configGuide);

		expect(words).toHaveLength(19);
		expect(new Set(words).size).toBe(19);
		expect(words.every((text) => text.trim() !== "")).toBe(true);
	});

	it("leads to a page of its own in Japanese alone: every other language is left to the English page", () => {
		const own = Object.entries(shipped)
			.map(([name, { configGuideUrl }]) => [name, configGuideUrl])
			.filter(([, address]) => address !== undefined);

		expect(own).toStrictEqual([["ja", `${site}ja/catalog/configuration/`]]);
	});

	it("leads to the site whose pages the Tauri plugin opens", async () => {
		// The plugin is Rust and names the site itself: the two are held together here.
		const plugin = await readFile(new URL("../plugin/src/docs.rs", import.meta.url), "utf8");
		const named = /^const SITE: &str = "(?<site>[^"]*)";$/mu.exec(plugin);

		expect(named?.groups?.site).toBe(site);
	});
});
