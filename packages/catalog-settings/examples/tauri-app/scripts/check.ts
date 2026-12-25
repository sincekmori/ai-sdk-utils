// Runs the example's checks in Node, on a config kept in memory, against the
// stand-in server (start it first: node mock/server.ts).
// Run: node scripts/check.ts

import { memoryHost } from "ai-sdk-catalog-settings";

import { runChecks } from "../src/checks.ts";
import { standInHost } from "../src/stand-in.ts";

const host = standInHost(memoryHost());
const lines = await runChecks(host);
for (const { ok, text } of lines) {
	console.log(`${ok ? "ok    " : "FAILED"} ${text}`);
}
process.exitCode = lines.every(({ ok }) => ok) ? 0 : 1;
