// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { Actions, Outcome } from "./actions.ts";
import type { Listed, Offered } from "./models.ts";
import type { Pending } from "./pending.ts";
import type { AppSpec, Snapshot } from "./snapshot.ts";

// What the settings screen shows and can do, and the store that holds it.

/** What calling a role's model came to. */
interface Verdict {
	/** The model is being called. */
	pending: boolean;
	/** Why the model did not answer. Nothing when it did. */
	reason?: string;
}

/** The config as text, as the screen holds it. */
interface JsonView {
	/** Whether the screen shows the text in place of the form. */
	shown: boolean;
	/** The file is not a config the form can work with: the text is all there is to show. */
	only: boolean;
	text: string;
	/** Why the text was not taken, or why the file cannot be worked with: one complaint a line. */
	problem?: string;
	/** Whether the text is another than the file's. */
	unsaved: boolean;
}

/** Everything the screen shows and can do. The app reads it too, for `catalog` and `ready`. */
interface Settings extends Snapshot, Actions {
	/** The first read is not done yet. */
	loading: boolean;
	/** Why the config file could not be read at all. */
	failure?: string;
	/** The models each provider offers a role. */
	offered: Offered;
	/** What asking the servers for their models came to, by provider. */
	listed: Listed;
	/** What calling each role's model came to, by role. A role nothing changed for has none. */
	verdicts: Record<string, Verdict>;
	/**
	 * Whether the screen shows a config that is not the file's: one changed as
	 * text and not saved yet. The next change that is written saves it too.
	 */
	dirty: boolean;
	/** The provider form that is open, with what is typed into it. The config as text shows it too. */
	pending?: Pending;
	/** Opens a provider form, changes what it holds, or, with nothing, closes it. */
	setPending: (pending?: Pending) => void;
	json: JsonView;
	/**
	 * Shows the config as text, or goes back to the form. Going back takes what
	 * was typed as the config the form shows, without saving it; text that is
	 * not a config stays where it is, with what stands against it.
	 */
	showJson: (on: boolean) => void;
	/** Takes what is typed into the text. */
	typeJson: (text: string) => void;
	/**
	 * Saves the config as the screen holds it as text. When the saved config
	 * names a key nobody has entered, the form comes back: it is where the
	 * screen asks for it.
	 */
	saveJson: () => Outcome;
	/** Reads the config file again. */
	reload: () => Promise<void>;
	/**
	 * Shows a web page in the user's browser, the way the host says
	 * (`Host.open`), and gives why the host could not. A host that says no way
	 * gives nothing at once, not even a promise: a link of the screen then stays
	 * an ordinary one, which the window the screen is in follows.
	 */
	open: (url: string) => Outcome | undefined;
}

/** The settings of one app, for whoever shows them or works them. */
interface Store {
	/** The settings as they are now. The same object until something changes. */
	get: () => Settings;
	/** Calls back after each change. Gives the way to stop. */
	subscribe: (listener: () => void) => () => void;
	/** Tells the store the app as it is now: the names it shows for its roles may change with its language. */
	use: (app: AppSpec) => void;
	/** Starts a read of the config file, and waits for nothing. */
	refresh: () => void;
	/** Resolves once nothing is being asked of the outside any more: no file read, no model called. */
	idle: () => Promise<void>;
}

export type { JsonView, Settings, Store, Verdict };
