import type { FetchFunction } from "ai-sdk-catalog";
import {
	blankDraft,
	CatalogSettings,
	createSettings,
	labelsFor,
	memoryHost,
	type Settings,
	type Store,
} from "ai-sdk-catalog-settings";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// The settings screen of ai-sdk-catalog-settings as the pages show it. It is
// the package's own component, drawn to HTML while the site is built, and what
// it shows is what the package makes of the user's steps. So a page shows what
// an app shows, and needs no script in the browser for it.

/** One thing the user does, with the settings as they are then. */
type Step = (settings: Settings) => unknown;

/** The form of Google, its key pasted. The screen shows a dot for each letter of the key. */
const google = { ...blankDraft("google", []), apiKey: "a-key-pasted-from-the-page-of-the-vendor" };

const pasteKey: Step = (settings) => {
	settings.setPending({ draft: google });
};
const saveGoogle: Step = (settings) => settings.saveProvider(google);
const saveWrongKey: Step = (settings) => settings.saveProvider({ ...google, apiKey: "another" });
const chooseModel: Step = (settings) => settings.setRole("default", "google:gemini-3.1-flash-lite");
const openGoogle: Step = (settings) => {
	settings.setPending({ draft: blankDraft("google", []), previous: google.name });
};
/** A server of the user's own, which speaks OpenAI's API. */
const typeOllama: Step = (settings) => {
	const draft = { ...blankDraft("openai", []), name: "ollama" };
	settings.setPending({ draft: { ...draft, baseURL: "http://localhost:11434/v1" } });
};
const showJson: Step = (settings) => {
	settings.showJson(true);
};

/** The moments of the screen's use the pages show: what the user has done since it first opened. */
const moments = {
	empty: [],
	"new-provider": [pasteKey],
	"no-model": [saveGoogle],
	ready: [saveGoogle, chooseModel],
	"wrong-key": [saveWrongKey, chooseModel],
	"own-server": [saveGoogle, chooseModel, typeOllama],
	"open-provider": [saveGoogle, chooseModel, openGoogle],
	json: [saveGoogle, chooseModel, showJson],
} satisfies Record<string, readonly Step[]>;

type MomentName = keyof typeof moments;

/** Google as the screen reaches it: it takes the one key and refuses any other. The build asks nothing of the network. */
const answer: FetchFunction = (_input, init) => {
	const taken = new Headers(init?.headers).get("x-goog-api-key") === google.apiKey;
	const message = "API key not valid. Please pass a valid API key.";
	return Promise.resolve(
		taken
			? new Response("data: {}\n\n", { headers: { "content-type": "text/event-stream" } })
			: Response.json(
					{ error: { code: 400, message, status: "INVALID_ARGUMENT" } },
					{ status: 400 },
				),
	);
};

/** Takes steps one after the other, each with the settings the one before it left. */
const take = async ([step, ...rest]: readonly Step[], store: Store): Promise<void> => {
	if (step !== undefined) {
		await step(store.get());
		await take(rest, store);
	}
};

/**
 * The screen at a moment, as HTML, in the language of a tag. `role` is the name
 * of something the app uses a model for besides its default, in that language.
 */
const screenOf = async (name: MomentName, language: string, role?: string): Promise<string> => {
	const store = createSettings({
		host: { ...memoryHost(), fetch: answer },
		roles: role === undefined ? [] : [{ name: "analysis", label: role, required: false }],
	});
	await store.get().reload();
	await take(moments[name], store);
	await store.idle();
	const screen = createElement(CatalogSettings, {
		settings: store.get(),
		labels: labelsFor(language),
	});
	// React adds a script that holds a form's submit back until the page is alive, which a picture never is.
	return renderToStaticMarkup(screen).replaceAll(/<script>.*?<\/script>/gsu, "");
};

export { type MomentName, screenOf };
