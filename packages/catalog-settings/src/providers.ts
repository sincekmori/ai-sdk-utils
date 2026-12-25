// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { envNameOf, envNames, envRef } from "ai-sdk-catalog";

import { keyNameFor } from "./app.ts";
import { isTable, type Table, tableAt, textAt } from "./table.ts";
import { isOwn, trimmed, type Vendor, vendors } from "./vendors.ts";

// A provider as the form sees it, and as the form writes it. The form knows a
// vendor's usual settings; whatever else a provider says (a gateway's layout,
// its models, another API) was written as JSON and is left as it is.

/** One provider of the config, as the screen shows it. */
interface ProviderView {
	/** Its name in the config: the part of a model's address before the `:`. */
	name: string;
	/** The vendor that speaks to it, by the name a config's `vendor` uses. */
	vendorId: string;
	/** That vendor, when it is one the screen offers. */
	vendor?: Vendor;
	/** Its address: the one it states, or its vendor's own. */
	baseURL: string;
	/** The vendor's other settings it states, by name. */
	options: Record<string, string>;
	headers: [name: string, value: string][];
	/** The name its key is stored under, when its key is one `{env:NAME}`. */
	keyName?: string;
	/** Every name it uses as `{env:NAME}`, its key's included. */
	keyNames: string[];
	/** The ones of those names that have no value yet. */
	missing: string[];
	/** The models its `models` table names. */
	models: string[];
	/** Whether the form can show all of it. What it cannot is edited as JSON. */
	simple: boolean;
}

/** One line of the form's headers. `id` tells the lines apart while they are edited. */
interface HeaderRow {
	id: number;
	name: string;
	value: string;
}

/** What the form holds while a provider is added or changed. */
interface ProviderDraft {
	vendorId: string;
	name: string;
	/** A key as typed. Empty: the key stays as it is. */
	apiKey: string;
	baseURL: string;
	options: Record<string, string>;
	headers: HeaderRow[];
}

/** What is wrong with one field of the form. */
type FieldProblem = "invalid" | "required" | "taken";

/** Why a change was not made: the form's fields that are wrong, or what the host or the config said. */
interface Refusal {
	name?: FieldProblem;
	apiKey?: FieldProblem;
	baseURL?: FieldProblem;
	reason?: string;
}

/** The fields of a provider the form reads and writes. */
const known = new Set(["vendor", "baseURL", "apiKey", "headers", "options", "settings"]);

const textsOf = (table: Table): [string, string][] =>
	Object.entries(table).flatMap(([key, value]) =>
		typeof value === "string" ? [[key, value] as [string, string]] : [],
	);

/** Whether the form can show every word of a provider's entry. */
const isSimple = (entry: Table, vendor: Vendor | undefined): boolean => {
	const key = textAt(entry, "apiKey");
	const options = tableAt(entry, "options");
	const { settings } = entry;
	// The settings the form itself writes for a provider at another address.
	const written =
		vendor === undefined || isOwn(vendor, textAt(entry, "baseURL") ?? "")
			? undefined
			: vendor.elsewhere?.settings;
	return (
		vendor !== undefined &&
		Object.keys(entry).every((field) => known.has(field)) &&
		(key === undefined || envNameOf(key) !== undefined) &&
		Object.entries(options).every(
			([name, value]) => vendor.options.includes(name) && typeof value === "string",
		) &&
		(settings === undefined || JSON.stringify(settings) === JSON.stringify(written))
	);
};

/** The providers of a config, in the order the config has them. */
function providersOf(data: Table, found: Readonly<Record<string, string>>): ProviderView[] {
	return Object.entries(tableAt(data, "providers")).flatMap(([name, entry]) => {
		if (!isTable(entry)) {
			return [];
		}
		const vendorId = textAt(entry, "vendor") ?? name;
		const { [vendorId]: vendor } = vendors;
		const keyNames = envNames({ providers: { [name]: entry } });
		return [
			{
				name,
				vendorId,
				vendor,
				baseURL: textAt(entry, "baseURL") ?? vendor?.baseURL ?? "",
				options: Object.fromEntries(textsOf(tableAt(entry, "options"))),
				headers: textsOf(tableAt(entry, "headers")),
				keyName: envNameOf(textAt(entry, "apiKey") ?? ""),
				keyNames,
				missing: keyNames.filter((key) => found[key] === undefined),
				models: Object.keys(tableAt(entry, "models")),
				simple: isSimple(entry, vendor),
			},
		];
	});
}

/** What the form starts from for a provider that is there. */
const draftOf = (provider: ProviderView): ProviderDraft => ({
	vendorId: provider.vendorId,
	name: provider.name,
	apiKey: "",
	baseURL: provider.baseURL,
	options: provider.options,
	headers: provider.headers.map(([name, value], id) => ({ id, name, value })),
});

/** A name no provider has: the vendor's own name while it is free, and none after that. */
const freeName = (vendorId: string, taken: readonly string[]): string =>
	taken.includes(vendorId) ? "" : vendorId;

/** What the form starts from for a new provider of a vendor. */
const blankDraft = (vendorId: string, taken: readonly string[]): ProviderDraft => ({
	vendorId,
	name: freeName(vendorId, taken),
	apiKey: "",
	baseURL: vendors[vendorId]?.baseURL ?? "",
	options: {},
	headers: [],
});

/**
 * What the form itself can tell is wrong, with nothing sent anywhere. Whether a
 * key or an address is right shows only when a model is called.
 */
function problemsOf(
	draft: ProviderDraft,
	taken: readonly string[],
	hasKey: boolean,
): Refusal | undefined {
	const { [draft.vendorId]: vendor } = vendors;
	const name = draft.name.trim();
	const address = trimmed(draft.baseURL);
	const refusal: Refusal = {
		...(name === "" ? { name: "required" as const } : {}),
		...(name.includes(":") ? { name: "invalid" as const } : {}),
		...(taken.includes(name) ? { name: "taken" as const } : {}),
		...(address === "" || URL.canParse(address) ? {} : { baseURL: "invalid" as const }),
		// A vendor's own endpoint takes no request without a key; a server at
		// another address may need none.
		...(vendor !== undefined && isOwn(vendor, address) && !hasKey && draft.apiKey.trim() === ""
			? { apiKey: "required" as const }
			: {}),
	};
	return Object.keys(refusal).length === 0 ? undefined : refusal;
}

/** A table with only the members that say something. */
const stated = (members: readonly [string, string][]): Table | undefined => {
	const kept = members
		.map(([key, value]) => [key.trim(), value.trim()] as const)
		.filter(([key, value]) => key !== "" && value !== "");
	return kept.length === 0 ? undefined : Object.fromEntries(kept);
};

/**
 * The entry the form writes for a provider. The key is named, never written:
 * its value goes to the key store.
 */
function entryOf(draft: ProviderDraft, keyName: string | undefined): Table {
	const { [draft.vendorId]: vendor } = vendors;
	const address = trimmed(draft.baseURL);
	const elsewhere = vendor !== undefined && !isOwn(vendor, address);
	const entry: Table = {
		// Always said, so that the provider can be given another name.
		vendor: draft.vendorId,
		baseURL: elsewhere ? address : undefined,
		apiKey: keyName === undefined ? undefined : envRef(keyName),
		headers: stated(draft.headers.map(({ name, value }) => [name, value])),
		options: stated(Object.entries(draft.options)),
		settings: elsewhere ? vendor.elsewhere?.settings : undefined,
	};
	return Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined));
}

/** A name for a provider's key that no other provider uses. */
const freeKeyName = (name: string, others: readonly ProviderView[]): string => {
	const taken = new Set(others.flatMap(({ keyNames }) => keyNames));
	const wanted = keyNameFor(name);
	let free = wanted;
	for (let count = 2; taken.has(free); count += 1) {
		free = `${wanted}_${count}`;
	}
	return free;
};

/** What a draft is written into: the providers there are, and the keys that have a value. */
interface Around {
	providers: readonly ProviderView[];
	found: Readonly<Record<string, string>>;
}

/** A draft as it is written. */
interface Written {
	/** The name the provider goes under. */
	name: string;
	entry: Table;
	/** The name its key is stored under. */
	keyName: string;
	/** Whether that name has a value already. */
	hasKey: boolean;
	/** The other providers' names. */
	taken: string[];
}

/**
 * How the form writes a draft: under which name, with which entry, and under
 * which name its key is kept. `previous` is the name the provider had, when it
 * is one that is there already.
 */
function writtenAs(draft: ProviderDraft, { providers, found }: Around, previous?: string): Written {
	const name = draft.name.trim();
	const others = providers.filter((provider) => provider.name !== previous);
	const before = providers.find((provider) => provider.name === previous);
	const keyName = before?.keyName ?? freeKeyName(name, others);
	const hasKey = found[keyName] !== undefined;
	const { [draft.vendorId]: vendor } = vendors;
	// A provider at its vendor's own address always names its key, typed yet or
	// not: the vendor takes no request without one, and a key the config names
	// is one the screen asks for.
	const named =
		draft.apiKey.trim() !== "" ||
		hasKey ||
		before?.keyName !== undefined ||
		(vendor !== undefined && isOwn(vendor, draft.baseURL));
	return {
		name,
		entry: entryOf(draft, named ? keyName : undefined),
		keyName,
		hasKey,
		taken: others.map((provider) => provider.name),
	};
}

export {
	type Around,
	blankDraft,
	draftOf,
	type FieldProblem,
	type HeaderRow,
	problemsOf,
	type ProviderDraft,
	providersOf,
	type ProviderView,
	type Refusal,
	writtenAs,
};
