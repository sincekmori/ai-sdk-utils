// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// The config file between its text and its data. The file is JSON, written
// whole each time: it has no comments to keep.

type Table = Record<string, unknown>;

const isTable = (value: unknown): value is Table =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** A table's member that is a table itself, or an empty table. */
const tableAt = (table: Table, key: string): Table => {
	const { [key]: member } = table;
	return isTable(member) ? member : {};
};

/** A table's member that is text. */
const textAt = (table: Table, key: string): string | undefined => {
	const { [key]: member } = table;
	return typeof member === "string" ? member : undefined;
};

/** What a text holds, and why not when it cannot be read. A file that is not there holds nothing. */
function parse(text: string): { data: Table; problem?: string } {
	if (text.trim() === "") {
		return { data: {} };
	}
	try {
		const data = JSON.parse(text) as unknown;
		return isTable(data) ? { data } : { data: {}, problem: "A config is a JSON object." };
	} catch (error) {
		return { data: {}, problem: error instanceof Error ? error.message : String(error) };
	}
}

/** The text a config is saved as. */
const print = (data: Table): string => `${JSON.stringify(data, undefined, 2)}\n`;

/** The text the editor starts from when there is no file yet. */
const blank = print({ providers: {}, roles: {} });

export { blank, isTable, parse, print, type Table, tableAt, textAt };
