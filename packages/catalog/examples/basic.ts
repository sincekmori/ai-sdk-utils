import { readFile } from "node:fs/promises";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";

import { type Config, createCatalog, mergeConfigs } from "../src/index.ts";
import { loadConfig } from "../src/node.ts";

// In a real app these imports are `from "ai-sdk-catalog"` and
// `from "ai-sdk-catalog/node"`. Examples use the relative source path so they
// run against the local checkout.

// --- 1. Say which vendors the app can speak to -----------------------------
// This is the only place the app names a vendor. Which of them a run uses, at
// which endpoint and with which key, is the config's business.
const vendors = {
	anthropic: createAnthropic,
	google: createGoogle,
	openai: createOpenAI,
};

// --- 2. Read a config and build the catalog --------------------------------
// Read the file however you like and hand the object to createCatalog:
// validation happens in there. This directory has three sizes of config:
// minimal / standard / advanced.
const text = await readFile("./examples/ai-sdk-catalog.advanced.json", "utf8");
// requiredRoles declares the roles this app depends on, so a config that lacks
// one fails here at startup instead of at the first call.
const ai = createCatalog(JSON.parse(text) as Config, {
	vendors,
	requiredRoles: ["chat", "search"],
});

const { text: story } = await generateText({
	model: ai("chat"), // -> @ai-sdk/anthropic, at its own endpoint
	prompt: "Invent a new holiday and describe its traditions.",
	// No temperature here: the config's settings are already in the model.
});
console.log(story);

// What the config says about the model behind a role.
console.log(ai.describe("chat"));

// What the config names: its providers, its roles, and the models it says
// something about. Each address goes into `ai(...)` or `ai.describe(...)`.
console.log(ai.providers(), ai.roles(), ai.configuredModels("acme"));

// A role written as a table brings call settings of its own.
console.log(ai.describe("review").settings);

// The same call reaches your own gateway when the role points there.
await generateText({ model: ai("search"), prompt: "What changed recently?" });

// A model can also be asked for by its address, role or not.
await generateText({ model: ai("openai:gpt-6-astra"), prompt: "ping" });

// --- 3. Files on the user's machine ----------------------------------------
// loadConfig reads the project's file, the nearest ai-sdk-catalog.json at or
// above the current directory, and then the files passed as `files`, each on
// top of the one before.
const fromFiles = createCatalog(await loadConfig(), { vendors });
console.log(fromFiles.describe("chat").key);

// --- 4. The same layering in code -------------------------------------------
// mergeConfigs is what loadConfig uses: tables merge key by key, anything else
// is replaced by the later value.
const base: Config = {
	providers: { ollama: { vendor: "openai", baseURL: "http://localhost:11434/v1", api: "chat" } },
};
const local = createCatalog(mergeConfigs(base, { roles: { chat: "ollama:gpt-oss:20b" } }), {
	vendors,
});
await generateText({ model: local("chat"), prompt: "ping" });

// --- 5. No file system: hand createCatalog a plain object -------------------
// In a browser, fetch the config and pass a lookup for `{env:NAME}`, since
// there are no environment variables.
const response = await fetch("/ai-sdk-catalog.json");
const secrets = new Map([["ACME_API_KEY", "typed in by the user"]]);
createCatalog((await response.json()) as Config, { vendors, env: (name) => secrets.get(name) });
