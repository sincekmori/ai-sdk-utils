// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { ProviderV4 } from "@ai-sdk/provider";
import { MockLanguageModelV4 } from "ai/test";

// A stand-in for an `@ai-sdk/*` vendor factory. It keeps a record of every
// model it is asked for, with the settings its provider was created with, so
// the tests can see what the catalog handed to the vendor.

/** The settings a vendor factory is called with. */
export interface FakeSettings {
	baseURL?: string;
	apiKey?: string;
	headers?: Record<string, string>;
	fetch?: typeof fetch;
	[option: string]: unknown;
}

/** One model the fake vendor was asked for. */
export interface Asked {
	/** The provider method that was called. */
	method: string;
	modelId: string;
	/** The settings of the provider instance behind the model. */
	settings: FakeSettings;
}

/** A fake vendor: its factory, and what was asked of it so far. */
export interface FakeVendor {
	factory: (settings: FakeSettings) => ProviderV4;
	asked: Asked[];
}

/** A fake vendor whose provider has the given methods on top of the standard three. */
export function fakeVendor(name: string, extraMethods: readonly string[] = []): FakeVendor {
	const asked: Asked[] = [];
	const factory = (settings: FakeSettings): ProviderV4 => {
		const create =
			(method: string) =>
			(modelId: string): MockLanguageModelV4 => {
				asked.push({ method, modelId, settings });
				return new MockLanguageModelV4({ provider: `${name}.${method}`, modelId });
			};
		const methods = ["languageModel", "embeddingModel", "imageModel", ...extraMethods];
		return {
			specificationVersion: "v4",
			...Object.fromEntries(methods.map((method) => [method, create(method)])),
		} as unknown as ProviderV4;
	};
	return { factory, asked };
}

/** Sends a request the way the model's vendor SDK would: its provider's base URL and `path`, through its fetch. */
export async function send(asked: Asked | undefined, path: string): Promise<void> {
	await asked?.settings.fetch?.(`${asked.settings.baseURL}${path}`);
}
