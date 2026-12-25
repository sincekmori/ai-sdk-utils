// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState, useSyncExternalStore } from "react";

import type { Settings, Store } from "./settings.ts";
import type { AppSpec } from "./snapshot.ts";
import { createSettings } from "./store.ts";

/**
 * The settings of a store, for a component to draw: it reads the config file
 * when the component appears and whenever its window is looked at again, so a
 * hand edit of the file shows up without reopening anything.
 *
 * For an app that makes the store itself, to work the settings from code too.
 */
function useSettingsOf(store: Store): Settings {
	useEffect(() => {
		store.refresh();
		globalThis.addEventListener("focus", store.refresh);
		return (): void => {
			globalThis.removeEventListener("focus", store.refresh);
		};
	}, [store]);
	return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/**
 * The state behind the settings screen: reads the config file through the host
 * when the screen appears and whenever its window is looked at again, and
 * writes each change straight back.
 *
 * After a change, each role the change touches has its model called once (see
 * `verify`). Opening the screen calls nothing.
 *
 * @example
 * ```tsx
 * const host = tauriHost();
 *
 * function AiSettings() {
 *   const settings = useCatalogSettings({ host, roles });
 *   return <CatalogSettings settings={settings} />;
 * }
 * ```
 */
function useCatalogSettings(app: AppSpec): Settings {
	const [store] = useState(() => createSettings(app));
	// The app as it is at this render: its roles' names may be in another language now.
	useEffect(() => {
		store.use(app);
	});
	return useSettingsOf(store);
}

export { useCatalogSettings, useSettingsOf };
