// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { loadOptionalSetting } from "@ai-sdk/provider-utils";

import { mapStrings } from "./tables.ts";

/** Finds the value a `{env:NAME}` in a config stands for, by its name. */
export type Lookup = (name: string) => string | undefined;

/** The default lookup: the environment variable of that name, where the runtime has any. */
export const fromEnvironment: Lookup = (name) =>
	loadOptionalSetting({ settingValue: undefined, environmentVariableName: name });

/**
 * A `{env:NAME}` in a config's text. Used with `replaceAll` and `matchAll`
 * only, which both start from the beginning each time.
 */
export const envReference = /\{env:(?<name>[^{}]+)\}/gu;

/** The fields of a route in which `{env:NAME}` stands for a value. Everything else is read as written. */
export const envFields = ["baseURL", "apiKey", "headers", "query", "options"] as const;

/**
 * How a config writes "the value of this name": `envRef("OPENAI_API_KEY")` is
 * `"{env:OPENAI_API_KEY}"`. For a program that writes configs, such as a
 * settings screen that keeps the key itself somewhere else.
 */
export const envRef = (name: string): string => `{env:${name}}`;

/**
 * The name a text stands for when it is one `{env:NAME}` and nothing else.
 * Undefined for any other text, a literal value included.
 */
export const envNameOf = (text: string): string | undefined => {
	const [found, ...more] = text.matchAll(envReference);
	return found !== undefined && more.length === 0 && found[0] === text
		? found.groups?.name
		: undefined;
};

/**
 * A copy of a value in which every `{env:NAME}`, however deep, is replaced by
 * what the lookup gives for the name. `missing` is told each name that has no
 * value, and says what stands there instead (or throws).
 */
export const fillEnv = <T>(value: T, env: Lookup, missing: (name: string) => string): T =>
	mapStrings(value, (text) =>
		text.replaceAll(envReference, (_whole, name: string) => env(name) ?? missing(name)),
	) as T;
