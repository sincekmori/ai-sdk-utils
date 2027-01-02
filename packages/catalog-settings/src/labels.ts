// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { FieldProblem } from "./providers.ts";

/** The fields of the form whose problems the screen says in words. */
type CheckedField = "apiKey" | "baseURL" | "name";

/**
 * Every word the screen shows, in one language. The screen says little: a
 * heading, a field's name, a button. A vendor's own settings (Base URL,
 * Organization) keep the names the vendor gives them, in every language.
 */
interface Labels {
	/** The heading over the providers. */
	providers: string;
	/** The heading over the roles. */
	roles: string;
	/** The role every app has. */
	defaultRole: string;
	chooseProvider: string;
	chooseModel: string;
	/** A role that is not required and has no model of its own. The default role's model serves it. */
	unset: string;
	name: string;
	apiKey: string;
	headers: string;
	/** For a screen reader: the two halves of a header, and the buttons that show only a mark. */
	headerName: string;
	headerValue: string;
	addHeader: string;
	removeHeader: string;
	addProvider: string;
	save: string;
	cancel: string;
	remove: string;
	removeSure: (name: string) => string;
	/** The switch to the config as text. */
	editAsJson: string;
	/** The link beside that switch, to the page of the documentation that shows what such a text looks like. */
	configGuide: string;
	/** Where that link leads, for a language the documentation is written in. Left out, the link leads to the page in the language the user's browser asks for. */
	configGuideUrl?: string;
	/** What is wrong with a field. */
	problem: (field: CheckedField, kind: FieldProblem) => string;
	/** The config file could not be read at all. */
	failed: (reason: string) => string;
}

export type { CheckedField, Labels };
