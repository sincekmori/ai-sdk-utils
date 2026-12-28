// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import * as z from "zod";

/**
 * The shape of a config: everything a schema, and so schema.json, can say about
 * one. What reaches from one part to another (a role to its provider, a model
 * to its route) is checked in config.ts.
 *
 * A gateway's layout is written in the words of `route()` (`baseURL`, `path`,
 * `methods`, `query`), so that part of a config is that function's arguments
 * as data, under a name. Which `@ai-sdk/*` packages exist is not the config's
 * business: `vendor` names one of the factories the app hands to
 * `createCatalog`.
 *
 * Every object is strict: an unknown key fails validation instead of being
 * dropped. The config is plain data (JSON, or built in code), so it works the
 * same in Node and in a browser. Zod v4.
 */

/** A plain JSON object, mirroring the AI SDK's `JSONObject` type. */
const JsonObjectSchema = z.record(z.string(), z.json());

const TextSchema = z.string().min(1);

/**
 * A sane price: nonnegative, and bounded above the most expensive model ever
 * listed on models.dev (a lone $600/1M legacy outlier; current flagships top
 * out around $180/1M), so a unit mix-up (per 1K, per token, cents) fails
 * validation instead of silently inflating every estimate.
 */
const PriceSchema = z
	.number()
	.nonnegative()
	.max(1000, "unrealistically large — prices are USD per 1 MILLION tokens");

/** What the catalog itself hands to a vendor's factory. `options` cannot restate it. */
const ownSettings = new Set(["baseURL", "apiKey", "headers", "fetch"]);

/** The vendor factory's other settings, passed on as they are. */
const OptionsSchema = JsonObjectSchema.superRefine((options, ctx) => {
	const restated = Object.keys(options).filter((key) => ownSettings.has(key));
	if (restated.length > 0) {
		const names = restated.map((key) => `"${key}"`).join(", ");
		ctx.addIssue({
			code: "custom",
			message: `${names} cannot be an option: it is a field of its own.`,
		});
	}
});

/**
 * What is wrong with a role that is neither of the things a role can be. Zod
 * says only "Invalid input" there. The form a role is written in is the one
 * that took the value's type, so that form's complaints are the ones to show;
 * a value no form takes is told what a role is.
 */
function roleProblem(issue: z.core.$ZodRawIssue<z.core.$ZodIssueInvalidUnion>): string {
	const stated = issue.errors
		.filter(
			(form) => !form.some((inner) => inner.code === "invalid_type" && inner.path.length === 0),
		)
		.flat()
		.map((inner) =>
			inner.path.length === 0 ? inner.message : `${z.core.toDotPath(inner.path)}: ${inner.message}`,
		);
	return stated.length > 0
		? stated.join("; ")
		: 'expected "provider:model", or a table with "model"';
}

/**
 * Default AI SDK call settings, baked into the model via
 * `defaultSettingsMiddleware`. They map 1:1 to the parameters `generateText`
 * and `streamText` accept, so anything set here can still be overridden per
 * call. Every field is optional.
 */
export const ModelSettingsSchema = z.strictObject({
	maxOutputTokens: z.number().int().positive().optional(),
	temperature: z.number().optional(),
	topP: z.number().optional(),
	topK: z.number().int().optional(),
	presencePenalty: z.number().optional(),
	frequencyPenalty: z.number().optional(),
	stopSequences: z.array(z.string()).optional(),
	seed: z.number().int().optional(),
	providerOptions: z.record(z.string(), JsonObjectSchema).optional(),
});
export type ModelSettings = z.infer<typeof ModelSettingsSchema>;

/**
 * What one model run costs, in the billing buckets of models.dev: **USD per 1
 * million tokens**, one price per bucket. `input` prices the non-cached input;
 * cache reads and writes are their own buckets, so with token counts kept in
 * the same four buckets a run's cost is Σ tokens[bucket] × cost[bucket] / 1e6.
 * The catalog never computes with it: it is read back through `describe`.
 */
export const ModelCostSchema = z.strictObject({
	input: PriceSchema.optional(),
	output: PriceSchema.optional(),
	cacheRead: PriceSchema.optional(),
	cacheWrite: PriceSchema.optional(),
});
export type ModelCost = z.infer<typeof ModelCostSchema>;

/**
 * Where one vendor's API is, and how it is reached. In `baseURL`, `apiKey`,
 * `headers`, `query` and `options`, `{env:NAME}` stands for a value looked up
 * by name each time a model is asked for.
 */
export const RouteSchema = z.strictObject({
	// Which of the app's vendors speaks to this place. Left out, it is the name
	// of the table these fields are in: the provider `openai` uses "openai".
	vendor: TextSchema.optional(),
	// Left out, the vendor's own endpoint.
	baseURL: TextSchema.optional(),
	// Left out with a `baseURL`, the vendor gets an empty key; without one, the
	// vendor's SDK uses its own default (such as the OPENAI_API_KEY variable).
	apiKey: TextSchema.optional(),
	// Extra request headers. A header named here wins over the SDK's own.
	headers: z.record(TextSchema, TextSchema).optional(),
	// The gateway's layout, in the words of `route()`. All three need a
	// `baseURL`; `methods` also needs "{method}" in `path`.
	path: TextSchema.optional(),
	methods: z.record(TextSchema, TextSchema).optional(),
	query: z.record(TextSchema, z.string()).optional(),
	// Which of the vendor's APIs serves language models: the name of a method of
	// the vendor's provider ("chat").
	api: TextSchema.optional(),
	options: OptionsSchema.optional(),
});
export type Route = z.infer<typeof RouteSchema>;

/** What the config says about one model. Listing a model is only needed to say something about it. */
export const ModelSchema = z.strictObject({
	// Which of the provider's routes serves it. Needed when there are several.
	route: TextSchema.optional(),
	// The id the vendor's SDK is given, when the model goes by another name here.
	as: TextSchema.optional(),
	// The name in the gateway's URL, when that differs. Needs a `path`.
	slug: TextSchema.optional(),
	api: TextSchema.optional(),
	// Merged over the provider's `settings`.
	settings: ModelSettingsSchema.optional(),
	cost: ModelCostSchema.optional(),
});
export type Model = z.infer<typeof ModelSchema>;

/**
 * A provider: one place models are reached at. Its own fields describe that
 * place. When several vendors' APIs live behind it (a gateway), each gets an
 * entry under `routes`, which takes over the provider's fields and overrides
 * the ones it states.
 */
export const ProviderSchema = RouteSchema.extend({
	// Default call settings of every model of this provider.
	settings: ModelSettingsSchema.optional(),
	routes: z.record(TextSchema, RouteSchema).optional(),
	models: z.record(TextSchema, ModelSchema).optional(),
});
export type Provider = z.infer<typeof ProviderSchema>;

/** A model's address: `"provider:model"`, split at the first `:` (a model id may contain more). */
export const ModelKeySchema = z.string().regex(/^[^:]+:./u, 'expected "provider:model"');
export type ModelKey = `${string}:${string}`;

/**
 * A role: the model one use of the app gets. It is the model's address, or a
 * table that names the model and holds the default call settings of that use,
 * which go on top of the provider's and the model's.
 */
export const RoleSchema = z.union(
	[
		ModelKeySchema,
		z.strictObject({ model: ModelKeySchema, settings: ModelSettingsSchema.optional() }),
	],
	{ error: roleProblem },
);
export type Role = z.infer<typeof RoleSchema>;

/**
 * A role spelled out, whichever way it was written: its model's address, the
 * settings it brings, and where in the role that address stands (`at`), for a
 * report about it.
 */
export function spelledOut(role: Role): Exclude<Role, string> & { at: string[] } {
	return typeof role === "string" ? { model: role, at: [] } : { ...role, at: ["model"] };
}

/**
 * A config as far as its shape goes: which providers there are, and which
 * model each role of the app uses. A gateway is one provider with several
 * `routes`; a role is the name the app asks for a model by.
 */
export const ConfigShapeSchema = z.strictObject({
	// A pointer to the JSON Schema, for editors. Ignored here.
	$schema: z.string().optional(),
	providers: z.record(TextSchema, ProviderSchema),
	// The names the app asks for, each pointing at a model.
	roles: z.record(TextSchema, RoleSchema).optional(),
});
export type ConfigShape = z.infer<typeof ConfigShapeSchema>;
