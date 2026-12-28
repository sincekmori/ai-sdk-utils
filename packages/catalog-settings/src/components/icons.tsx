// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { JSX, ReactNode } from "react";

// The few marks the screen needs, drawn here so the package brings no icon set.
// Each is decoration beside something that says the same, so each is hidden
// from a screen reader.

const Icon = ({ children }: { children: ReactNode }): JSX.Element => (
	<svg
		className="acs-icon"
		viewBox="0 0 16 16"
		width="16"
		height="16"
		fill="none"
		stroke="currentColor"
		strokeWidth="1.5"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
	>
		{children}
	</svg>
);

/** Points down. A part that can be opened turns it (see `.acs-tile-head` in styles.css). */
const ChevronIcon = (): JSX.Element => (
	<Icon>
		<path d="M4 6l4 4 4-4" />
	</Icon>
);

const PlusIcon = (): JSX.Element => (
	<Icon>
		<path d="M8 3.5v9M3.5 8h9" />
	</Icon>
);

/**
 * A cross on a disc: the mark that takes one line away. The disc is the
 * button's own colour, a quiet grey, and the cross is cut out of it in the
 * colour of the page.
 */
const RemoveIcon = (): JSX.Element => (
	<svg className="acs-icon" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
		<circle cx="8" cy="8" r="7.25" fill="currentColor" />
		<path
			d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8"
			fill="none"
			stroke="var(--_acs-bg)"
			strokeWidth="1.4"
			strokeLinecap="round"
		/>
	</svg>
);

/** A small ring that turns while something is under way. */
const Spinner = (): JSX.Element => <span className="acs-spinner" aria-hidden="true" />;

export { ChevronIcon, PlusIcon, RemoveIcon, Spinner };
