import { generateText, type LanguageModel, streamText } from "ai";
import type { Catalog } from "ai-sdk-catalog";
import {
	type Actions,
	blankDraft,
	createSettings,
	type Host,
	type ProviderDraft,
	type Settings,
	type Snapshot,
	vendors,
} from "ai-sdk-catalog-settings";

import { origin, standInKey } from "../mock/place.ts";
import { roles } from "./roles.ts";
import { gateway, local as ownServer, textOf } from "./scenarios.ts";

// The example checking itself, with nobody at the screen: it does through the
// settings' store what a user does through the form (adds every vendor, adds a
// server at its own address, saves a gateway's config as JSON, gives roles
// their models), and the store has every model called for real, at the
// stand-in server. Run in the
// Tauri window it goes through the plugin, the real files and the HTTP plugin
// (scripts/self-check.ts); run in Node it goes through the memory host
// (scripts/check.ts).

/** One check's outcome. */
interface Line {
	ok: boolean;
	text: string;
}

/** One check: what it shows, and whether it holds. */
interface Step {
	name: string;
	holds: () => Promise<boolean>;
}

/** What every answer of the stand-in server holds. */
const mark = "受け取りました";

const step = (name: string, holds: () => Promise<boolean>): Step => ({ name, holds });

const catalogOf = (snapshot: Snapshot): Catalog => {
	if (snapshot.catalog === undefined) {
		throw new Error(`No catalog: ${snapshot.problem ?? ""}`);
	}
	return snapshot.catalog;
};

const modelOf = (snapshot: Snapshot, id: string): LanguageModel =>
	catalogOf(snapshot).languageModel(id);

/** A change the checks make is one that has to be written: a refused one fails its check. */
const done = async (change: ReturnType<Actions["setRole"]>): Promise<void> => {
	const refusal = await change;
	if (refusal !== undefined) {
		throw new Error(JSON.stringify(refusal));
	}
};

const asked = async (snapshot: Snapshot, id: string): Promise<boolean> => {
	const model = modelOf(snapshot, id);
	const { text } = await generateText({ model, prompt: "check", maxRetries: 0 });
	return text.includes(mark);
};

/** A streamed answer has to arrive in pieces, not in one. */
const streamed = async (snapshot: Snapshot, id: string): Promise<boolean> => {
	const result = streamText({ model: modelOf(snapshot, id), prompt: "check", maxRetries: 0 });
	const pieces: string[] = [];
	for await (const piece of result.textStream) {
		pieces.push(piece);
	}
	return pieces.length > 1 && pieces.join("").includes(mark);
};

/** Why some work failed, or nothing when it did not. */
const failureOf = async (work: () => Promise<unknown>): Promise<string> => {
	try {
		await work();
		return "";
	} catch (error) {
		return String(error);
	}
};

/** Told each check's outcome as soon as there is one, so a check that never ends shows which it is. */
type Report = (line: Line) => Promise<void> | void;

/** Runs the steps one after the other: each builds on what the ones before it wrote. */
const inTurn = async (steps: readonly Step[], report: Report): Promise<Line[]> => {
	const [first, ...rest] = steps;
	if (first === undefined) {
		return [];
	}
	let ok = false;
	const failure = await failureOf(async () => {
		ok = await first.holds();
	});
	const line = { ok, text: failure === "" ? first.name : `${first.name}: ${failure}` };
	await report(line);
	return [line, ...(await inTurn(rest, report))];
};

/** Reports nothing: the outcomes are read once all the checks are over. */
const quiet: Report = () => {
	// Nothing to do.
};

/** What the form holds for a new provider of a vendor at the vendor's own address. */
const draftOf = (vendorId: string, change: Partial<ProviderDraft> = {}): ProviderDraft => ({
	...blankDraft(vendorId, []),
	apiKey: standInKey,
	...change,
});

/**
 * Does everything once, as this example's app, and says how it went, a line
 * for each check. The host's config file should not be there yet.
 */
async function runChecks(host: Host, report: Report = quiet): Promise<Line[]> {
	const store = createSettings({ host, roles });
	await store.get().reload();
	const now = (): Settings => store.get();
	/** Whether the settings called a role's model after the last change, and it answered. */
	const called = async (id: string): Promise<boolean> => {
		await store.idle();
		const verdict = now().verdicts[id];
		return verdict !== undefined && !verdict.pending && verdict.reason === undefined;
	};
	const vendorIds = Object.keys(vendors);
	const named = (name: string): boolean =>
		now().providers.some((provider) => provider.name === name);
	const addresses = [...vendorIds.map((id) => `${id}:mock-small`), "local:mock-small"];
	const steps = [
		step("starts with nothing set up", () =>
			Promise.resolve(now().providers.length === 0 && !now().ready && now().problem === undefined),
		),
		...vendorIds.map((id) =>
			step(`adds ${id} with a key`, async () => {
				await done(now().saveProvider(draftOf(id)));
				return named(id) && now().providers.find(({ name }) => name === id)?.missing.length === 0;
			}),
		),
		step("refuses a second provider of the same name, in the form's own terms", async () => {
			const refusal = await now().saveProvider(draftOf("openai"));
			return refusal?.name === "taken";
		}),
		step("adds a server that speaks OpenAI's API at its own address", async () => {
			const address = ownServer.baseURL;
			await done(now().saveProvider(draftOf("openai", { name: "local", baseURL: address })));
			return now().text.includes('"store": false') && named("local");
		}),
		step("asks that server for its models", async () => {
			await store.idle();
			return now().offered.local?.join(",") === "mock-large,mock-small";
		}),
		...addresses.map((address) =>
			step(`gives the default role ${address}, and its model answers the call`, async () => {
				await done(now().setRole("default", address));
				return now().ready && (await called("default"));
			}),
		),
		step("serves a role the user left alone with the default role's model", () =>
			Promise.resolve(now().catalog?.describe("analysis").key === "local:mock-small"),
		),
		...addresses.map((id) => step(`asks ${id}`, () => asked(now(), id))),
		...addresses.map((id) => step(`streams from ${id}`, () => streamed(now(), id))),
		step("gives a provider another name, and its roles follow", async () => {
			await done(now().saveProvider(draftOf("openai", { name: "main", apiKey: "" }), "openai"));
			await done(now().setRole("analysis", "main:mock-large"));
			await done(now().saveProvider(draftOf("openai", { apiKey: "" }), "main"));
			return now().roles[1]?.address === "openai:mock-large" && (await called("analysis"));
		}),
		step("reads the answer of a request the server refuses", async () => {
			const fetch = host.fetch ?? globalThis.fetch;
			const response = await fetch(`${origin}/openai/v1/responses`, {
				method: "POST",
				headers: { authorization: "Bearer wrong", "content-type": "application/json" },
				body: "{}",
			});
			const said = await response.text();
			return response.status === 401 && said.includes("Incorrect API key");
		}),
		step("stores a wrong key", async () => {
			await done(now().saveProvider(draftOf("openai", { apiKey: "wrong" }), "openai"));
			const found = await host.lookup(["OPENAI_API_KEY"]);
			return found.OPENAI_API_KEY === "wrong";
		}),
		step("says why when a key is wrong, in the provider's own words", async () => {
			await store.idle();
			return now().verdicts.analysis?.reason === "401 Incorrect API key provided.";
		}),
		step("takes the right key again, and the model answers", async () => {
			await done(now().saveProvider(draftOf("openai"), "openai"));
			return called("analysis");
		}),
		step("takes a provider away, with its key and its roles", async () => {
			await done(now().removeProvider("openai"));
			const found = await host.lookup(["OPENAI_API_KEY"]);
			return (
				!named("openai") &&
				now().roles[1]?.address === undefined &&
				found.OPENAI_API_KEY === undefined
			);
		}),
		step("refuses a config that is not one, with where it is wrong", async () => {
			const refusal = await now().saveText('{ "providers": { "acme": { "baseUrl": "x" } } }');
			return (refusal?.reason ?? "").includes("at providers.acme");
		}),
		step("saves a gateway's config as JSON, and asks for the key it names", async () => {
			await done(now().saveText(textOf(gateway)));
			const [acme] = now().providers;
			return (
				acme !== undefined &&
				!acme.simple &&
				acme.missing.join(",") === "ACME_API_KEY" &&
				!now().ready
			);
		}),
		step("stores that key, and both of the gateway's routes answer", async () => {
			await done(now().setKeys({ ACME_API_KEY: standInKey }));
			const openai = await asked(now(), "default");
			return openai && (await asked(now(), "acme:gemini-3.8-flash")) && (await called("default"));
		}),
		step("writes no key into the config file", () =>
			Promise.resolve(!now().text.includes(standInKey)),
		),
		step("opens nothing but the documentation in the user's browser", async () => {
			// Only a refusal is asked for: a page of the documentation would be opened for real.
			const elsewhere = "https://example.com/";
			const refusal = await now().open(elsewhere);
			// A host with no way to the browser opens nothing at all.
			return host.open === undefined || (refusal?.reason ?? "").includes(elsewhere);
		}),
	];
	return inTurn(steps, report);
}

export { type Line, type Report, runChecks };
