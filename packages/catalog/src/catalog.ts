// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import {
	type EmbeddingModelV4,
	type ImageModelV4,
	type LanguageModelV4,
	NoSuchModelError,
	type ProviderV4,
} from "@ai-sdk/provider";
import type { FetchFunction } from "@ai-sdk/provider-utils";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";

import { type Config, follow, namedModels, parseConfig } from "./config.ts";
import { modelCosts } from "./costs.ts";
import { envFields, fillEnv, fromEnvironment, type Lookup } from "./env.ts";
import { route } from "./route.ts";
import {
	type ModelCost,
	type ModelKey,
	ModelKeySchema,
	type ModelSettings,
	type Route,
	spelledOut,
} from "./schema.ts";
import { defined, merge, own } from "./tables.ts";

type ModelType = "embeddingModel" | "imageModel" | "languageModel";

/**
 * A vendor's provider factory, such as `createOpenAI` or `createGoogle`. Any
 * function that takes settings and returns an AI SDK provider fits.
 */
export type VendorFactory = (settings: never) => ProviderV4;

/** Options for {@link createCatalog}. */
export interface CatalogOptions {
	/**
	 * The vendors this app can speak to, by the name a config's `vendor` uses.
	 * A config can only reach what is listed here, so list every vendor the app
	 * is meant to support, not only the ones it uses today.
	 */
	vendors: Readonly<Record<string, VendorFactory>>;
	/**
	 * Finds the value of a `{env:NAME}` in the config. Default: the environment
	 * variable of that name. An app without environment variables (a GUI app, a
	 * web page) passes its own, backed by wherever it keeps secrets. It is called
	 * each time a model is asked for, once for every `{env:NAME}` of its provider.
	 */
	env?: Lookup;
	/** The fetch every provider's requests are sent with. It sees the final URL. */
	fetch?: FetchFunction;
	/** Roles the app depends on. A config that lacks one, or cannot serve it, is refused at once. */
	requiredRoles?: readonly string[];
}

/** What the config says about one model. */
export interface ModelInfo {
	/** Its address, `"provider:model"`. */
	key: ModelKey;
	provider: string;
	model: string;
	/** The route that serves it, when its provider has routes. */
	route?: string;
	vendor: string;
	/** The id the vendor's SDK is given. */
	as: string;
	/** Its name in the gateway's URL. */
	slug: string;
	api?: string;
	/**
	 * The effective default call settings: the provider's, with the model's on
	 * top, and the role's on top of those when the model was asked for by role.
	 */
	settings?: ModelSettings;
	/**
	 * Its price sheet: the config's `cost`, or else the one models.dev lists for
	 * the vendor and `as` (a snapshot that ships with this package).
	 */
	cost?: ModelCost;
}

/**
 * A standard AI SDK provider over everything a config describes. A model is
 * asked for by role (`"fast"`) or by address (`"openai:gpt-6-astra"`), through
 * a direct call or `languageModel`, `embeddingModel` and `imageModel`.
 */
export interface Catalog extends ProviderV4 {
	(id: string): LanguageModelV4;
	/** What the config says about the model behind a role or an address. */
	describe(id: string): ModelInfo;
	/** The names of the config's providers. */
	providers(): string[];
	/** The names of the config's roles. */
	roles(): string[];
	/**
	 * The addresses of the models the config names, of one provider or of all:
	 * the ones listed under `models`, then the ones only a role points at. A
	 * model needs no naming to be used, so this is not all a provider serves.
	 */
	configuredModels(provider?: string): ModelKey[];
}

/**
 * Builds a {@link Catalog} from a config.
 *
 * The config is validated here, at run time: the `Config` type is for editor
 * completion when a config is written in code, and data parsed from a file gets
 * the same checks. Invalid input throws one readable error that lists every
 * issue with its path.
 *
 * Nothing else happens until a model is asked for: no key is read, no vendor is
 * touched and no request is made. So a config may hold providers this app never
 * uses, whose key it lacks or whose vendor it does not provide.
 *
 * @example
 * ```ts
 * import { createGoogle } from "@ai-sdk/google";
 * import { createOpenAI } from "@ai-sdk/openai";
 * import { generateText } from "ai";
 * import { createCatalog } from "ai-sdk-catalog";
 *
 * const ai = createCatalog(config, {
 *   vendors: { google: createGoogle, openai: createOpenAI },
 * });
 *
 * await generateText({ model: ai("fast"), prompt: "Hello!" }); // a role
 * await generateText({ model: ai("openai:gpt-6-astra"), prompt: "Hello!" }); // an address
 * ```
 */
export function createCatalog(config: Config, options: CatalogOptions): Catalog {
	const parsed = parseConfig(config);
	if (parsed.config === undefined) {
		throw new Error(parsed.problem);
	}
	const { providers, roles = {} } = parsed.config;
	const { vendors, env = fromEnvironment } = options;

	/** Follows a role or an address to its model and the route that serves it. */
	const find = (id: string, modelType: ModelType): { info: ModelInfo; fields: Route } => {
		const missing = (message: string): NoSuchModelError =>
			new NoSuchModelError({ modelId: id, modelType, message });
		// What has the form of an address is one. Anything else is a role, which
		// may bring settings of its own.
		const role = ModelKeySchema.safeParse(id).success ? id : own(roles, id);
		if (role === undefined) {
			throw missing(`No role "${id}".`);
		}
		const { model: key, settings: ofRole } = spelledOut(role);
		const found = follow(providers, key);
		if (typeof found === "string") {
			throw missing(found);
		}
		const { providerId, modelId, provider, name, fields, model } = found;
		const vendor = fields.vendor ?? name ?? providerId;
		const as = model?.as ?? modelId;
		const info = defined<ModelInfo>({
			key: `${providerId}:${modelId}`,
			provider: providerId,
			model: modelId,
			route: name,
			vendor,
			as,
			slug: model?.slug ?? modelId,
			api: model?.api ?? fields.api,
			settings: merge(merge(provider.settings, model?.settings), ofRole) as
				| ModelSettings
				| undefined,
			cost: model?.cost ?? own(own(modelCosts, vendor), as),
		});
		return { info, fields };
	};

	/** The app's factory for a vendor, or the reason `needing` cannot be served. */
	const factoryOf = (vendor: string, needing: string): ((settings: object) => ProviderV4) => {
		const factory = own(vendors, vendor);
		if (factory === undefined) {
			throw new Error(
				`${needing} needs the vendor "${vendor}", which this app does not provide (it provides: ${Object.keys(vendors).join(", ")}).`,
			);
		}
		return factory as (settings: object) => ProviderV4;
	};

	/** The vendor's provider for one model: through `route` when the config describes a gateway. */
	const providerOf = (info: ModelInfo, fields: Route): ProviderV4 => {
		const factory = factoryOf(info.vendor, `"${info.key}"`);
		// `{env:NAME}` is for where a value from outside may stand: an address, a
		// key, a header, a query value, an option of the vendor. The shape of the
		// layout (`path`, `methods`) and the names are read as written.
		const { path, methods } = fields;
		const stated = Object.fromEntries(envFields.map((field) => [field, fields[field]])) as Route;
		const filled = fillEnv(stated, env, (name) => {
			throw new Error(
				`Provider "${info.provider}" needs "${name}", but no value was found for it.`,
			);
		});
		const { baseURL, apiKey, headers, query, options: extra } = filled;
		const settings = defined({
			...extra,
			baseURL,
			// An endpoint of its own with no key gets an empty key: the vendor's SDK
			// must not fall back to its own environment variable, whose key is
			// another's.
			apiKey: apiKey ?? (baseURL === undefined ? undefined : ""),
			headers,
			fetch: options.fetch,
		});
		if (baseURL === undefined || (path === undefined && query === undefined)) {
			return factory(settings);
		}
		const models = { [info.as]: info.slug };
		return route(factory, { ...settings, baseURL, path, methods, query, models });
	};

	const languageModel = (id: string): LanguageModelV4 => {
		const { info, fields } = find(id, "languageModel");
		const { api = "languageModel", settings } = info;
		const provider = providerOf(info, fields);
		const create: unknown = Reflect.get(provider, api);
		if (typeof create !== "function") {
			throw new TypeError(`"${info.key}": the vendor "${info.vendor}" has no "${api}" API.`);
		}
		const model = Reflect.apply(create, provider, [info.as]) as LanguageModelV4;
		// The config's default call settings, which a call can still override.
		return settings === undefined
			? model
			: wrapLanguageModel({ model, middleware: defaultSettingsMiddleware({ settings }) });
	};
	const embeddingModel = (id: string): EmbeddingModelV4 => {
		const { info, fields } = find(id, "embeddingModel");
		return providerOf(info, fields).embeddingModel(info.as);
	};
	const imageModel = (id: string): ImageModelV4 => {
		const { info, fields } = find(id, "imageModel");
		return providerOf(info, fields).imageModel(info.as);
	};

	const configuredModels = (providerId?: string): ModelKey[] => {
		if (providerId !== undefined && own(providers, providerId) === undefined) {
			throw new Error(`No provider "${providerId}".`);
		}
		const keys = namedModels(parsed.config);
		return providerId === undefined ? keys : keys.filter((key) => key.startsWith(`${providerId}:`));
	};

	const required = options.requiredRoles ?? [];
	const missing = required.filter((role) => own(roles, role) === undefined);
	if (missing.length > 0) {
		throw new Error(
			`Config roles are missing ${missing.map((role) => `"${role}"`).join(", ")} required by createCatalog's "requiredRoles".`,
		);
	}
	for (const role of required) {
		factoryOf(find(role, "languageModel").info.vendor, `Role "${role}"`);
	}

	return Object.assign((id: string): LanguageModelV4 => languageModel(id), {
		specificationVersion: "v4" as const,
		languageModel,
		embeddingModel,
		imageModel,
		// A copy: what `find` gives is the config's own, and the price table's.
		describe: (id: string): ModelInfo => structuredClone(find(id, "languageModel").info),
		providers: (): string[] => Object.keys(providers),
		roles: (): string[] => Object.keys(roles),
		configuredModels,
	});
}

// Re-exported so callers can type a custom `CatalogOptions.fetch` without
// depending on `@ai-sdk/provider-utils` themselves.
export type { FetchFunction } from "@ai-sdk/provider-utils";
