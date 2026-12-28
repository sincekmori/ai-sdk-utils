// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from "vitest";

import { buildCosts, download } from "../scripts/generate-costs.ts";

// Behavioral tests for the snapshot generator itself (bucket renaming,
// modality filtering, ordering, what stops it) against a small fixture — the
// committed costs.json is data, so it is checked separately in costs.test.ts.

const text = { modalities: { output: ["text"] } };
const priced = { cost: { input: 3, output: 15, cache_read: 0.3, cache_write: 3.75 }, ...text };

/** A models.dev-shaped dump of one vendor. */
const dump = (models: Record<string, unknown>): Record<string, unknown> => ({
	anthropic: { models },
});

describe("buildCosts", () => {
	it("renames buckets to camelCase, puts the newest model first, and keeps priced language models only", () => {
		const costs = buildCosts(
			dump({
				"model-old": { ...priced, release_date: "2025-01-01" },
				"model-b": { cost: { input: 1, output: 5 }, ...text, release_date: "2026-06-01" },
				"model-a": { cost: { input: 1, output: 5 }, ...text, release_date: "2026-06-01" },
				"model-undated": { cost: { input: 1, output: 5 }, ...text },
				"model-tts": { cost: { input: 1, output: 5 }, modalities: { output: ["audio"] } },
				"model-image": { cost: { input: 1, output: 5 }, modalities: { output: ["text", "image"] } },
				"model-embedding": { cost: { input: 1 }, ...text, type: "embedding" },
				"model-free": text,
			}),
			["anthropic"],
		);

		const [sheets = {}] = Object.values(costs);

		expect(sheets).toMatchObject({
			"model-old": { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
		});
		expect(Object.keys(sheets)).toStrictEqual(["model-a", "model-b", "model-old", "model-undated"]);
	});

	it("stops when a vendor it is asked for has no priced model, or is not there at all", () => {
		expect(() => buildCosts(dump({ "model-free": text }), ["anthropic"])).toThrow(
			/no priced language model for "anthropic"/u,
		);
		expect(() => buildCosts(dump({ "model-b": priced }), ["anthropic", "openai"])).toThrow(
			/no priced language model for "openai"/u,
		);
	});

	it("stops when a kind of price is nowhere in the table", () => {
		const models = { "model-a": { cost: { input: 1, output: 5 }, ...text } };

		expect(() => buildCosts(dump(models), ["anthropic"])).toThrow(
			/prices nothing as "cache_read", "cache_write"/u,
		);
	});

	it("stops on a price that is not a number", () => {
		const models = { "model-b": priced, odd: { cost: { input: "1" }, ...text } };

		expect(() => buildCosts(dump(models), ["anthropic"])).toThrow(/is not a number/u);
	});
});

const url = "https://models.example.invalid/api.json";
const busy = (): Promise<Response> => Promise.resolve(new Response("no", { status: 503 }));
const gone = (): Promise<Response> => Promise.resolve(new Response("no", { status: 404 }));
const data = (): Promise<Response> => Promise.resolve(Response.json({ ok: true }));

describe("download", () => {
	it("tries again when the server is busy, the connection breaks or the answer is cut short", async () => {
		const send = vi
			.fn(data)
			.mockImplementationOnce(busy)
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockResolvedValueOnce(new Response('{"ok": tr'));

		await expect(download(url, [0, 0, 0], send)).resolves.toStrictEqual({ ok: true });
		expect(send).toHaveBeenCalledTimes(4);
	});

	it("gives up after the last wait, with what the server said", async () => {
		const send = vi.fn(busy);

		await expect(download(url, [0, 0], send)).rejects.toThrow(/failed: 503/u);
		expect(send).toHaveBeenCalledTimes(3);
	});

	it("ends at once when asking again will not change the answer", async () => {
		const send = vi.fn(data).mockImplementationOnce(gone);

		await expect(download(url, [0, 0], send)).rejects.toThrow(/failed: 404/u);
		expect(send.mock.calls).toStrictEqual([[url]]);
	});
});
