// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { FetchFunction } from "ai-sdk-catalog";

/** The app's config file as it is now. */
export interface Loaded {
	/** Where the file is, or where it will be made. */
	path: string;
	/** The file's text. Empty when there is no file yet. */
	text: string;
}

/**
 * Everything the settings screen needs from outside the page: the app's one
 * config file, its keys, the network, and the user's browser. A desktop app
 * gets it from the Tauri plugin (`tauriHost`); a web page or a test passes its
 * own (`memoryHost`).
 *
 * An app has a config and keys of its own. Nothing is shared between apps: a
 * config written for one version of ai-sdk-catalog is not read by another.
 */
export interface Host {
	load(): Promise<Loaded>;
	/** Replaces the config file's whole text. */
	save(text: string): Promise<void>;
	/** The values of the names a config uses as `{env:NAME}`. A name without a value is left out. */
	lookup(names: string[]): Promise<Record<string, string>>;
	/** Stores a key under a name, or, with no value, removes it. */
	setKey(name: string, value?: string): Promise<void>;
	/** The fetch requests are sent with. Default: the page's own. */
	fetch?: FetchFunction;
	/**
	 * Shows a web page in the user's browser: the screen's link to the
	 * documentation is followed with it. Default: the link is an ordinary one,
	 * followed by the window the screen is in. A browser opens it in a new tab;
	 * a window that is not a browser's, such as Tauri's, may open nothing, so
	 * its host says how.
	 */
	open?(url: string): Promise<void>;
}
