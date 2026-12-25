// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// A stand-in for the network: a fetch that records each request, and the
// answers the real `@ai-sdk/*` SDKs expect, each in its vendor's format.

const geminiAnswer = {
	candidates: [
		{ content: { role: "model", parts: [{ text: "ok" }] }, finishReason: "STOP", index: 0 },
	],
	usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
};
const chatAnswer = {
	id: "chatcmpl-1",
	object: "chat.completion",
	created: 1,
	model: "gpt-6-astra",
	choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
	usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
};
const openaiEmbeddingAnswer = {
	object: "list",
	data: [{ object: "embedding", index: 0, embedding: [0.1, 0.2] }],
	model: "text-embedding-3-small",
	usage: { prompt_tokens: 1, total_tokens: 1 },
};
const messagesAnswer = {
	id: "msg_1",
	type: "message",
	role: "assistant",
	model: "claude-sonnet-5-5",
	content: [{ type: "text", text: "ok" }],
	stop_reason: "end_turn",
	usage: { input_tokens: 1, output_tokens: 1 },
};

/** One request seen by a {@link recorder}. */
export interface RecordedCall {
	url: string;
	input: Parameters<typeof fetch>[0];
	init?: RequestInit;
}

/** A fetch that records what it is called with and answers `{}`, or what `reply` returns. */
export function recorder(reply?: (url: string) => Response): {
	calls: RecordedCall[];
	fetch: typeof fetch;
} {
	const calls: RecordedCall[] = [];
	const fetchImpl: typeof fetch = (input, init) => {
		const url = input instanceof Request ? input.url : input.toString();
		calls.push({ url, input, init });
		return Promise.resolve(reply?.(url) ?? Response.json({}));
	};
	return { calls, fetch: fetchImpl };
}

/** The answer to a request in its vendor's format, chosen by the end of its URL. */
export function answer(url: string): Response {
	const { pathname, search } = new URL(url);
	if (search.includes("alt=sse")) {
		return new Response(`data: ${JSON.stringify(geminiAnswer)}\n\n`, {
			headers: { "content-type": "text/event-stream" },
		});
	}
	if (pathname.endsWith(":embedContent")) {
		return Response.json({ embedding: { values: [0.1, 0.2] } });
	}
	if (pathname.endsWith("/embeddings")) {
		return Response.json(openaiEmbeddingAnswer);
	}
	if (pathname.endsWith("/chat/completions")) {
		return Response.json(chatAnswer);
	}
	if (pathname.endsWith("/messages")) {
		return Response.json(messagesAnswer);
	}
	return Response.json(geminiAnswer);
}

/** The headers and the JSON body of a recorded request. */
export const sent = (call?: RecordedCall): { headers: Headers; body: Record<string, unknown> } => ({
	headers: new Headers(call?.init?.headers),
	body: JSON.parse((call?.init?.body ?? "{}") as string) as Record<string, unknown>,
});
