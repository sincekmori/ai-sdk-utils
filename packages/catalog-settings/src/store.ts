// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { actionsOf, type Outcome, refusalOf } from "./actions.ts";
import { offeredBy } from "./models.ts";
import { type Asked, askingOf } from "./outside.ts";
import { type Pending, repended, textOf, typedKeys, unanswered } from "./pending.ts";
import { providersOf } from "./providers.ts";
import { rolesOf } from "./roles.ts";
import type { Settings, Store } from "./settings.ts";
import { type AppSpec, emptySnapshot, readSnapshot, readText, type Snapshot } from "./snapshot.ts";
import { print, type Table } from "./table.ts";
import { reasonOf } from "./verify.ts";

// The settings screen's state, in one place and outside React: what the config
// file says, what was changed and is not saved yet (in the form, or as text),
// and what asking the outside came to. The screen draws it; a window with no
// screen can work it the same way.

/** What the store holds. Everything `Settings` says is made from it. */
interface Held extends Asked {
	app: AppSpec;
	/** The file as it was last read. */
	snapshot?: Snapshot;
	failure?: string;
	/** The config as it was changed as text and not saved yet. */
	working?: Table;
	pending?: Pending;
	/** What was typed into the text since it was switched to. */
	typed?: string;
	/** Whether the text was asked for. */
	shown: boolean;
	/** Why the text was not taken. */
	refused?: string;
}

/** Whether two reads found the same thing: the screen then stays as it is. */
const sameRead = (one: Snapshot, other: Snapshot): boolean =>
	one.path === other.path &&
	one.text === other.text &&
	JSON.stringify([one.found, one.roles]) === JSON.stringify([other.found, other.roles]);

/** The app's roles as one text: all of each (`shown`), or only what a read depends on. */
const rolesKey = ({ roles = [] }: AppSpec, shown: boolean): string =>
	JSON.stringify(roles.map(({ name, label, required }) => [name, required, shown ? label : ""]));

/**
 * The config the screen shows: the file's, or the one that was changed as
 * text. The roles are named anew each time: their labels are the app's, in the
 * language the app speaks now.
 */
const shownOf = ({ app, snapshot, working }: Held): Snapshot => {
	const saved = snapshot ?? emptySnapshot;
	const { roles = [] } = app;
	return working === undefined
		? { ...saved, roles: snapshot === undefined ? [] : rolesOf(saved.data, roles) }
		: {
				...saved,
				data: working,
				providers: providersOf(working, saved.found),
				roles: rolesOf(working, roles),
			};
};

/**
 * The settings of an app, as a store: it reads the config file through the
 * host, writes each change straight back, and after a change calls the model
 * of each role the change touches, once for the roles that say the same thing
 * (see `verify`). The first read calls nothing.
 *
 * `useCatalogSettings` makes one for the screen. A window with no screen makes
 * its own:
 *
 * @example
 * ```ts
 * const store = createSettings({ host });
 * await store.get().reload();
 * await store.get().saveProvider({ ...blankDraft("google", []), apiKey });
 * await store.get().setRole("default", "google:gemini-3.1-flash-lite");
 * await store.idle();
 * const { reason } = store.get().verdicts.default ?? {};
 * ```
 */
function createSettings(app: AppSpec): Store {
	let held: Held = { app, listed: {}, verdicts: {}, shown: false };
	const listeners = new Set<() => void>();
	const marks: { view?: Settings; busy: Promise<void> } = {
		busy: Promise.resolve(),
	};
	// The app as it is now, whenever it is asked: an app may make its host anew
	// each time it draws, and work that is under way must reach the one of now.
	const live: AppSpec = {
		get host() {
			return held.app.host;
		},
		get roles() {
			return held.app.roles;
		},
	};
	const set = (change: Partial<Held>): void => {
		held = { ...held, ...change };
		delete marks.view;
		for (const listener of listeners) {
			listener();
		}
	};
	const track = (work: Promise<void>): void => {
		const before = marks.busy;
		marks.busy = (async (): Promise<void> => {
			await Promise.all([before, work]);
		})();
	};

	const ask = askingOf({
		fetch: () => live.host.fetch ?? globalThis.fetch,
		now: () => held,
		put: set,
	});

	const reload = async (): Promise<void> => {
		try {
			const next = await readSnapshot(live);
			if (held.snapshot === undefined || !sameRead(held.snapshot, next)) {
				set({ snapshot: next, failure: undefined });
				track(ask(next));
			} else if (held.failure !== undefined) {
				set({ failure: undefined });
			}
		} catch (error) {
			set({ failure: reasonOf(error) });
		}
	};
	/** After a change: what was written held everything the screen showed. */
	const settle = async (written: boolean): Promise<void> => {
		if (written && held.working !== undefined) {
			set({ working: undefined });
		}
		await reload();
	};

	/** Shows a page the way the host says now. A host that says no way gives nothing at once. */
	const open = (url: string): Outcome | undefined =>
		live.host.open === undefined
			? undefined
			: refusalOf(async () => {
					await live.host.open?.(url);
				});

	const showJson = (on: boolean): void => {
		if (on || held.typed === undefined) {
			set({ shown: on, typed: undefined, refused: undefined });
			return;
		}
		// What was typed becomes what the form shows, when it is a config.
		const { data, problem } = readText(held.typed);
		if (problem !== undefined) {
			set({ refused: problem });
			return;
		}
		const saved = held.snapshot ?? emptySnapshot;
		set({
			working: print(data) === print(saved.data) ? undefined : data,
			pending: repended(held.pending, providersOf(data, saved.found)),
			typed: undefined,
			shown: false,
			refused: undefined,
		});
	};
	const view = (): Settings => {
		const saved = held.snapshot ?? emptySnapshot;
		const now = shownOf(held);
		const dirty = held.working !== undefined;
		// A file the form cannot work with is shown as what it is: text to put right.
		const only = saved.problem !== undefined;
		const text = held.typed ?? (only ? saved.text : textOf(now, held.pending, dirty));
		const actions = actionsOf(live, now, settle);
		const saveJson = async (): Outcome => {
			const keys = typedKeys(held.pending, now);
			const refusal = await actions.saveText(text, keys);
			if (refusal !== undefined) {
				set({ refused: refusal.reason });
				return refusal;
			}
			// A config that names a key nobody has entered is not done yet, and the
			// form is where the screen asks for it: a gateway's config pasted here
			// leads straight to the one field still to fill.
			const asks = unanswered(text, { ...now.found, ...keys }).length > 0;
			set({ typed: undefined, pending: undefined, refused: undefined, shown: held.shown && !asks });
			return refusal;
		};
		return {
			...now,
			...actions,
			loading: held.snapshot === undefined && held.failure === undefined,
			failure: held.failure,
			offered: offeredBy(now.providers, now.roles, held.listed),
			listed: held.listed,
			verdicts: held.verdicts,
			dirty,
			pending: held.pending,
			setPending: (pending): void => {
				set({ pending });
			},
			json: {
				shown: held.shown || only,
				only,
				text,
				problem: held.refused ?? (held.typed === undefined ? saved.problem : undefined),
				unsaved: text !== saved.text,
			},
			showJson,
			typeJson: (typed): void => {
				set({ typed, refused: undefined });
			},
			saveJson,
			reload,
			open,
		};
	};
	const get = (): Settings => {
		marks.view ??= view();
		return marks.view;
	};
	const idle = async (): Promise<void> => {
		const seen = marks.busy;
		await seen;
		// What was asked meanwhile is waited for too.
		if (marks.busy !== seen) {
			await idle();
		}
	};
	return {
		get,
		subscribe: (listener) => {
			listeners.add(listener);
			return (): void => {
				listeners.delete(listener);
			};
		},
		use: (next): void => {
			const before = held.app;
			held = { ...held, app: next };
			if (rolesKey(next, true) !== rolesKey(before, true)) {
				set({});
			}
			if (rolesKey(next, false) !== rolesKey(before, false)) {
				track(reload());
			}
		},
		refresh: (): void => {
			track(reload());
		},
		idle,
	};
}

export { createSettings, sameRead };
