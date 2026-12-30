import type { Seed } from "ai-sdk-catalog-settings";

import { origin, standInKey } from "../mock/place.ts";

// The situations a settings screen meets, each as a config file and its keys.
// The browser preview starts from one of them in memory (`?scenario=two`);
// scripts/sandbox.ts writes one into `.sandbox/` for the Tauri app.

/** A scenario: what the app's files hold, and when a user meets it. */
interface Scenario extends Seed {
	about: { en: string; ja: string };
}

const textOf = (config: object): string => `${JSON.stringify(config, undefined, 2)}\n`;

const openai = { vendor: "openai", apiKey: "{env:OPENAI_API_KEY}" };

/**
 * A server that speaks OpenAI's API at its own address: this example's
 * stand-in, as Ollama would be. The stand-in asks for a key everywhere; Ollama
 * asks for none.
 */
const local = {
	vendor: "openai",
	baseURL: `${origin}/v1`,
	apiKey: "{env:LOCAL_API_KEY}",
	settings: { providerOptions: { openai: { store: false } } },
};

/** A gateway's config, as someone would hand it over: two vendors' APIs behind one endpoint. */
const gateway = {
	providers: {
		acme: {
			baseURL: `${origin}/gateway`,
			apiKey: "{env:ACME_API_KEY}",
			query: { "api-version": "2026-01-01" },
			routes: {
				openai: { path: "openai/{model}", api: "chat" },
				google: { path: "google/{model}:{method}" },
			},
			models: { "gpt-6-astra": { route: "openai" }, "gemini-3.8-flash": { route: "google" } },
		},
	},
	roles: { default: "acme:gpt-6-astra" },
};

const scenarios: Record<string, Scenario> = {
	empty: {
		about: {
			en: "The first time: there is no config yet.",
			ja: "はじめて開いたとき。設定はまだありません。",
		},
	},
	one: {
		text: textOf({ providers: { openai } }),
		keys: { OPENAI_API_KEY: standInKey },
		about: {
			en: "One provider is set up, and no role has a model yet.",
			ja: "プロバイダーを 1 つ設定した直後。モデルの割り当てはまだです。",
		},
	},
	two: {
		text: textOf({
			providers: { openai, local },
			roles: { default: "openai:mock-small" },
		}),
		keys: { OPENAI_API_KEY: standInKey, LOCAL_API_KEY: standInKey },
		about: {
			en: "OpenAI, and a server that speaks OpenAI's API at another address (Ollama, for one).",
			ja: "OpenAI と、OpenAI の API を話す別のアドレスのサーバー（Ollama など）。",
		},
	},
	gateway: {
		text: textOf(gateway),
		about: {
			en: "A gateway's config was saved as JSON, and its key is not there yet.",
			ja: "ゲートウェイの設定を JSON で保存した直後。キーはまだありません。",
		},
	},
	"gateway-ready": {
		text: textOf(gateway),
		keys: { ACME_API_KEY: standInKey },
		about: {
			en: "The same gateway, with its key.",
			ja: "同じゲートウェイに、キーを入れたあと。",
		},
	},
	"wrong-key": {
		text: textOf({ providers: { openai }, roles: { default: "openai:mock-small" } }),
		keys: { OPENAI_API_KEY: "not-the-key" },
		about: {
			en: "The stored key is wrong. Choosing a model for a role says so.",
			ja: "保存したキーが違っています。モデルを割り当てると、そう表示されます。",
		},
	},
	broken: {
		text: '{\n  "providers": {\n    "openai": { "vendor": "openai" }\n  }\n  "roles": {}\n}\n',
		about: {
			en: "The config file was edited by hand and is no longer JSON.",
			ja: "設定ファイルを手で直して、JSON でなくなったとき。",
		},
	},
	locked: {
		keyRefusal: "the system keychain is locked: unlock it and try again",
		about: {
			en: "The key store refuses to keep a key.",
			ja: "キーの保存先が、キーを受け付けないとき。",
		},
	},
};

export { gateway, local, type Scenario, scenarios, textOf };
