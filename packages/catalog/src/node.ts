// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { type Config, mergeConfigs } from "./config.ts";

// Finding and reading config files, for programs that run on the user's own
// machine. The main entry never touches the file system, so it also runs where
// there is none.

/** Reads a file and parses it as JSON. */
async function read(path: string): Promise<object> {
	const text = await readFile(path, "utf8");
	try {
		return JSON.parse(text) as object;
	} catch (error) {
		throw new Error(`Cannot read ${path}: ${(error as Error).message}`, { cause: error });
	}
}

/** Reads and parses a file, or gives undefined when there is no such file. */
async function readIfThere(path: string): Promise<object | undefined> {
	try {
		return await read(path);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") {
			return undefined;
		}
		throw error;
	}
}

/** The project's file: the nearest `ai-sdk-catalog.json` at or above a directory. */
async function readNearest(directory: string): Promise<object | undefined> {
	const found = await readIfThere(join(directory, "ai-sdk-catalog.json"));
	const parent = dirname(directory);
	return found ?? (parent === directory ? undefined : readNearest(parent));
}

/** Where {@link loadConfig} looks. */
export interface LoadOptions {
	/** Where the search for the project's file starts. Default: the current directory. */
	cwd?: string;
	/** More config files, read last and so winning over the rest. */
	files?: readonly string[];
}

/**
 * Reads the config files that apply here and puts them on top of each other
 * (see `mergeConfigs`), in this order:
 *
 * 1. the project's: the nearest `ai-sdk-catalog.json` at or above
 *    {@link LoadOptions.cwd},
 * 2. {@link LoadOptions.files}.
 *
 * A project's file that is not there is skipped. A file named in
 * {@link LoadOptions.files} that is not there is an error.
 *
 * @example
 * ```ts
 * import { createCatalog } from "ai-sdk-catalog";
 * import { loadConfig } from "ai-sdk-catalog/node";
 *
 * const ai = createCatalog(await loadConfig(), { vendors });
 * ```
 */
export async function loadConfig(options: LoadOptions = {}): Promise<Config> {
	// Made absolute, so the search goes on above a relative starting point.
	const start = resolve(options.cwd ?? process.cwd());
	const layers = await Promise.all([
		readNearest(start),
		...(options.files ?? []).map((path) => read(path)),
	]);
	return mergeConfigs(...layers.filter((layer) => layer !== undefined));
}
