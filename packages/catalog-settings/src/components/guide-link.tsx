// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, startTransition } from "react";

import { configGuides } from "../docs.ts";
import { ExternalLinkIcon } from "./icons.tsx";
import { useScreen } from "./screen.ts";

interface GuideLinkProps {
	/** Told why the host could not show the page, or, with nothing, that it did. */
	onRefusal: (reason: string | undefined) => void;
}

/**
 * The link to the page of the documentation that shows what a config looks
 * like, with a mark that says it opens outside the app. It is an ordinary
 * link, which the window the screen is in follows by itself, unless the host
 * says how a page is shown in the user's browser.
 */
function GuideLink({ onRefusal }: GuideLinkProps): JSX.Element {
	const { settings, t } = useScreen();
	const page = t.configGuideUrl ?? configGuides.en;
	return (
		<a
			className="acs-link"
			href={page}
			target="_blank"
			rel="noreferrer"
			onClick={(event) => {
				const shown = settings.open(page);
				if (shown !== undefined) {
					event.preventDefault();
					startTransition(async () => {
						const refusal = await shown;
						onRefusal(refusal?.reason);
					});
				}
			}}
		>
			{t.configGuide}
			<ExternalLinkIcon />
		</a>
	);
}

export { GuideLink, type GuideLinkProps };
