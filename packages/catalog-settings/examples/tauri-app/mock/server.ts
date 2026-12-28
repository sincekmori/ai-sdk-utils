// A stand-in for model endpoints, on this machine only, so the example can be
// tried without a key and without the network. It answers in each vendor's own
// format, at these places:
//
//   /openai/v1      OpenAI's own endpoint  (Responses, Chat Completions, models)
//   /anthropic/v1   Anthropic's own endpoint (Messages)
//   /google/v1beta  Google's own endpoint  (generateContent, streamGenerateContent)
//   /v1             a server that speaks OpenAI's API (Responses, Chat Completions, models)
//   /gateway        a gateway with two routes: openai/{model}, google/{model}:{method}
//
// The key is "mock-key" everywhere. Run: node mock/server.ts

import { on } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { text } from "node:stream/consumers";
import { setTimeout as pause } from "node:timers/promises";

import { anthropic, chat, google, type Reply, responses } from "./formats.ts";
import { standInKey as key, port } from "./place.ts";

const models = ["mock-small", "mock-large"];
const cors = {
	"access-control-allow-origin": "*",
	"access-control-allow-headers": "*",
	"access-control-allow-methods": "GET, POST, OPTIONS",
};

/** One place a model is asked at: how its URL is recognised, and how it answers. */
interface Place {
	path: RegExp;
	/** The header the vendor's SDK puts the key in, with what it must hold. */
	auth: [name: string, value: string];
	reply: (said: string, model: string) => Reply;
}

const bearer: Place["auth"] = ["authorization", `Bearer ${key}`];
const places: Place[] = [
	{ path: /^\/(?:openai\/)?v1\/responses$/u, auth: bearer, reply: responses },
	{ path: /^\/(?:openai\/)?v1\/chat\/completions$/u, auth: bearer, reply: chat },
	{ path: /^\/gateway\/openai\/(?<model>[^/]+)\/chat\/completions$/u, auth: bearer, reply: chat },
	{ path: /^\/anthropic\/v1\/messages$/u, auth: ["x-api-key", key], reply: anthropic },
	{
		path: /^\/(?:google\/v1beta\/models|gateway\/google)\/(?<model>[^/:]+):(?<method>\w+)$/u,
		auth: ["x-goog-api-key", key],
		reply: google,
	},
];

const json = (response: ServerResponse, status: number, data: unknown): void => {
	response.writeHead(status, { ...cors, "content-type": "application/json" });
	response.end(JSON.stringify(data));
};

/** An error in the shape every vendor's SDK can read a message from. */
const refuse = (response: ServerResponse, status: number, message: string): void => {
	json(response, status, {
		type: "error",
		error: { message, type: "invalid_request_error", code: status, status: "FAILED" },
	});
};

/** The last thing the user said, whichever vendor's format the request is in. */
const saidIn = (body: string): string => {
	const texts = [...body.matchAll(/"(?:text|content)":"(?<said>(?:[^"\\]|\\.)*)"/gu)];
	return texts.at(-1)?.groups?.said ?? "";
};

/** Sends a stream's events one by one, a moment apart, as a model does. */
const sendInTurn = async (response: ServerResponse, events: readonly string[]): Promise<void> => {
	const [first, ...rest] = events;
	if (first === undefined) {
		response.end();
		return;
	}
	response.write(first);
	await pause(120);
	await sendInTurn(response, rest);
};

async function answer(request: IncomingMessage, response: ServerResponse): Promise<number> {
	const url = new URL(request.url ?? "/", `http://localhost:${port}`);
	if (request.method === "OPTIONS") {
		response.writeHead(204, cors);
		response.end();
		return 204;
	}
	if (request.method === "GET" && /^\/(?:openai\/)?v1\/models$/u.test(url.pathname)) {
		const allowed = request.headers.authorization === bearer[1];
		json(
			response,
			allowed ? 200 : 401,
			allowed
				? { object: "list", data: models.map((id) => ({ id, object: "model" })) }
				: { error: { message: "Incorrect API key provided." } },
		);
		return allowed ? 200 : 401;
	}
	const place = places.find(({ path }) => path.test(url.pathname));
	if (place === undefined || request.method !== "POST") {
		refuse(response, 404, `Nothing is served at ${url.pathname}.`);
		return 404;
	}
	if (request.headers[place.auth[0]] !== place.auth[1]) {
		refuse(response, 401, "Incorrect API key provided.");
		return 401;
	}
	if (url.pathname.startsWith("/gateway/") && url.searchParams.get("api-version") === null) {
		refuse(response, 400, "The gateway needs an api-version.");
		return 400;
	}
	const body = await text(request);
	const named = place.path.exec(url.pathname)?.groups ?? {};
	const model = named.model ?? (JSON.parse(body) as { model?: string }).model ?? "";
	const streamed = named.method === "streamGenerateContent" || /"stream":\s*true/u.test(body);
	const reply = place.reply(saidIn(body), model);
	if (streamed) {
		response.writeHead(200, { ...cors, "content-type": "text/event-stream" });
		await sendInTurn(response, reply.events);
	} else {
		json(response, 200, reply.whole);
	}
	return 200;
}

// One request at a time, in the order they come: enough for one person trying
// the example, and it keeps the log in order.
const server = createServer().listen(port, "127.0.0.1");
console.log(`stand-in endpoints at http://localhost:${port} (key: ${key})`);
for await (const [request, response] of on(server, "request") as AsyncIterable<
	[IncomingMessage, ServerResponse]
>) {
	const status = await answer(request, response);
	console.log(`${request.method} ${request.url} -> ${status}`);
}
