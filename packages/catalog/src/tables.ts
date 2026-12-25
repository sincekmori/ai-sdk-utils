// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { isRecord } from "@ai-sdk/provider-utils";

// Small helpers for plain data: the config is tables (objects) all the way down.

/**
 * `table[key]` when there is a table and it has that key itself: never an
 * inherited member such as `constructor`.
 */
export const own = <T>(
	table: Readonly<Record<string, T>> | undefined,
	key: string,
): T | undefined => (table !== undefined && Object.hasOwn(table, key) ? table[key] : undefined);

/** The table without the entries whose value is `undefined`. */
export const defined = <T extends object>(table: T): T =>
	Object.fromEntries(Object.entries(table).filter(([, value]) => value !== undefined)) as T;

/**
 * The one rule for putting one piece of config on top of another: tables are
 * merged key by key, and anything else is replaced by the later value. A later
 * `undefined` says nothing, so it replaces nothing.
 */
export function merge(base: unknown, over: unknown): unknown {
	if (over === undefined) {
		return base;
	}
	if (!isRecord(over)) {
		return over;
	}
	// A table of `over` is always rebuilt, never handed on: the result is plain
	// objects of its own, whatever kind of object a parser made.
	const merged = new Map(isRecord(base) ? Object.entries(base) : []);
	for (const [key, value] of Object.entries(over)) {
		merged.set(key, merge(merged.get(key), value));
	}
	return Object.fromEntries(merged);
}

/** A copy of `value` in which every string, however deep, went through `change`. */
export function mapStrings(value: unknown, change: (text: string) => string): unknown {
	if (typeof value === "string") {
		return change(value);
	}
	if (Array.isArray(value)) {
		return value.map((item) => mapStrings(item, change));
	}
	if (isRecord(value)) {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, mapStrings(item, change)]),
		);
	}
	return value;
}
