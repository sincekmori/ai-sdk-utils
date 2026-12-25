// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { JSX } from "react";

import { draftOf, type ProviderView } from "../providers.ts";
import { Problem } from "./field.tsx";
import { ChevronIcon, PlusIcon } from "./icons.tsx";
import { KeysForm } from "./keys-form.tsx";
import { ProviderForm } from "./provider-form.tsx";
import { useScreen } from "./screen.ts";

interface ProviderTileProps {
	provider: ProviderView;
}

/** One provider: its name, and when opened, its settings. */
function ProviderTile({ provider }: ProviderTileProps): JSX.Element {
	const { settings } = useScreen();
	const { pending, setPending } = settings;
	const open = pending?.previous === provider.name;
	// A provider that names a key nobody has given shows the field for it at once.
	const shown = open || provider.missing.length > 0;
	const { reason } = settings.listed[provider.name] ?? {};
	const close = (): void => {
		setPending();
	};
	return (
		<div className="acs-tile" data-acs-part="provider">
			<button
				type="button"
				className="acs-tile-head"
				aria-expanded={shown}
				onClick={() => {
					setPending(open ? undefined : { draft: draftOf(provider), previous: provider.name });
				}}
			>
				<span>{provider.name}</span>
				<ChevronIcon />
			</button>
			{/* Why the server's own models are not on offer. */}
			<Problem reason={reason} />
			{shown && provider.simple ? (
				<ProviderForm
					provider={provider}
					draft={open ? pending.draft : draftOf(provider)}
					onDraft={(draft) => {
						setPending({ draft, previous: provider.name });
					}}
					onDone={close}
				/>
			) : undefined}
			{shown && !provider.simple ? <KeysForm provider={provider} onDone={close} /> : undefined}
		</div>
	);
}

/**
 * The providers, each a surface of its own, and the form that adds one. While
 * there is none, that form is what the screen starts with. One form is open at
 * a time: what is typed into it is the screen's (see `Pending`).
 */
function ProviderList(): JSX.Element {
	const { settings, t } = useScreen();
	const { pending, setPending } = settings;
	const none = settings.providers.length === 0;
	const adding = none || (pending !== undefined && pending.previous === undefined);
	return (
		<section className="acs-section" data-acs-part="providers">
			<div className="acs-heading">
				<h3 className="acs-title">{t.providers}</h3>
				{adding ? undefined : (
					<button
						type="button"
						className="acs-button acs-button-icon"
						aria-label={t.addProvider}
						onClick={() => {
							setPending({});
						}}
					>
						<PlusIcon />
					</button>
				)}
			</div>
			{settings.providers.map((provider) => (
				<ProviderTile key={provider.name} provider={provider} />
			))}
			{adding ? (
				<div className="acs-tile" data-acs-part="add-provider">
					<ProviderForm
						draft={pending?.previous === undefined ? pending?.draft : undefined}
						onDraft={(draft) => {
							setPending({ draft });
						}}
						onDone={() => {
							setPending();
						}}
					/>
				</div>
			) : undefined}
		</section>
	);
}

export { ProviderList, ProviderTile };
