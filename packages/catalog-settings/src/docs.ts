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
 * The page that explains the config file, with configs to start from, in the
 * language of a code such as "fr" or "pt-br", which is the first part of a
 * page's path on the site.
 */
const configGuideIn = (code: string): string => `${site}${code}/catalog/configuration/`;

/** The same page with no language said: the site leads on to the one the reader's browser asks for. */
const configGuide = `${site}catalog/configuration/`;

export { configGuide, configGuideIn, site };
