// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// Where the screen's link to the documentation leads.

/**
 * The documentation site of ai-sdk-catalog. The Tauri plugin opens the pages
 * under this address and no others: it is `SITE` in `plugin/src/docs.rs`, and
 * a test holds the two together.
 */
const site = "https://sincekmori.github.io/ai-sdk-utils/";

/**
 * The page that explains the config file, with configs to start from, in each
 * language the documentation is written in. The screen's link leads to the
 * English page unless its labels name another.
 */
const configGuides = {
	en: `${site}catalog/configuration/`,
	ja: `${site}ja/catalog/configuration/`,
} as const;

export { configGuides, site };
