// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { JSX } from "react";

import { useScreen } from "./screen.ts";

interface ConfirmProps {
	/** What is asked. */
	question: string;
	/** The word on the button that goes ahead. */
	yes: string;
	onYes: () => void;
	onNo: () => void;
}

/** Opens a dialog over everything else as soon as it is on the page. */
const opened = (dialog: HTMLDialogElement | null): void => {
	if (dialog instanceof HTMLDialogElement && !dialog.open) {
		dialog.showModal();
	}
};

/** One question in front of everything else, for a change that cannot be taken back. */
function Confirm({ question, yes, onYes, onNo }: ConfirmProps): JSX.Element {
	const { t } = useScreen();
	return (
		<dialog ref={opened} className="acs-dialog" onClose={onNo}>
			<p className="acs-dialog-title">{question}</p>
			<div className="acs-end">
				<button type="button" className="acs-button" onClick={onNo}>
					{t.cancel}
				</button>
				<button type="button" className="acs-button acs-button-danger-primary" onClick={onYes}>
					{yes}
				</button>
			</div>
		</dialog>
	);
}

export { Confirm, type ConfirmProps };
