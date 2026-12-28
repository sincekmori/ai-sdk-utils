// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type LanguageModel, streamText } from "ai";

/**
 * Options for {@link ping}.
 *
 * `abortSignal` gives the probe up from outside, after a time for instance
 * (`AbortSignal.timeout(10_000)`): the request is stopped, and the result is a
 * failure whose `error` is the signal's reason.
 */
export type PingOptions = Pick<
	Parameters<typeof streamText>[0],
	"abortSignal" | "providerOptions" | "prompt"
>;

/**
 * What a {@link ping} came to: the model answered, or the reason it did not.
 *
 * `error` is what the AI SDK gave, unchanged: for a request the provider
 * refused it is an `APICallError`, which carries the status code and the
 * provider's own message.
 */
export type PingResult = { success: true } | { success: false; error: unknown };

/**
 * Sends a minimal probe request to a {@link LanguageModel} and tells whether
 * the model is reachable and responsive.
 *
 * The stream is aborted immediately upon receiving the first `start-step`
 * event, keeping latency and cost to a minimum.
 *
 * @param model - The language model instance to probe.
 * @param options - Optional settings forwarded to {@link streamText}.
 * @returns A promise that resolves to `{ success: true }` if the model
 *          responded, or to `{ success: false, error }` if it did not (e.g.
 *          invalid credentials, unknown model, or network failure). It never
 *          rejects.
 *
 * @example
 * ```typescript
 * import { openai } from "@ai-sdk/openai";
 * import { ping } from "ai-sdk-ping";
 *
 * const model = openai("gpt-6-astra");
 * const result = await ping(model);
 *
 * if (result.success) {
 *   // `model` is verified reachable — reuse it with confidence.
 * } else {
 *   console.error(result.error);
 * }
 * ```
 */
export const ping = async (
	model: LanguageModel,
	options: PingOptions = {},
): Promise<PingResult> => {
	const { abortSignal: outside, ...forwarded } = options;
	const abortController = new AbortController();
	const giveUp = (): void => {
		abortController.abort(outside?.reason);
	};
	/** Given up from outside, the model was not heard: the reason given there is the answer. */
	const givenUp = (): PingResult | undefined =>
		outside?.aborted === true ? { success: false, error: outside.reason } : undefined;
	outside?.addEventListener("abort", giveUp, { once: true });

	try {
		if (outside?.aborted === true) {
			giveUp();
		}
		const { stream } = streamText({
			model,
			prompt: "Say this is a test.",
			maxRetries: 0,
			abortSignal: abortController.signal,
			onError: () => {
				// The error arrives as a part of the stream below; nothing to do here.
			},
			...forwarded,
		});

		for await (const part of stream) {
			// A step starts only once the provider has accepted the request.
			if (part.type === "start-step") {
				abortController.abort();
				return { success: true };
			}
			if (part.type === "error") {
				return givenUp() ?? { success: false, error: part.error };
			}
		}

		return (
			givenUp() ?? {
				success: false,
				error: new Error("The model's stream ended before a step started."),
			}
		);
	} catch (error) {
		const stopped = givenUp();
		if (stopped !== undefined) {
			return stopped;
		}
		if (error instanceof Error && error.name === "AbortError") {
			return { success: true };
		}

		return { success: false, error };
	} finally {
		outside?.removeEventListener("abort", giveUp);
	}
};
