// @ts-check
import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLlmsTxt from "starlight-llms-txt";

import { defaultLocale, locales } from "./src/locales.ts";

const site = "https://sincekmori.github.io";
const base = "/ai-sdk-utils";

// A line break inside a paragraph is shown as a space, which Chinese and Japanese
// do not put between their own letters or around their punctuation.
const needlessBreak =
	/(?<=[\u3000-\u303F\uFF00-\uFFEF])\n|\n(?=[\u3000-\u303F\uFF00-\uFFEF])|(?<=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])\n(?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])/gu;

const languageTags = Object.fromEntries(
	Object.entries(locales).map(([code, { lang }]) => [code, lang]),
);

// https://astro.build/config
export default defineConfig({
	site,
	base,
	// GitHub Pages answers a path without its last slash with a redirect to the one with it.
	trailingSlash: "always",
	markdown: {
		processor: satteri({
			// A translated heading states the id of the English one (`## 検証 {#validation}`),
			// so a link to a section leads to it in every language.
			features: { attributes: true },
			mdastPlugins: [
				{
					name: "join-cjk-lines",
					text(node, context) {
						// The letter on the other side of a break may be a link's or a bold word's.
						const siblings = context.parent(node).children;
						const index = context.indexOf(node) ?? 0;
						const [before = "", after = ""] = [siblings[index - 1], siblings[index + 1]].map(
							(sibling) => (sibling === undefined ? "" : context.textContent(sibling)),
						);
						const first = before.slice(-1);
						const last = after.slice(0, 1);
						const joined = `${first}${node.value}${last}`.replaceAll(needlessBreak, "");
						context.setField(
							node,
							"value",
							joined.slice(first.length, joined.length - last.length),
						);
					},
				},
			],
		}),
	},
	integrations: [
		starlight({
			title: "ai-sdk-utils",
			description: "Companion libraries for the Vercel AI SDK.",
			social: [
				{ icon: "github", label: "GitHub", href: "https://github.com/sincekmori/ai-sdk-utils" },
			],
			editLink: {
				baseUrl: "https://github.com/sincekmori/ai-sdk-utils/edit/main/docs/",
			},
			defaultLocale,
			locales,
			customCss: ["./src/styles/custom.css"],
			sidebar: [
				{
					label: "ai-sdk-catalog",
					// Each is labelled with its page's title, in the reader's language.
					items: ["catalog/getting-started", "catalog/configuration", "catalog/reference"],
				},
				{
					label: "ai-sdk-catalog-settings",
					items: [
						"catalog-settings/getting-started",
						"catalog-settings/using-the-screen",
						"catalog-settings/free-ai",
					],
				},
			],
			// /llms.txt, /llms-small.txt, /llms-full.txt — generated into dist/ at
			// build time (never committed), so LLMs can read the docs as Markdown.
			// A picture of the settings screen (settings-screen.astro) leaves its caption there alone.
			plugins: [starlightLlmsTxt({ customSelectors: { all: ["[inert]"] } })],
		}),
		// Starlight brings a sitemap of its own unless there is one here. This one
		// leaves out the paths with no language, which only redirect.
		sitemap({
			filter: (page) =>
				Object.keys(locales).some((code) => page.startsWith(`${site}${base}/${code}/`)),
			i18n: { defaultLocale, locales: languageTags },
		}),
	],
});
