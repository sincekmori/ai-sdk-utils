// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// What the app tells the screen: what it uses models for, and nothing else.
// Where the models are and which one is used is the user's to say.

/** One thing the app uses a model for. The name is the one its code asks the catalog for. */
interface RoleSpec {
	name: string;
	/** The name shown on screen. */
	label: string;
	/**
	 * Whether the user has to choose a model for it. A role that is not required
	 * uses the default role's model until the user chooses another.
	 */
	required: boolean;
}

/**
 * The role every app has, whatever else it declares: the model the app uses
 * when nothing more specific is asked for. It is always required.
 */
const defaultRole = "default";

/** The name a provider's key is stored under when nothing names one: `ACME_API_KEY` for `acme`. */
const keyNameFor = (providerName: string): string =>
	`${providerName
		.toUpperCase()
		.replaceAll(/[^0-9A-Z]+/gu, "_")
		.replaceAll(/^_|_$/gu, "")}_API_KEY`;

export { defaultRole, keyNameFor, type RoleSpec };
