// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { loadConfig } from "../src/node.ts";

// Reading config files from disk. Each test gets a directory tree of its own,
// in which `work/app` is a project.

/** Writes the files into a fresh directory, runs `run` there, and removes it again. */
async function withFiles<T>(
	files: Record<string, string>,
	run: (at: { cwd: string; root: string }) => Promise<T>,
): Promise<T> {
	const root = await mkdtemp(join(tmpdir(), "ai-sdk-catalog-"));
	try {
		await mkdir(join(root, "work", "app"), { recursive: true });
		await Promise.all(
			Object.entries(files).map(async ([path, text]) => {
				await mkdir(dirname(join(root, path)), { recursive: true });
				await writeFile(join(root, path), text);
			}),
		);
		return await run({ cwd: join(root, "work", "app"), root });
	} finally {
		await rm(root, { recursive: true, force: true });
	}
}

/** Runs `run` while the process reports `directory` as its working directory. */
async function inDirectory<T>(directory: string, run: () => Promise<T>): Promise<T> {
	const cwd = vi.spyOn(process, "cwd").mockReturnValue(directory);
	try {
		return await run();
	} finally {
		cwd.mockRestore();
	}
}

const acme = { baseURL: "https://gateway.example.com", apiKey: "{env:ACME_KEY}" };

const project = JSON.stringify({ providers: { acme }, roles: { fast: "acme:gpt-6-luna" } });

describe("loadConfig", () => {
	it("reads the project's file", async () => {
		const files = { "work/app/ai-sdk-catalog.json": project };
		const config = await withFiles(files, (at) => loadConfig(at));

		expect(config).toStrictEqual({ providers: { acme }, roles: { fast: "acme:gpt-6-luna" } });
	});

	it("finds the project's file in a directory above, the nearest one", async () => {
		const files = {
			"ai-sdk-catalog.json": '{ "roles": { "fast": "far:model" } }',
			"work/ai-sdk-catalog.json": '{ "roles": { "fast": "near:model" } }',
		};
		const config = await withFiles(files, (at) => loadConfig(at));

		expect(config.roles).toStrictEqual({ fast: "near:model" });
	});

	it("goes on looking above a starting directory that is relative", async () => {
		const files = { "work/ai-sdk-catalog.json": project };
		const config = await withFiles(files, (at) =>
			inDirectory(at.cwd, () => loadConfig({ cwd: "." })),
		);

		expect(config.roles).toStrictEqual({ fast: "acme:gpt-6-luna" });
	});

	it("starts at the current directory when it is given no other", async () => {
		const files = { "work/app/ai-sdk-catalog.json": project };
		const config = await withFiles(files, (at) => inDirectory(at.cwd, () => loadConfig()));

		expect(config.roles).toStrictEqual({ fast: "acme:gpt-6-luna" });
	});

	it("puts the files it is given on top of the project's, in their order", async () => {
		const files = {
			"work/app/ai-sdk-catalog.json": project,
			"one.json": '{ "roles": { "fast": "one:model", "smart": "one:model" } }',
			"two.json": '{ "roles": { "fast": "two:model" } }',
		};
		const config = await withFiles(files, (at) =>
			loadConfig({ ...at, files: [join(at.root, "one.json"), join(at.root, "two.json")] }),
		);

		expect(config).toStrictEqual({
			providers: { acme },
			roles: { fast: "two:model", smart: "one:model" },
		});
	});

	it("gives an empty config where there is no file at all", async () => {
		await expect(withFiles({}, (at) => loadConfig(at))).resolves.toStrictEqual({});
	});

	it("names the file it cannot read, and keeps the parser's error as the cause", async () => {
		const files = { "work/app/ai-sdk-catalog.json": '{ "roles": ' };
		const loading = withFiles(files, (at) => loadConfig(at));

		await expect(loading).rejects.toThrow(/^Cannot read .*ai-sdk-catalog\.json: /u);
		await expect(loading).rejects.toMatchObject({ cause: { name: "SyntaxError" } });
	});

	it("fails for a file it was given that is not there", async () => {
		await expect(
			withFiles({}, (at) => loadConfig({ ...at, files: [join(at.root, "missing.json")] })),
		).rejects.toThrow(/ENOENT/u);
	});
});
