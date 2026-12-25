// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// A stand-in for an `@ai-sdk/*` vendor factory, shaped like the real ones: a
// callable provider with model-creating methods, plus members that name no
// model. Its models send requests the way a vendor SDK does (the instance's
// base URL followed by the vendor's own path, through the instance's fetch),
// so the tests can see where `route` sends them.

const tools = { search: (): string => "search" };

/** The settings of the fake vendor's factory. */
export interface FakeSettings {
	baseURL?: string;
	fetch?: typeof fetch;
	apiKey?: string;
	headers?: Record<string, string>;
}

/** A model of the fake vendor. */
export interface FakeModel {
	/** The provider method that created the model. */
	api: string;
	modelId: string;
	/** The settings of the provider instance behind the model. */
	settings: FakeSettings;
	/** Sends a request to the instance's base URL followed by `path`. */
	request: (path: string, init?: RequestInit) => Promise<Response>;
	/** Sends the same request as a `Request` object. */
	requestObject: (path: string, init?: RequestInit) => Promise<Response>;
	/** Fetches a URL outside the vendor's API, as an SDK does to download a file. */
	download: (url: string) => Promise<Response>;
	doGenerate: () => void;
	doStream: () => void;
}

/** A model factory that also carries a method of its own. */
export interface FakeRealtime {
	(modelId: string): FakeModel;
	describe: () => string;
}

/** The provider the fake vendor's factory returns. */
export interface FakeProvider {
	(modelId: string): FakeModel;
	specificationVersion: "v4";
	languageModel: (modelId: string) => FakeModel;
	chat: (modelId: string) => FakeModel;
	responses: (modelId: string) => FakeModel;
	embeddingModel: (modelId: string) => Omit<FakeModel, "doGenerate" | "doStream">;
	image: (modelId: string, settings?: { size: string }) => { modelId: string; size?: string };
	realtime: FakeRealtime;
	files: () => Pick<FakeModel, "request">;
	tools: { search: () => string };
	speechModel?: (modelId: string) => FakeModel;
}

/** Creates the fake vendor's provider, like `createOpenAI` or `createGoogle` would. */
export function createFake(settings: FakeSettings = {}): FakeProvider {
	const request = (path: string, init?: RequestInit): Promise<Response> =>
		(settings.fetch ?? globalThis.fetch)(`${settings.baseURL}${path}`, init);
	const requestObject = (path: string, init?: RequestInit): Promise<Response> =>
		(settings.fetch ?? globalThis.fetch)(new Request(`${settings.baseURL}${path}`, init));
	const download = (url: string): Promise<Response> => (settings.fetch ?? globalThis.fetch)(url);
	const model =
		(api: string) =>
		(modelId: string): FakeModel => ({
			api,
			modelId,
			settings,
			request,
			requestObject,
			download,
			doGenerate: (): void => undefined,
			doStream: (): void => undefined,
		});

	return Object.assign(model("default"), {
		specificationVersion: "v4" as const,
		languageModel: model("default"),
		chat: model("chat"),
		responses: model("responses"),
		embeddingModel: model("embedding"),
		image: (modelId: string, imageSettings?: { size: string }) => ({
			modelId,
			size: imageSettings?.size,
		}),
		realtime: Object.assign(model("realtime"), { describe: (): string => "realtime" }),
		files: () => ({ request }),
		tools,
	});
}
