// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, useMemo, useState, useTransition } from "react";

import type { Labels } from "../labels.ts";
import { en } from "../languages.ts";
import type { Settings } from "../settings.ts";
import { Problem } from "./field.tsx";
import { GuideLink } from "./guide-link.tsx";
import { JsonEditor } from "./json-editor.tsx";
import { ProviderList } from "./provider-list.tsx";
import { RoleList } from "./role-list.tsx";
import { type Screen, ScreenContext } from "./screen.ts";

interface CatalogSettingsProps {
	/** What `useCatalogSettings` returned. */
	settings: Settings;
	/** The screen's words. Default: English. `labelsFor` picks the ones for a language tag. */
	labels?: Labels;
}

/**
 * The settings screen of an app that uses ai-sdk-catalog: the providers, then
 * which model each role of the app uses, and, for whoever wants it, the same
 * config as JSON, with a link to the page that shows what such a config looks
 * like.
 *
 * The form and the JSON are two views of one thing. What is typed into the
 * form and not saved yet shows in the JSON, and what is changed in the JSON
 * and not saved yet shows in the form: the switch between them loses nothing.
 * All of it is held by the settings (`useCatalogSettings`): this component
 * only draws them. Every saved change is written straight to the config file.
 *
 * @example
 * ```tsx
 * const settings = useCatalogSettings({ host, roles });
 * return <CatalogSettings settings={settings} labels={labelsFor("ja")} />;
 * ```
 */
function CatalogSettings({ settings, labels = en }: CatalogSettingsProps): JSX.Element {
	const [saving, start] = useTransition();
	/** Why the host could not show the page the link leads to. */
	const [unopened, setUnopened] = useState<string>();
	const screen = useMemo((): Screen => ({ settings, t: labels }), [settings, labels]);
	const { json } = settings;
	if (settings.loading) {
		return <div className="acs" aria-busy="true" />;
	}
	return (
		<ScreenContext value={screen}>
			<div className="acs">
				{settings.failure === undefined ? undefined : (
					<p className="acs-error" role="alert">
						{labels.failed(settings.failure)}
					</p>
				)}
				{json.shown ? (
					<JsonEditor text={json.text} problem={json.problem} onText={settings.typeJson} />
				) : (
					<>
						<ProviderList />
						{settings.providers.length === 0 ? undefined : <RoleList />}
					</>
				)}
				<div className="acs-foot" data-acs-part="foot">
					<label className="acs-switch">
						<input
							type="checkbox"
							role="switch"
							checked={json.shown}
							disabled={json.only}
							onChange={(event) => {
								settings.showJson(event.target.checked);
							}}
						/>
						<span>{labels.editAsJson}</span>
					</label>
					<GuideLink onRefusal={setUnopened} />
					{/* The one button that saves the screen as a whole: the text, or, back in the form, what was changed as text. A form that is open has its own. */}
					{json.shown || (settings.dirty && settings.pending === undefined) ? (
						<button
							type="button"
							className="acs-button acs-button-primary"
							disabled={saving || !json.unsaved}
							onClick={() => {
								start(async () => {
									await settings.saveJson();
								});
							}}
						>
							{labels.save}
						</button>
					) : undefined}
					<Problem reason={unopened} />
				</div>
			</div>
		</ScreenContext>
	);
}

export { CatalogSettings, type CatalogSettingsProps };
