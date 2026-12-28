// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

type Fetch = typeof globalThis.fetch;
type Callable = (...args: unknown[]) => unknown;

/** The two settings every vendor factory has, and the only two `route` fills in itself. */
interface Routable {
	baseURL?: string;
	fetch?: Fetch;
}

/** What a provider method returns when it creates a language model. */
interface LanguageModelLike {
	doGenerate: unknown;
	doStream: unknown;
}

/** `names[key]` when it is listed, otherwise `key` itself. */
const rename = (names: Record<string, string> | undefined, key: string): string =>
	names !== undefined && Object.hasOwn(names, key) ? names[key] : key;

/**
 * Whether `name` can stand in a URL path as it is: only the characters a path
 * segment may hold unescaped (RFC 3986 `pchar`) and "/", and no "." or ".."
 * segment. Such a name cannot point a URL anywhere but below its place.
 */
const isPathText = (name: string): boolean =>
	/^[\w\-.~!$&'()*+,;=:@/]+$/u.test(name) &&
	!name.split("/").some((part) => part === "." || part === "..");

const urlOf = (input: Parameters<Fetch>[0]): string =>
	input instanceof Request ? input.url : input.toString();

/** The same request at another URL. */
const readdress = (input: Parameters<Fetch>[0], url: string): Parameters<Fetch>[0] =>
	input instanceof Request ? new Request(url, input) : url;

/**
 * The names of the methods of provider `P` that create a language model, e.g.
 * `"chat" | "responses" | "completion" | "languageModel"` for the OpenAI
 * provider. Any name when the provider is not known.
 */
export type LanguageModelApi<P> = unknown extends P
	? string
	: {
			[K in keyof P]: P[K] extends (modelId: string) => infer M
				? // A method that only throws returns `never`, which would pass as anything.
					[M] extends [never]
					? never
					: [M] extends [LanguageModelLike]
						? K
						: never
				: never;
		}[keyof P] &
			string;

/** Where one vendor's API lives on a gateway. */
export interface Layout<P = unknown> {
	/** The gateway's base URL, e.g. `"https://gateway.example.com/v1"`. */
	baseURL: string;
	/**
	 * The path of a model below `baseURL`. `{model}` stands for the model's name.
	 *
	 * - `"openai/{model}"`: the vendor's own path follows it, giving
	 *   `.../openai/gpt-6-astra/chat/completions`.
	 * - `"google/{model}:{method}"`: for a vendor whose own URLs end in
	 *   `{model}:{method}` (Google). The path then replaces the vendor's, giving
	 *   `.../google/gemini-3.8-flash:generateContent`.
	 *
	 * Left out, models live at `baseURL` itself, as they do at the vendor's own
	 * endpoint.
	 */
	path?: string;
	/**
	 * The gateway's names for the vendor's methods, by the vendor's name, e.g.
	 * `{ streamGenerateContent: "customStreamGenerateContent" }`. Needs
	 * `{method}` in `path`. A method not listed keeps its name.
	 */
	methods?: Record<string, string>;
	/**
	 * The gateway's names for models, by the id the vendor's SDK is given, e.g.
	 * `{ "claude-sonnet-5-5": "sonnet" }`. Only the URL changes: the SDK still
	 * works with the id it was given. A model not listed keeps its id.
	 */
	models?: Record<string, string>;
	/**
	 * Query parameters set on the URL of every request to the gateway, e.g.
	 * `{ "api-version": "2026-01-01" }`. A parameter the vendor's SDK already
	 * put in the URL is replaced.
	 */
	query?: Record<string, string>;
	/**
	 * Which of the vendor's APIs a direct call and `languageModel()` use, e.g.
	 * `"chat"` for a gateway that serves OpenAI's Chat Completions API only.
	 * Default: the vendor's own choice.
	 */
	api?: LanguageModelApi<P>;
	/**
	 * The fetch every request is sent with. It sees the gateway's URL and the
	 * vendor SDK's untouched headers and body. Default: the global `fetch`.
	 */
	fetch?: Fetch;
}

/** The options of {@link route}: the vendor factory's own settings plus the {@link Layout}. */
export type RouteOptions<S, P> = Omit<S, keyof Layout> & Layout<P>;

/**
 * What is wrong with a gateway's layout, as a sentence, or undefined when
 * `route` takes it. The rules are stated here only: `route` throws the
 * sentence, and a config is checked against them before any model is asked for.
 */
export function layoutProblem(path = "", methods?: Record<string, string>): string | undefined {
	const stray = /\{(?!(?:model|method)\})[^{}]*\}/u.exec(path)?.[0];
	if (stray !== undefined) {
		return `Unknown placeholder "${stray}" in path "${path}": only "{model}" and "{method}" are filled in.`;
	}
	return methods !== undefined && !path.includes("{method}")
		? `"methods" renames the "{method}" of the path, but "${path}" has none.`
		: undefined;
}

/**
 * Returns the vendor's own provider, reached through a gateway that lays out
 * its URLs differently.
 *
 * Pass the vendor's factory (`createOpenAI`, `createGoogle`, ...) and its usual
 * settings together with a {@link Layout}. The result has the vendor provider's
 * type and behaves like it: call it, or use `languageModel`, `embeddingModel`,
 * `chat`, `tools` and the rest. Whatever is asked for with a model id sends its
 * requests to that model's place on the gateway.
 *
 * Nothing in a request is parsed or changed except its URL.
 *
 * @example
 * ```ts
 * import { createGoogle } from "@ai-sdk/google";
 * import { createOpenAI } from "@ai-sdk/openai";
 * import { route } from "ai-sdk-catalog";
 *
 * const gateway = { baseURL: "https://gateway.example.com/v1", apiKey: "..." };
 *
 * const gpt = route(createOpenAI, { ...gateway, path: "openai/{model}", api: "chat" });
 * const gemini = route(createGoogle, {
 *   ...gateway,
 *   path: "google/{model}:{method}",
 *   methods: { streamGenerateContent: "customStreamGenerateContent" },
 * });
 *
 * gpt("gpt-6-astra"); // POST .../openai/gpt-6-astra/chat/completions
 * gemini("gemini-3.8-flash"); // POST .../google/gemini-3.8-flash:generateContent
 * ```
 */
export function route<S extends Routable | undefined, P extends object>(
	factory: (settings: S) => P,
	options: RouteOptions<NonNullable<S>, P>,
): P {
	const { baseURL, path = "", methods, models, query, api, fetch: custom, ...settings } = options;

	const problem = layoutProblem(path, methods);
	if (problem !== undefined) {
		throw new TypeError(problem);
	}
	const replacesPath = path.includes("{method}");

	const base = baseURL.replace(/\/+$/u, "");
	const layout = path.replace(/^\/+/u, "");
	// Only a request to the gateway is ever touched. A vendor's SDK sends other
	// requests through the same fetch (it downloads a file from a URL, say), and
	// those go out as they are.
	const isGateway = (url: string): boolean => url.startsWith(`${base}/`);
	// One pass with a function, so a name is inserted literally: a "$" in it is
	// no replacement pattern, and a "{method}" in it is no placeholder.
	const place = (model: string, method = ""): string => {
		const filled = layout.replaceAll(/\{(?:model|method)\}/gu, (placeholder) =>
			placeholder === "{model}" ? model : method,
		);
		return filled === "" ? base : `${base}/${filled}`;
	};

	// The last hop of every request. The fetch is looked up per request, so a
	// global `fetch` patched after `route` ran is still honored. URLs are handled
	// as text throughout, so a relative base URL (a same-origin proxy in a
	// browser) works as well.
	const extra = Object.entries(query ?? {});
	const send: Fetch = (input, init) => {
		const doFetch = custom ?? globalThis.fetch;
		const url = urlOf(input).replace(/#.*$/u, "");
		if (extra.length === 0 || !isGateway(url)) {
			return doFetch(input, init);
		}
		const at = url.indexOf("?");
		const params = new URLSearchParams(at === -1 ? "" : url.slice(at + 1));
		for (const [name, value] of extra) {
			params.set(name, value);
		}
		const location = at === -1 ? url : url.slice(0, at);
		return doFetch(readdress(input, `${location}?${params.toString()}`), init);
	};

	// For a path with "{method}": a request whose URL ends in "/{model}:{method}"
	// moves to the gateway's path, keeping its query. Anything else the model's
	// instance sends (polling an operation, say) is passed on as it is.
	const moved =
		(modelId: string, name: string): Fetch =>
		(input, init) => {
			const found = /^(?<head>[^?#]*):(?<method>\w+)(?<rest>(?:[?#].*)?)$/u.exec(
				urlOf(input),
			)?.groups;
			if (found === undefined || !isGateway(found.head) || !found.head.endsWith(`/${modelId}`)) {
				return send(input, init);
			}
			const url = place(name, rename(methods, found.method)) + found.rest;
			return send(readdress(input, url), init);
		};

	const create = (url: string, sendWith: Fetch): P =>
		factory({ ...settings, baseURL: url, fetch: sendWith } as unknown as S);

	// The vendor's provider for one model. The model's name is settled here, so
	// no request has to be read to find it. Nothing is kept: making an instance
	// costs less than a microsecond, and model ids may be unbounded.
	const instanceFor = (modelId: string): P => {
		const name = rename(models, modelId);
		// Both end up in a URL (the id in the vendor's own, for a path with
		// "{method}"), and a model id may come from outside the program.
		if (!isPathText(modelId) || !isPathText(name)) {
			throw new TypeError(
				`Cannot route model "${modelId}": its id and its name on the gateway must be plain URL path text.`,
			);
		}
		return replacesPath ? create(base, moved(modelId, name)) : create(place(name), send);
	};

	// The vendor's provider at the gateway's base URL: it answers everything that
	// names no model (`tools`, `files()`, ...) and gives the result its shape.
	const plain = create(base, send);
	if (api !== undefined && typeof Reflect.get(plain, api) !== "function") {
		throw new TypeError(`The provider has no "${api}" API.`);
	}

	// A call that names a model is answered by that model's instance.
	const call = (member: PropertyKey | undefined, args: unknown[]): unknown => {
		const [modelId] = args;
		const owner = typeof modelId === "string" ? instanceFor(modelId) : plain;
		const target: unknown = member === undefined ? owner : Reflect.get(owner, member);
		return Reflect.apply(target as Callable, owner, args);
	};

	return new Proxy(plain, {
		apply: (_target, _self, args: unknown[]) => call(api, args),
		get: (target, key): unknown => {
			const member: unknown = Reflect.get(target, key);
			// What every function has (`call`, `bind`, `hasOwnProperty`, ...) is not
			// the vendor's: it is handed out as it is, and so acts on the result.
			if (typeof member !== "function" || member === Reflect.get(Function.prototype, key)) {
				return member;
			}
			const used = key === "languageModel" && api !== undefined ? api : key;
			return new Proxy(member, {
				apply: (_target, _self, args: unknown[]) => call(used, args),
			});
		},
	});
}
