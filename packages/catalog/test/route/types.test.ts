// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type AnthropicProvider, createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle, type GoogleProvider } from "@ai-sdk/google";
import { createOpenAI, type OpenAIProvider } from "@ai-sdk/openai";
import { describe, expectTypeOf, it } from "vitest";

import { type LanguageModelApi, type Layout, route } from "../../src/route.ts";

// What `route` promises at compile time. `tsc --noEmit` (the typecheck task)
// is what checks this file: an expectation that does not hold, or a
// `@ts-expect-error` line that stops being an error, fails it.

const baseURL = "https://gateway.example.com/v1";
const path = "vendor/{model}";

describe("the type of the routed provider", () => {
	it("is the vendor provider's own type", () => {
		expectTypeOf(route(createOpenAI, { baseURL, path })).toEqualTypeOf<OpenAIProvider>();
		expectTypeOf(route(createGoogle, { baseURL, path })).toEqualTypeOf<GoogleProvider>();
		expectTypeOf(route(createAnthropic, { baseURL, path })).toEqualTypeOf<AnthropicProvider>();
	});
});

describe("the api option", () => {
	it("is one of the vendor provider's language model methods", () => {
		expectTypeOf<LanguageModelApi<OpenAIProvider>>().toEqualTypeOf<
			"chat" | "completion" | "languageModel" | "responses"
		>();
		expectTypeOf<LanguageModelApi<GoogleProvider>>().toEqualTypeOf<
			"chat" | "generativeAI" | "interactions" | "languageModel"
		>();
		expectTypeOf<LanguageModelApi<AnthropicProvider>>().toEqualTypeOf<
			"chat" | "languageModel" | "messages"
		>();
	});

	it("is any name for a route whose provider is not known", () => {
		expectTypeOf<Layout["api"]>().toEqualTypeOf<string | undefined>();
		expectTypeOf<Layout<OpenAIProvider>["api"]>().toEqualTypeOf<
			LanguageModelApi<OpenAIProvider> | undefined
		>();
	});

	it("rejects any other name", () => {
		// Never called: only the compiler looks at these.
		const rejected = [
			// @ts-expect-error -- "embedding" creates an embedding model, not a language model
			(): OpenAIProvider => route(createOpenAI, { baseURL, path, api: "embedding" }),
			// @ts-expect-error -- "responses" is OpenAI's, not Google's
			(): GoogleProvider => route(createGoogle, { baseURL, path, api: "responses" }),
		];

		expectTypeOf(rejected).toBeArray();
	});
});

describe("the options", () => {
	it("take the vendor factory's own settings, typed as the vendor types them", () => {
		const accepted = [
			(): OpenAIProvider =>
				route(createOpenAI, { baseURL, path, organization: "org", apiKey: () => "key" }),
			(): AnthropicProvider => route(createAnthropic, { baseURL, path, authToken: () => "token" }),
		];
		const rejected = [
			// @ts-expect-error -- OpenAI's apiKey is a string or a function returning one
			(): OpenAIProvider => route(createOpenAI, { baseURL, path, apiKey: 123 }),
			// @ts-expect-error -- `authToken` is Anthropic's setting, not OpenAI's
			(): OpenAIProvider => route(createOpenAI, { baseURL, path, authToken: "token" }),
		];

		expectTypeOf(accepted).toBeArray();
		expectTypeOf(rejected).toBeArray();
	});

	it("need a base URL, and take a path", () => {
		const accepted = [(): OpenAIProvider => route(createOpenAI, { baseURL })];
		const rejected = [
			// @ts-expect-error -- `baseURL` is missing
			(): OpenAIProvider => route(createOpenAI, { path }),
		];

		expectTypeOf(accepted).toBeArray();
		expectTypeOf(rejected).toBeArray();
	});
});
