// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { createContext, use } from "react";

import type { Labels } from "../labels.ts";
import type { Settings } from "../settings.ts";

/** What every part of the screen works with. */
interface Screen {
	settings: Settings;
	/** The screen's words, in the app's language. */
	t: Labels;
}

const ScreenContext = createContext<Screen | undefined>(undefined);

/** The screen a part is in. Every part is rendered by `CatalogSettings`, which provides it. */
function useScreen(): Screen {
	const screen = use(ScreenContext);
	if (screen === undefined) {
		throw new Error("This component must be rendered inside <CatalogSettings>.");
	}
	return screen;
}

export { type Screen, ScreenContext, useScreen };
