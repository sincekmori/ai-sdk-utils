import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { defaultLocale, locales } from "../src/locales.ts";

// Generates the ai-sdk-catalog configuration reference page in every language
// from packages/catalog/schema.json, so the docs never drift from the shipped
// schema. The words are in reference/<language>.json: en.json is the source of
// truth, and whatever a translation leaves out falls back to English. The
// output pages are gitignored and rebuilt by `pnpm dev` / `pnpm build` /
// `pnpm typecheck`.

interface SchemaNode {
	$defs?: Record<string, SchemaNode>;
	$ref?: string;
	additionalProperties?: SchemaNode | boolean;
	anyOf?: SchemaNode[];
	enum?: string[];
	items?: SchemaNode;
	properties?: Record<string, SchemaNode>;
	required?: string[];
	type?: string;
}

/** What a page says, in one language. A `{name}` in a text is filled in when the page is written. */
interface Words {
	/** What each field of the schema is for, by its path. */
	fields: Record<string, string>;
	page: {
		allowedValues: string;
		arrayOf: string;
		description: string;
		fieldDescription: string;
		generatedNote: string;
		intro: string;
		jsonObject: string;
		jsonValue: string;
		mapOf: string;
		property: string;
		required: string;
		sameProperties: string;
		seeBelow: string;
		title: string;
		topLevelHeading: string;
		type: string;
	};
}

const scriptsDir = import.meta.dirname;
const repoRoot = join(scriptsDir, "..", "..");
const contentDir = join(scriptsDir, "..", "src", "content", "docs");

const schemaUrl =
	"https://github.com/sincekmori/ai-sdk-utils/blob/main/packages/catalog/schema.json";

async function readJson<T>(path: string): Promise<T> {
	return JSON.parse(await readFile(path, "utf8")) as T;
}

function readWords(code: string): Promise<Words> {
	return readJson<Words>(join(scriptsDir, "reference", `${code}.json`));
}

/** A text with its `{name}` filled in. */
function fill(text: string, name: string, value: string): string {
	return text.replaceAll(`{${name}}`, () => value);
}

const root = await readJson<SchemaNode>(join(repoRoot, "packages", "catalog", "schema.json"));
const english = await readWords(defaultLocale);

/** Follows a `$ref` into `$defs` (single level — the schema has no ref chains). */
function resolve(node: SchemaNode): SchemaNode {
	if (node.$ref === undefined) {
		return node;
	}
	const name = node.$ref.split("/").at(-1) ?? "";
	const def = root.$defs?.[name];
	if (def === undefined) {
		throw new Error(`Unresolvable $ref: ${node.$ref}`);
	}
	return def;
}

/** The schema encodes "any JSON value" as an `anyOf` over the primitive types. */
function isJsonValue(node: SchemaNode): boolean {
	const types = new Set((node.anyOf ?? []).map((entry) => entry.type));
	return types.has("string") && types.has("number") && types.has("boolean") && types.has("null");
}

function objectValues(node: SchemaNode): SchemaNode | undefined {
	const values = node.additionalProperties;
	return typeof values === "object" ? values : undefined;
}

function typeLabel(rawNode: SchemaNode, words: Words): string {
	const node = resolve(rawNode);
	if (isJsonValue(node)) {
		return words.page.jsonValue;
	}
	if (node.enum !== undefined) {
		return "enum";
	}
	// A union that is not "any JSON value".
	if (node.anyOf !== undefined) {
		return node.anyOf.map((entry) => typeLabel(entry, words)).join(" / ");
	}
	if (node.type === "array") {
		return node.items === undefined
			? "array"
			: fill(words.page.arrayOf, "type", typeLabel(node.items, words));
	}
	if (node.type === "object" && node.properties === undefined) {
		const values = objectValues(node);
		if (values !== undefined) {
			const resolved = resolve(values);
			return isJsonValue(resolved)
				? words.page.jsonObject
				: fill(words.page.mapOf, "type", typeLabel(values, words));
		}
	}
	return node.type ?? "unknown";
}

/**
 * Field paths that en.json does not describe — fails the build at the end.
 * The root section ("") is exempt by design: the page intro covers it.
 */
const missingDescriptions = new Set<string>();

function descriptionFor(path: string, { fields }: Words): string {
	// A route takes over its provider's fields, and so their descriptions.
	const text = fields[path] ?? fields[path.replace(".routes.*.", ".")];
	if (text === undefined && path !== "") {
		missingDescriptions.add(path);
	}
	return text ?? "";
}

// ---------------------------------------------------------------------------
// Collect one documentation section per object-with-properties in the schema,
// in depth-first order so parents precede their children.

interface Section {
	node: SchemaNode;
	path: string;
}

const sections: Section[] = [];

function visit(rawNode: SchemaNode, path: string): void {
	const node = resolve(rawNode);
	if (isJsonValue(node)) {
		return;
	}
	if (node.anyOf !== undefined) {
		// A union: document each object member at the same path; scalar members
		// need no section.
		for (const entry of node.anyOf) {
			visit(entry, path);
		}
		return;
	}
	if (node.type === "array" && node.items !== undefined) {
		visit(node.items, `${path}[]`);
		return;
	}
	if (node.type !== "object") {
		return;
	}
	if (node.properties !== undefined) {
		sections.push({ node, path });
		for (const [key, child] of Object.entries(node.properties)) {
			visit(child, path === "" ? key : `${path}.${key}`);
		}
		return;
	}
	const values = objectValues(node);
	if (values !== undefined) {
		visit(values, `${path}.*`);
	}
}

visit(root, "");

const sectionPaths = new Set(sections.map((section) => section.path));

/** The section documenting a table row's value type, if one exists. */
function childSection(path: string): string | undefined {
	return [path, `${path}[]`, `${path}.*`].find((candidate) => sectionPaths.has(candidate));
}

// ---------------------------------------------------------------------------
// Rendering.

function renderRow(section: Section, entry: [string, SchemaNode], words: Words): string {
	const [key, child] = entry;
	const childPath = section.path === "" ? key : `${section.path}.${key}`;
	let description = descriptionFor(childPath, words);
	const resolved = resolve(child);
	if (resolved.enum !== undefined) {
		const values = resolved.enum.map((value) => `\`${value}\``).join(", ");
		description = `${description} ${fill(words.page.allowedValues, "values", values)}`.trim();
	}
	const target = childSection(childPath);
	if (target !== undefined) {
		description = `${description} ${fill(words.page.seeBelow, "path", target)}`.trim();
	}
	const required = section.node.required?.includes(key) === true ? "✓" : "";
	const cells = [
		`\`${key}\``,
		`\`${typeLabel(child, words)}\``,
		required,
		description.replaceAll("|", String.raw`\|`), // escape table-cell pipes
	];
	return `| ${cells.join(" | ")} |`;
}

function renderSection(section: Section, words: Words, rendered: Map<string, string>): string[] {
	const heading =
		section.path === ""
			? `## ${words.page.topLevelHeading} {#top-level-fields}`
			: `## \`${section.path}\``;
	const intro = descriptionFor(section.path, words);
	const lines = [heading, "", ...(intro === "" ? [] : [intro, ""])];

	// Identically-shaped objects (a model's settings and its provider's) are
	// documented once and referenced afterwards.
	const shape = JSON.stringify(section.node);
	const original = rendered.get(shape);
	if (original !== undefined) {
		return [...lines, fill(words.page.sameProperties, "path", original), ""];
	}
	rendered.set(shape, section.path);

	const rows = Object.entries(section.node.properties ?? {}).map((entry) =>
		renderRow(section, entry, words),
	);
	const { fieldDescription, property, required, type } = words.page;
	return [
		...lines,
		`| ${property} | ${type} | ${required} | ${fieldDescription} |`,
		"| --- | --- | --- | --- |",
		...rows,
		"",
	];
}

function renderPage(words: Words): string {
	const rendered = new Map<string, string>();
	const lines = [
		"---",
		`title: ${JSON.stringify(words.page.title)}`,
		`description: ${JSON.stringify(words.page.description)}`,
		// The source .mdx is gitignored, so Starlight's edit link would 404.
		"editUrl: false",
		"---",
		"",
		"{/* GENERATED FILE - DO NOT EDIT. Run `pnpm --filter docs generate-reference`. */}",
		"",
		":::note",
		fill(words.page.generatedNote, "schemaUrl", schemaUrl),
		":::",
		"",
		words.page.intro,
		"",
		...sections.flatMap((section) => renderSection(section, words, rendered)),
	];
	return `${lines.join("\n").trimEnd()}\n`;
}

await Promise.all(
	Object.keys(locales).map(async (code) => {
		const own = await readWords(code);
		const words: Words = {
			fields: { ...english.fields, ...own.fields },
			page: { ...english.page, ...own.page },
		};
		const file = join(contentDir, code, "catalog", "reference.mdx");
		await mkdir(dirname(file), { recursive: true });
		await writeFile(file, renderPage(words));
		console.log(`wrote ${file}`);
	}),
);

// Fail loudly so a new schema field cannot land undocumented.
if (missingDescriptions.size > 0) {
	throw new Error(
		`reference/en.json is missing entries for: ${[...missingDescriptions].toSorted().join(", ")}`,
	);
}
