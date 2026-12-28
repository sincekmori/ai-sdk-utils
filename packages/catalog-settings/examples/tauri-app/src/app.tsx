import { streamText } from "ai";
import {
	CatalogSettings,
	en,
	type Host,
	ja,
	type Settings,
	useCatalogSettings,
} from "ai-sdk-catalog-settings";
import { type JSX, useMemo, useState, useTransition } from "react";

import { LookBar, useLook } from "./look.tsx";
import { rolesIn } from "./roles.ts";
import { scenarios } from "./scenarios.ts";

// A whole app around the settings screen. All it does with ai-sdk-catalog is
// here: one hook, one component, and `catalog("default")` where it needs a model.
// It names no vendor anywhere: which providers there are is the user's to say.

interface AppProps {
	host: Host;
	/** One line under the title: where this run's files and requests go. */
	about: string;
	/** The scenario shown, in a browser. In the Tauri window there is none to choose. */
	scenario?: string;
}

interface TryItProps {
	settings: Settings;
	japanese: boolean;
}

/** The app's own feature: it asks the catalog for a model by role, and knows nothing else. */
function TryIt({ settings, japanese }: TryItProps): JSX.Element {
	const [prompt, setPrompt] = useState(
		japanese ? "こんにちは。調子はどう？" : "Hello, how are you?",
	);
	const [answer, setAnswer] = useState("");
	const [failed, setFailed] = useState(false);
	const [pending, start] = useTransition();
	const { catalog, ready } = settings;
	const send = (): void => {
		if (catalog !== undefined) {
			start(async () => {
				setAnswer("");
				setFailed(false);
				const result = streamText({
					model: catalog("default"),
					prompt,
					maxRetries: 0,
					onError: ({ error }) => {
						setFailed(true);
						setAnswer(error instanceof Error ? error.message : String(error));
					},
				});
				for await (const piece of result.textStream) {
					setAnswer((before) => before + piece);
				}
			});
		}
	};
	return (
		<section className="app-card">
			<h2>{japanese ? "アプリ本体の機能（例）" : "The app's own feature (an example)"}</h2>
			<p className="app-quiet">
				{japanese
					? 'アプリのコードは catalog("default") と書くだけです。どのプロバイダーのどのモデルかは、上の設定が決めます。'
					: 'The app\'s code only says catalog("default"). Which model of which provider is decided above.'}
			</p>
			<form className="app-line" action={send}>
				<input
					aria-label={japanese ? "質問" : "Prompt"}
					value={prompt}
					onChange={(event) => {
						setPrompt(event.target.value);
					}}
				/>
				<button type="submit" disabled={!ready || pending}>
					{japanese ? "送る" : "Send"}
				</button>
			</form>
			{answer === "" ? undefined : (
				<p className={failed ? "app-answer app-bad" : "app-answer"}>{answer}</p>
			)}
		</section>
	);
}

function App({ host, about, scenario }: AppProps): JSX.Element {
	const [look, setLook] = useLook();
	const { japanese } = look;
	const roles = useMemo(() => rolesIn(japanese), [japanese]);
	const settings = useCatalogSettings({ host, roles });
	const meets = scenario === undefined ? undefined : scenarios[scenario]?.about;
	return (
		<main className="app">
			<header className="app-head">
				<div>
					<h1>Sample app{scenario === undefined ? "" : `: ${scenario}`}</h1>
					{meets === undefined ? undefined : (
						<p className="app-quiet">{meets[japanese ? "ja" : "en"]}</p>
					)}
					<p className="app-quiet">{about}</p>
				</div>
				<LookBar look={look} onLook={setLook} review={scenario !== undefined} />
			</header>
			<section className="app-card">
				<CatalogSettings settings={settings} labels={japanese ? ja : en} />
			</section>
			<TryIt settings={settings} japanese={japanese} />
		</main>
	);
}

export { App, type AppProps };
