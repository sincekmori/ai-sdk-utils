/** A language the documentation is written in, as Starlight takes it. */
interface Locale {
	dir?: "rtl";
	/** The language's name in the language itself, for the language selector. */
	label: string;
	/** The language tag of its pages. */
	lang: string;
}

/** The languages by code, which is the first part of a page's path and the name of the language's folder. */
const locales: Record<string, Locale> = {
	ar: { label: "العربية", lang: "ar", dir: "rtl" },
	de: { label: "Deutsch", lang: "de" },
	en: { label: "English", lang: "en" },
	es: { label: "Español", lang: "es" },
	fa: { label: "فارسی", lang: "fa", dir: "rtl" },
	fr: { label: "Français", lang: "fr" },
	he: { label: "עברית", lang: "he", dir: "rtl" },
	id: { label: "Bahasa Indonesia", lang: "id" },
	it: { label: "Italiano", lang: "it" },
	ja: { label: "日本語", lang: "ja" },
	ko: { label: "한국어", lang: "ko" },
	pl: { label: "Polski", lang: "pl" },
	"pt-br": { label: "Português (Brasil)", lang: "pt-BR" },
	ru: { label: "Русский", lang: "ru" },
	th: { label: "ไทย", lang: "th" },
	tr: { label: "Türkçe", lang: "tr" },
	vi: { label: "Tiếng Việt", lang: "vi" },
	"zh-hans": { label: "简体中文", lang: "zh-CN" },
	"zh-hant": { label: "繁體中文", lang: "zh-TW" },
};

/** The language a page is shown in when the reader's own is not there. */
const defaultLocale = "en";

/**
 * The codes by language tag, in lower case: each under itself, and under the
 * tags that are read as it. Any Portuguese is the Brazilian one. Chinese that
 * names no script is Simplified, and Traditional where that is what is
 * written: Taiwan, Hong Kong and Macau.
 */
const byTag = new Map([
	...Object.keys(locales).map((code): [string, string] => [code, code]),
	["pt", "pt-br"],
	["zh", "zh-hans"],
	["zh-hk", "zh-hant"],
	["zh-mo", "zh-hant"],
	["zh-tw", "zh-hant"],
]);

/** The code for a language tag in lower case, or nothing when the documentation is not written in that language. */
const codeFor = (tag: string): string | undefined => {
	const cut = tag.lastIndexOf("-");
	// The whole tag first, then the tag without its last part, down to its first part.
	return byTag.get(tag) ?? (cut === -1 ? undefined : codeFor(tag.slice(0, cut)));
};

/** The code of the first language in the reader's order of preference that the documentation is written in. */
const preferredLocale = (tags: readonly string[]): string =>
	tags.map((tag) => codeFor(tag.toLowerCase())).find((code) => code !== undefined) ?? defaultLocale;

export { defaultLocale, locales, preferredLocale };
