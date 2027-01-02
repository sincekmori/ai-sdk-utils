// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { access, readFile } from "node:fs/promises";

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

	it.each(Object.entries(shipped))(
		"leads to a page the documentation has in the language: %s",
		async (name, { configGuideUrl }) => {
			// The documentation's code for a language is its name here in lower case: "pt-br" for ptBR.
			const code = name.replace(/[A-Z].*/u, (rest) => `-${rest.toLowerCase()}`);
			const source = `../../../docs/src/content/docs/${code}/catalog/configuration.mdx`;

			expect(configGuideUrl).toBe(`${site}${code}/catalog/configuration/`);
			await expect(access(new URL(source, import.meta.url))).resolves.toBeUndefined();
		},
	);

	it("leads to the site whose pages the Tauri plugin opens", async () => {
		// The plugin is Rust and names the site itself: the two are held together here.
		const plugin = await readFile(new URL("../plugin/src/docs.rs", import.meta.url), "utf8");
		const named = /^const SITE: &str = "(?<site>[^"]*)";$/mu.exec(plugin);

		expect(named?.groups?.site).toBe(site);
	});
});
