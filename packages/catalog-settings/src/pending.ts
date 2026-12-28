// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { envNames } from "ai-sdk-catalog";

import {
	type Around,
	draftOf,
	type ProviderDraft,
	type ProviderView,
	writtenAs,
} from "./providers.ts";
import { withProvider } from "./roles.ts";
import type { Snapshot } from "./snapshot.ts";
import { blank, parse, print, type Table } from "./table.ts";

// The provider form that is open, as something the whole screen knows about.
// What is typed into it is not saved yet, and the config as text has to show it
// all the same: the form and the text are two views of one thing.

/** The provider form that is open, with what is typed into it. */
interface Pending {
	/** What the form holds. Left out while a new provider has no vendor yet. */
	draft?: ProviderDraft;
	/** The name of the provider it changes. Left out, it adds one. */
	previous?: string;
}

/** The open form's draft, when it has a name to go under. */
const namedDraft = (pending: Pending | undefined): ProviderDraft | undefined =>
	pending?.draft === undefined || pending.draft.name.trim() === "" ? undefined : pending.draft;

/** The config with the open form's provider in it, the way saving the form would write it. */
function withPending(data: Table, pending: Pending | undefined, around: Around): Table {
	const draft = namedDraft(pending);
	if (draft === undefined) {
		return data;
	}
	const { name, entry } = writtenAs(draft, around, pending?.previous);
	return withProvider(data, { name, entry, previous: pending?.previous });
}

/** The key typed into the open form, under the name the config gives it. */
function typedKeys(pending: Pending | undefined, around: Around): Record<string, string> {
	const draft = namedDraft(pending);
	const typed = draft?.apiKey.trim() ?? "";
	if (draft === undefined || typed === "") {
		return {};
	}
	return { [writtenAs(draft, around, pending?.previous).keyName]: typed };
}

/**
 * The open form after the config changed under it, as it does when the text is
 * edited: the form of the provider that now has its name, with the key that
 * was typed. No form when the config has no such provider any more, or one the
 * form cannot show.
 */
function repended(
	pending: Pending | undefined,
	providers: readonly ProviderView[],
): Pending | undefined {
	const draft = namedDraft(pending);
	const provider = providers.find(({ name }) => name === draft?.name.trim());
	return draft === undefined || provider === undefined || !provider.simple
		? undefined
		: { draft: { ...draftOf(provider), apiKey: draft.apiKey }, previous: provider.name };
}

/**
 * The config as text, the way the screen holds it now: the file's own text
 * while nothing is unsaved, and otherwise the config with the open form's
 * provider and what was changed as text before (`dirty`).
 */
function textOf(shown: Snapshot, pending: Pending | undefined, dirty: boolean): string {
	const held = withPending(shown.data, pending, shown);
	if (!dirty && held === shown.data) {
		return shown.text === "" ? blank : shown.text;
	}
	// A config that is only beginning has both of its halves to write on.
	return print({ providers: {}, roles: {}, ...held });
}

/**
 * The names a config's text uses as `{env:NAME}` that have no value among the
 * ones given. A config saved as text with such a name is not done: the form is
 * where the screen asks for the key.
 */
const unanswered = (text: string, values: Readonly<Record<string, string>>): string[] =>
	envNames(parse(text).data).filter((name) => values[name] === undefined);

export { type Pending, repended, textOf, typedKeys, unanswered, withPending };
