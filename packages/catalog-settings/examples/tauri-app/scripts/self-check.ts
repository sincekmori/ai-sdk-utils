// Runs the example's checks in the real Tauri app, with nobody at the screen:
// the page, the plugin, the HTTP plugin and a real config file, against the
// stand-in server. The app is built with its page inside, started without a window on
// a directory of its own, and reports through its exit code.
//
// Run: node scripts/self-check.ts            (builds first)
//      node scripts/self-check.ts --no-build (uses the last build)
//      node scripts/self-check.ts --limit=30 (stops the app after 30 seconds, not 120)

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const example = join(import.meta.dirname, "..");
const binary = join(example, "..", "..", "target", "debug", "catalog-settings-example");

/** How a program is started: with this shell's environment, or with next to none. */
interface How {
	/** Milliseconds after which the program is stopped. */
	limit: number;
	/** The environment to give it. Left out, this shell's. */
	env?: Record<string, string>;
}

/** Runs a program to its end, showing what it prints, and gives its exit code. */
const run = async (command: string, args: string[], { limit, env }: How): Promise<number> => {
	const child = spawn(command, args, {
		cwd: example,
		stdio: "inherit",
		signal: AbortSignal.timeout(limit),
		env,
	});
	const [code] = (await once(child, "exit")) as [number | null];
	return code ?? 1;
};

if (!process.argv.includes("--no-build")) {
	// --no-bundle: only the program is built. Nothing is packaged, signed or sent anywhere.
	const build = ["exec", "tauri", "build", "--debug", "--no-bundle"];
	const built = await run("pnpm", build, { limit: 900_000 });
	if (built !== 0) {
		throw new Error("The example could not be built.");
	}
}

// A place of its own, empty: the checks start from an app nobody has set up.
const sandbox = await mkdtemp(join(tmpdir(), "catalog-self-check-"));

const server = spawn(process.execPath, ["mock/server.ts"], { cwd: example, stdio: "ignore" });
try {
	// The app gets no environment of this shell's: a key that happens to be set
	// here would win over the ones the checks store, and must not be used.
	const stated = process.argv.find((arg) => arg.startsWith("--limit="))?.slice("--limit=".length);
	const how = { limit: Number(stated ?? 120) * 1000, env: { HOME: homedir() } };
	process.exitCode = await run(binary, ["--self-check", sandbox], how);
} finally {
	server.kill();
	await rm(sandbox, { recursive: true, force: true });
}
