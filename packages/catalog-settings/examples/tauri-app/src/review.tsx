import {
	CatalogSettings,
	en,
	type Host,
	ja,
	memoryHost,
	useCatalogSettings,
} from "ai-sdk-catalog-settings";
import { type JSX, useMemo } from "react";

import { standInKey } from "../mock/place.ts";
import { type Look, LookBar, useLook } from "./look.tsx";
import { rolesIn } from "./roles.ts";
import { type Scenario, scenarios } from "./scenarios.ts";
import { standInHost } from "./stand-in.ts";

// Every situation the settings screen meets, one under the other and each on
// a config of its own in memory: the page to look at when judging the screen.
// A number and a part's name ("4, roles") say where on it something is.

interface StageProps {
	name: string;
	/** Its place on the page, from 1. */
	number: number;
	scenario: Scenario;
	look: Look;
}

/** One scenario: the settings screen on that scenario's files, under a line that says when a user meets it. */
function Stage({ name, number, scenario, look }: StageProps): JSX.Element {
	const { japanese } = look;
	const host = useMemo((): Host => standInHost(memoryHost(scenario)), [scenario]);
	const roles = useMemo(() => rolesIn(japanese), [japanese]);
	const settings = useCatalogSettings({ host, roles });
	return (
		<section className="app-card" id={name}>
			<header className="app-head">
				<h2>
					{number}. {name}
				</h2>
				<a className="app-quiet" href={`?scenario=${name}`}>
					{japanese ? "この状態だけを開く" : "Open this one alone"}
				</a>
			</header>
			<p className="app-quiet">{scenario.about[japanese ? "ja" : "en"]}</p>
			<CatalogSettings settings={settings} labels={japanese ? ja : en} />
		</section>
	);
}

function Review(): JSX.Element {
	const [look, setLook] = useLook();
	const { japanese } = look;
	return (
		<main className="app">
			<header className="app-head">
				<div>
					<h1>{japanese ? "設定画面のすべての状態" : "Every state of the settings screen"}</h1>
					<p className="app-quiet">
						{japanese
							? `どれもメモリ上の設定で動き、リクエストはこの PC の代役サーバーに行きます（キーは ${standInKey}）。`
							: `Each runs on a config in memory, and requests go to the stand-in server on this machine (key: ${standInKey}).`}
					</p>
				</div>
				<LookBar look={look} onLook={setLook} review={false} />
			</header>
			{Object.entries(scenarios).map(([name, scenario], index) => (
				<Stage key={name} name={name} number={index + 1} scenario={scenario} look={look} />
			))}
		</main>
	);
}

export { Review, Stage };
