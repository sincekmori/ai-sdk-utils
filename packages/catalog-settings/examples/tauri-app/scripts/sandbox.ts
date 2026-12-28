// Puts one of the scenarios into `.sandbox/`, the files the Tauri example
// reads and writes instead of the real ones.
// Run: node scripts/sandbox.ts two     (or any other name in src/scenarios.ts)

import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { scenarios } from "../src/scenarios.ts";

const directory = join(import.meta.dirname, "..", ".sandbox", "app");
const name = process.argv[2] ?? "empty";
const { [name]: scenario } = scenarios;
if (scenario === undefined) {
	throw new Error(`No scenario "${name}". There are: ${Object.keys(scenarios).join(", ")}.`);
}

// The config file, and the stored keys as the keys file holds them.
const files = [
	{ file: "ai-sdk-catalog.json", text: scenario.text },
	{
		file: "keys.json",
		text:
			scenario.keys === undefined ? undefined : `${JSON.stringify(scenario.keys, undefined, 2)}\n`,
	},
].flatMap(({ file, text }) => (text === undefined ? [] : [{ path: join(directory, file), text }]));

await rm(join(directory, ".."), { recursive: true, force: true });
await mkdir(directory, { recursive: true });
await Promise.all(files.map(({ path, text }) => writeFile(path, text)));
console.log(`.sandbox/ now holds the scenario "${name}": ${scenario.about.en}`);
