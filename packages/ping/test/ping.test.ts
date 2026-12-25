// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { APICallError } from "ai";
import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";
import { describe, expect, it } from "vitest";

import { ping, type PingResult } from "../src/index.ts";

/** A model whose provider takes the request and then says nothing, until it is stopped. */
const silent = (): MockLanguageModelV4 =>
	new MockLanguageModelV4({
		doStream: ({ abortSignal }): Promise<never> => {
			const never = Promise.withResolvers<never>();
			abortSignal?.addEventListener("abort", () => {
				never.reject(abortSignal.reason);
			});
			return never.promise;
		},
	});

/** The name of the error a ping failed with. */
const failureOf = (result: PingResult): string =>
	result.success ? "" : (result.error as Error).name;

/** A model whose request the provider accepts, and which then answers. */
const answering = (): MockLanguageModelV4 =>
	new MockLanguageModelV4({
		doStream: {
			stream: convertArrayToReadableStream([
				{ type: "stream-start", warnings: [] },
				{ type: "text-start", id: "1" },
				{ type: "text-delta", id: "1", delta: "This is a test." },
				{ type: "text-end", id: "1" },
				{
					type: "finish",
					finishReason: { unified: "stop", raw: "stop" },
					usage: {
						inputTokens: { total: 5, noCache: 5, cacheRead: 0, cacheWrite: 0 },
						outputTokens: { total: 5, text: 5, reasoning: 0 },
					},
				},
			]),
		},
	});

describe("ping", () => {
	it("succeeds once the provider has accepted the request, and stops the stream there", async () => {
		const model = answering();

		const result = await ping(model);

		expect(result).toStrictEqual({ success: true });
		expect(model.doStreamCalls).toHaveLength(1);
		expect(model.doStreamCalls[0]?.abortSignal?.aborted).toBe(true);
	});

	it("gives the provider's own error when the request is refused", async () => {
		const refused = new APICallError({
			message: "Incorrect API key provided",
			url: "https://api.example.test/v1/responses",
			requestBodyValues: {},
			statusCode: 401,
		});
		const model = new MockLanguageModelV4({
			doStream: (): never => {
				throw refused;
			},
		});

		const result = await ping(model);

		expect(result).toStrictEqual({ success: false, error: refused });
	});

	it("sends the prompt it is given", async () => {
		const model = answering();

		await ping(model, { prompt: "ping" });

		expect(model.doStreamCalls[0]?.prompt).toStrictEqual([
			{ role: "user", content: [{ type: "text", text: "ping" }], providerOptions: undefined },
		]);
	});

	it("fails with the reason it was given up for, and stops the request", async () => {
		const model = silent();

		const result = await ping(model, { abortSignal: AbortSignal.timeout(20) });

		expect(failureOf(result)).toBe("TimeoutError");
		expect(model.doStreamCalls[0]?.abortSignal?.aborted).toBe(true);
	});
});
