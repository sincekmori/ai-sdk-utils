// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { JSX } from "react";

import { Problem } from "./field.tsx";
import { useScreen } from "./screen.ts";

interface JsonEditorProps {
	/** The text as it stands in the field. */
	text: string;
	onText: (text: string) => void;
	/** Why the text was not saved, or why the file cannot be worked with: one complaint a line. */
	problem?: string;
}

/**
 * The config as text: the whole file, for whoever was handed a config or wants
 * what the form does not offer. What stands against a text is said in the
 * library's own words, with where in the config it is. JSON is read left to
 * right in every language.
 */
function JsonEditor({ text, onText, problem }: JsonEditorProps): JSX.Element {
	const { t } = useScreen();
	return (
		<div className="acs-stack" data-acs-part="json">
			<textarea
				className="acs-input acs-editor"
				dir="ltr"
				aria-label={t.editAsJson}
				aria-invalid={problem !== undefined}
				spellCheck={false}
				rows={Math.min(30, Math.max(12, text.split("\n").length + 1))}
				value={text}
				onChange={(event) => {
					onText(event.target.value);
				}}
			/>
			<Problem reason={problem} />
		</div>
	);
}

export { JsonEditor, type JsonEditorProps };
