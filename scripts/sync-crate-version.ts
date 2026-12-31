import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// The crate tauri-plugin-ai-sdk-catalog has the version of the npm package it
// belongs to, ai-sdk-catalog-settings: one number for the two halves of the
// Tauri plugin, as the plugins of Tauri itself have. Changesets decides that
// number and writes it to package.json. This script copies it to where cargo
// reads it, and to the line of each README that an app copies into its
// Cargo.toml.
//
// Runs after `changeset version` (see the root "version" script), so the
// release commit moves the crate together with the package. With --check it
// writes nothing and fails when a file does not have the package's version,
// which is what CI runs.

const root = join(import.meta.dirname, "..");
const packageDir = "packages/catalog-settings";
const crate = "tauri-plugin-ai-sdk-catalog";
const check = process.argv.includes("--check");

const manifest = JSON.parse(await readFile(join(root, packageDir, "package.json"), "utf8")) as {
	name: string;
	version: string;
};
const { version } = manifest;
// What an app asks for: the minor version, since a patch release changes
// nothing between the two halves. A prerelease is only taken when it is named
// in full.
const requirement = version.includes("-") ? version : version.split(".").slice(0, 2).join(".");

// Each pattern matches the version in a file's text, and nothing around it.
// `name` and then `version`: the top of [package] in Cargo.toml, and the
// crate's entry in Cargo.lock.
const inCargo = new RegExp(String.raw`(?<=^name = "${crate}"\r?\nversion = ")[^"]*(?=")`, "mu");
// The line of a README that adds the crate to an app's Cargo.toml.
const inReadme = new RegExp(`(?<=^${crate} = ")[^"]*(?=")`, "mu");

/** A place where a file names the crate's version. */
interface Target {
	/** The file, from the repository's root. */
	path: string;
	/** Where the version is in the file's text. */
	pattern: RegExp;
	/** What stands there. */
	value: string;
}

const targets: Target[] = [
	{ path: `${packageDir}/plugin/Cargo.toml`, pattern: inCargo, value: version },
	{ path: `${packageDir}/Cargo.lock`, pattern: inCargo, value: version },
	{ path: `${packageDir}/README.md`, pattern: inReadme, value: requirement },
	{ path: `${packageDir}/plugin/README.md`, pattern: inReadme, value: requirement },
];

/** Puts the value into one file, or with --check only looks. Returns the file's path when it did not have the value. */
async function sync({ path, pattern, value }: Target): Promise<string | undefined> {
	const file = join(root, path);
	const text = await readFile(file, "utf8");
	if (!pattern.test(text)) {
		// The file changed its shape, and a version left unwritten must not pass for one that is right.
		throw new Error(`${path}: found no version of ${crate} to write.`);
	}
	const synced = text.replace(pattern, value);
	if (synced === text) {
		return undefined;
	}
	if (!check) {
		await writeFile(file, synced);
		console.log(`synced ${crate} to ${value} in ${path}`);
	}
	return path;
}

const results = await Promise.all(targets.map((target) => sync(target)));
const behind = results.filter((path) => path !== undefined);

if (check && behind.length > 0) {
	console.error(
		[
			`${crate} does not have the version of ${manifest.name}, ${version}, in:`,
			...behind.map((path) => `  ${path}`),
			"The two are released under one version. Run `node scripts/sync-crate-version.ts` to write it.",
		].join("\n"),
	);
	process.exitCode = 1;
}
