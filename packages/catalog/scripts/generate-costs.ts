// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";

import type { ModelCosts } from "../src/costs.ts";
import type { ModelCost } from "../src/schema.ts";

// Writes src/costs.json: the models.dev price sheets of the language models of
// the vendors listed below, each vendor's newest first, so a model whose config
// states no `cost` still has one in `describe`, and a program that offers a
// vendor's models has them in the order a person looks for them.
// Refresh the prices with
//
//   pnpm generate-costs
//
// The file is data, the same for every language: a catalog in another language
// can copy it from this repository instead of asking models.dev itself.
//
// Nothing is imported at run time but Node's own modules (the two type imports
// are erased), so the weekly workflow runs this on a bare checkout. What a
// price may be is `ModelCostSchema`'s to say: the tests hold the written file
// to it, so a models.dev unit mix-up fails CI instead of shipping.

const API_URL = "https://models.dev/api.json";

/**
 * The vendors whose sheets ship, by the provider id models.dev gives each. A
 * model of any other vendor has a price only when its config states one. To
 * price another vendor out of the box, add its id here: the table is part of
 * every bundle, so it holds a chosen few rather than all of models.dev.
 */
const vendors = [
	"anthropic",
	"openai",
	"mistral",
	"cohere",
	"groq",
	"xai",
	"deepseek",
	"perplexity",
	"google",
] as const;

/** models.dev's name for each price, and the name it has in a config's `cost`. */
const buckets = [
	["input", "input"],
	["output", "output"],
	["cache_read", "cacheRead"],
	["cache_write", "cacheWrite"],
] as const;

const isTable = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Whether models.dev lists a model as a language model: one it gives no other
 * `type` (embedding, image, speech, realtime), and whose output is text and
 * nothing else. The sheets are priced per token of a language model, and what
 * the table holds is what a role of an app can be given.
 */
function isLanguageModel(model: Record<string, unknown>): boolean {
	const outputs = isTable(model.modalities) ? model.modalities.output : undefined;
	return model.type === undefined && Array.isArray(outputs) && outputs.join(",") === "text";
}

/** One model's sheet. Undefined for a model without a price, and for one that is no language model. */
function sheetOf(id: string, model: unknown): ModelCost | undefined {
	if (!isTable(model) || !isTable(model.cost) || !isLanguageModel(model)) {
		return undefined;
	}
	const sheet: ModelCost = {};
	for (const [theirs, ours] of buckets) {
		const price = model.cost[theirs];
		if (price !== undefined) {
			if (typeof price !== "number") {
				throw new TypeError(`models.dev: the "${theirs}" price of "${id}" is not a number.`);
			}
			sheet[ours] = price;
		}
	}
	return Object.keys(sheet).length > 0 ? sheet : undefined;
}

/** The day models.dev says a model came out, as `YYYY-MM-DD`. Empty when it says none. */
const releasedOn = (model: unknown): string =>
	isTable(model) && typeof model.release_date === "string" ? model.release_date : "";

/**
 * One vendor's sheets in a models.dev dump, the newest model first. Models of
 * one day stand with the shorter id first, which puts a model before its
 * variants (`-mini`, `-healthcare`), and then by id. A model with no day comes
 * last.
 */
function sheetsOf(provider: unknown): Record<string, ModelCost> {
	const models = isTable(provider) && isTable(provider.models) ? provider.models : {};
	const newestFirst = Object.keys(models).toSorted(
		(one, other) =>
			releasedOn(models[other]).localeCompare(releasedOn(models[one])) ||
			one.length - other.length ||
			one.localeCompare(other),
	);
	const sheets: Record<string, ModelCost> = {};
	for (const id of newestFirst) {
		const sheet = sheetOf(id, models[id]);
		if (sheet !== undefined) {
			sheets[id] = sheet;
		}
	}
	return sheets;
}

/**
 * The price sheets in a models.dev dump, for the vendors given by id.
 *
 * What is asked for and nowhere to be found stops the build: a vendor's priced
 * models, or a kind of price. Nobody reads a refresh before it is merged, so a
 * table with such a hole in it (models.dev renamed a field, say) would ship as
 * it is.
 */
function buildCosts(api: unknown, ids: readonly string[] = vendors): ModelCosts {
	const dump = isTable(api) ? api : {};
	const costs: ModelCosts = {};
	for (const vendor of ids) {
		const sheets = sheetsOf(dump[vendor]);
		if (Object.keys(sheets).length === 0) {
			throw new Error(`models.dev has no priced language model for "${vendor}".`);
		}
		costs[vendor] = sheets;
	}
	const allSheets = Object.values(costs).flatMap((sheets) => Object.values(sheets));
	const priced = new Set(allSheets.flatMap((sheet) => Object.keys(sheet)));
	const gone = buckets.filter(([, ours]) => !priced.has(ours)).map(([theirs]) => `"${theirs}"`);
	if (gone.length > 0) {
		throw new Error(`models.dev prices nothing as ${gone.join(", ")} any more.`);
	}
	return costs;
}

/** The milliseconds to wait before each further try of a download: about a minute in all. */
const pauses = [1000, 2000, 4000, 8000, 16_000, 32_000];

/**
 * Downloads JSON, and tries again when the server is busy or the connection
 * breaks: nobody watches the weekly run, and a refresh that fails waits for the
 * next week. An answer that asking again will not change (a page that is gone)
 * ends it at once.
 */
async function download(
	url: string,
	waits: readonly number[] = pauses,
	send: (url: string) => Promise<Response> = fetch,
): Promise<unknown> {
	const [wait, ...later] = waits;
	let final = wait === undefined;
	try {
		const response = await send(url);
		if (response.ok) {
			return await response.json();
		}
		const { status, statusText } = response;
		final ||= status < 500 && status !== 408 && status !== 429;
		throw new Error(`GET ${url} failed: ${status} ${statusText}`);
	} catch (error) {
		if (final) {
			throw error;
		}
		console.warn(`${String(error)}; trying again in ${wait} ms`);
	}
	await setTimeout(wait);
	return download(url, later, send);
}

if (process.argv[1] === import.meta.filename) {
	const costs = buildCosts(await download(API_URL));
	const out = join(import.meta.dirname, "..", "src", "costs.json");
	// The layout the formatter keeps, so the file passes `pnpm format:check` as written.
	await writeFile(out, `${JSON.stringify(costs, undefined, 2)}\n`);
	console.log(`wrote ${out}`);
}

export { buildCosts, download };
