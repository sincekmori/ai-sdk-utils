// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type Config, splitAddress } from "ai-sdk-catalog";

import { defaultRole, type RoleSpec } from "./app.ts";
import { isTable, type Table, tableAt, textAt } from "./table.ts";

// Roles in the config, and the changes to a config that have to keep roles and
// providers in step: a provider that gets another name takes its roles along,
// and one that goes takes them away.

/** One role as the screen shows it. */
interface RoleState {
	name: string;
	/** The name shown on screen. The default role has none of the app's: the screen names it. */
	label?: string;
	required: boolean;
	/** The address the user chose for it. Without one, a role that is not required uses the default's. */
	address?: string;
}

/** The address a role names, whichever way the role is written. */
const addressIn = (role: unknown): string | undefined => {
	if (typeof role === "string") {
		return role;
	}
	return isTable(role) ? textAt(role, "model") : undefined;
};

/** The provider's name in an address. */
const providerIn = (address: string): string => splitAddress(address).provider;

/** A role that points at the provider `from`, now pointing at `to`. Any other role, as it is. */
const repointed = (role: unknown, from: string, to: string): unknown => {
	const address = addressIn(role);
	if (address === undefined || providerIn(address) !== from) {
		return role;
	}
	const moved = `${to}${address.slice(from.length)}`;
	return isTable(role) ? { ...role, model: moved } : moved;
};

/** The roles of the app: the default one first, then the ones the app declares. */
function rolesOf(data: Table, specs: readonly RoleSpec[]): RoleState[] {
	const stated = tableAt(data, "roles");
	const own = specs.find(({ name }) => name === defaultRole);
	const first = { name: defaultRole, label: own?.label, required: true };
	const others = specs.filter(({ name }) => name !== defaultRole);
	return [first, ...others].map(({ name, label, required }) => ({
		name,
		label,
		required,
		address: addressIn(stated[name]),
	}));
}

/** The data with a role pointed at a model, or with the role taken out. A role written as a table keeps its settings. */
function withRole(data: Table, name: string, address?: string): Table {
	const roles = tableAt(data, "roles");
	const { [name]: now, ...others } = roles;
	if (address === undefined) {
		return { ...data, roles: others };
	}
	return {
		...data,
		roles: { ...roles, [name]: isTable(now) ? { ...now, model: address } : address },
	};
}

/** A provider's entry to put into the data. */
interface Placed {
	/** The name it goes under. */
	name: string;
	entry: Table;
	/** The name it had until now, when it had one. */
	previous?: string;
}

/**
 * The data with a provider's entry put in under a name. A provider that had
 * another name keeps its place, and the roles that pointed at the old name
 * point at the new one.
 */
function withProvider(data: Table, { name, entry, previous = name }: Placed): Table {
	const providers = Object.entries(tableAt(data, "providers"));
	const there = providers.some(([key]) => key === previous);
	const kept = providers.map(([key, value]) => (key === previous ? [name, entry] : [key, value]));
	const roles = Object.entries(tableAt(data, "roles")).map(([role, value]) => [
		role,
		repointed(value, previous, name),
	]);
	return {
		...data,
		providers: Object.fromEntries(there ? kept : [...kept, [name, entry]]),
		...(roles.length === 0 ? {} : { roles: Object.fromEntries(roles) }),
	};
}

/** The data without a provider, and without the roles that pointed at it. */
function withoutProvider(data: Table, name: string): Table {
	const elsewhere = ([, role]: [string, unknown]): boolean => {
		const address = addressIn(role);
		return address === undefined || providerIn(address) !== name;
	};
	const roles = Object.entries(tableAt(data, "roles"));
	return {
		...data,
		providers: Object.fromEntries(
			Object.entries(tableAt(data, "providers")).filter(([key]) => key !== name),
		),
		...(roles.length === 0
			? {}
			: { roles: Object.fromEntries(roles.filter((role) => elsewhere(role))) }),
	};
}

/**
 * The config a catalog is made from: a role the app declares, does not require
 * and the user left alone is served by the default role's model. So the app's
 * code can ask for every role it declares.
 */
function withFallbacks(config: Config, specs: readonly RoleSpec[]): Config {
	const roles = config.roles ?? {};
	const { [defaultRole]: usual } = roles;
	if (usual === undefined) {
		return config;
	}
	const borrowed = specs
		.filter(({ name, required }) => !required && name !== defaultRole && roles[name] === undefined)
		.map(({ name }) => [name, usual] as const);
	return { ...config, roles: { ...roles, ...Object.fromEntries(borrowed) } };
}

export {
	providerIn,
	rolesOf,
	type RoleState,
	withFallbacks,
	withoutProvider,
	withProvider,
	withRole,
};
