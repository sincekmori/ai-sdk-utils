// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { Labels } from "./labels.ts";
import { ar, de, en, es, fa, fr, he } from "./languages/a-h.ts";
import { id, it, ja, ko, pl, ptBR } from "./languages/i-p.ts";
import { ru, th, tr, vi, zhHans, zhHant } from "./languages/r-z.ts";

// The languages the screen ships in, a few to a file in `languages/`, and
// the function that picks one by its tag. An app with another language
// passes its own `Labels`, written the same way.

/**
 * The languages by tag, in lower case: each under its own tag, and under the
 * tags that are read as it. Any Portuguese is the Brazilian one. Chinese that
 * names no script is Simplified, and Traditional where that is what is
 * written: Taiwan, Hong Kong and Macau.
 */
const byTag = new Map<string, Labels>(
	Object.entries({
		ar,
		de,
		en,
		es,
		fa,
		fr,
		he,
		id,
		it,
		ja,
		ko,
		pl,
		pt: ptBR,
		"pt-br": ptBR,
		ru,
		th,
		tr,
		vi,
		zh: zhHans,
		"zh-hans": zhHans,
		"zh-hant": zhHant,
		"zh-hk": zhHant,
		"zh-mo": zhHant,
		"zh-tw": zhHant,
	}),
);

/** The screen's words for a language tag such as "ja", "pt-BR" or "zh-Hant". English when the screen does not speak it. */
const labelsFor = (locale: string): Labels => {
	const tag = locale.toLowerCase();
	const cut = tag.lastIndexOf("-");
	// The whole tag first, then the tag without its last part, down to its first part.
	return byTag.get(tag) ?? (cut === -1 ? en : labelsFor(tag.slice(0, cut)));
};

export { ar, de, en, es, fa, fr, he } from "./languages/a-h.ts";
export { id, it, ja, ko, pl, ptBR } from "./languages/i-p.ts";
export { ru, th, tr, vi, zhHans, zhHant } from "./languages/r-z.ts";
export { labelsFor };
