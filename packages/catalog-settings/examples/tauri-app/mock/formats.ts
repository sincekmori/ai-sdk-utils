// What the stand-in server answers, in each vendor's own format: once whole,
// and once as the events of a stream.

/** One answer, in both forms a client may ask for. */
interface Reply {
	whole: unknown;
	/** Server-sent events, each ready to be written. */
	events: string[];
}

const usage = { input: 8, output: 12 };

/** The words of the answer, in pieces, as a model would stream them. */
const piecesOf = (said: string, model: string): string[] => [
	`「${said}」`,
	"を受け取りました。",
	`（${model} より）`,
];

const event = (data: unknown, name?: string): string =>
	`${name === undefined ? "" : `event: ${name}\n`}data: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`;

/** OpenAI's Chat Completions API. */
function chat(said: string, model: string): Reply {
	const pieces = piecesOf(said, model);
	const base = { id: "chatcmpl-mock", created: 0, model };
	const counts = {
		prompt_tokens: usage.input,
		completion_tokens: usage.output,
		total_tokens: usage.input + usage.output,
	};
	const chunk = (delta: object, finish?: string): unknown => ({
		...base,
		object: "chat.completion.chunk",
		choices: [{ index: 0, delta, ...(finish === undefined ? {} : { finish_reason: finish }) }],
	});
	return {
		whole: {
			...base,
			object: "chat.completion",
			choices: [
				{
					index: 0,
					message: { role: "assistant", content: pieces.join("") },
					finish_reason: "stop",
				},
			],
			usage: counts,
		},
		events: [
			...pieces.map((content) => event(chunk({ role: "assistant", content }))),
			event({ ...(chunk({}, "stop") as object), usage: counts }),
			event("[DONE]"),
		],
	};
}

/** OpenAI's Responses API. */
function responses(said: string, model: string): Reply {
	const pieces = piecesOf(said, model);
	const item = { type: "message", id: "msg_mock", role: "assistant", status: "completed" };
	const counts = {
		input_tokens: usage.input,
		output_tokens: usage.output,
		total_tokens: usage.input + usage.output,
	};
	const response = { id: "resp_mock", object: "response", created_at: 0, model };
	const content = [{ type: "output_text", text: pieces.join(""), annotations: [] }];
	return {
		whole: { ...response, status: "completed", output: [{ ...item, content }], usage: counts },
		events: [
			event({ type: "response.created", response }),
			event({
				type: "response.output_item.added",
				output_index: 0,
				item: { ...item, content: [] },
			}),
			...pieces.map((delta) =>
				event({ type: "response.output_text.delta", item_id: item.id, output_index: 0, delta }),
			),
			event({ type: "response.output_item.done", output_index: 0, item: { ...item, content } }),
			event({ type: "response.completed", response: { ...response, usage: counts } }),
		],
	};
}

/** Anthropic's Messages API. */
function anthropic(said: string, model: string): Reply {
	const pieces = piecesOf(said, model);
	const message = { id: "msg_mock", type: "message", role: "assistant", model };
	const counts = { input_tokens: usage.input, output_tokens: usage.output };
	return {
		whole: {
			...message,
			content: [{ type: "text", text: pieces.join("") }],
			stop_reason: "end_turn",
			usage: counts,
		},
		events: [
			event(
				{ type: "message_start", message: { ...message, content: [], usage: counts } },
				"message_start",
			),
			event(
				{ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
				"content_block_start",
			),
			...pieces.map((text) =>
				event(
					{ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
					"content_block_delta",
				),
			),
			event({ type: "content_block_stop", index: 0 }, "content_block_stop"),
			event(
				{
					type: "message_delta",
					delta: { stop_reason: "end_turn" },
					usage: { output_tokens: usage.output },
				},
				"message_delta",
			),
			event({ type: "message_stop" }, "message_stop"),
		],
	};
}

/** One answer of Google's API, or one piece of a streamed one. */
const googlePart = (text: string, done: boolean): unknown => ({
	candidates: [
		{
			index: 0,
			content: { role: "model", parts: [{ text }] },
			...(done ? { finishReason: "STOP" } : {}),
		},
	],
	usageMetadata: {
		promptTokenCount: usage.input,
		candidatesTokenCount: usage.output,
		totalTokenCount: usage.input + usage.output,
	},
});

/** Google's Generative Language API. */
function google(said: string, model: string): Reply {
	const pieces = piecesOf(said, model);
	return {
		whole: googlePart(pieces.join(""), true),
		events: pieces.map((text, index) => event(googlePart(text, index === pieces.length - 1))),
	};
}

export { anthropic, chat, google, type Reply, responses };
