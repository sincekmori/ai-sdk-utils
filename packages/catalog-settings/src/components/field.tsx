// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { JSX, ReactNode } from "react";

interface ProblemProps {
	/** What is wrong, in a sentence. Nothing is shown when nothing is. */
	reason?: string;
}

/** What is wrong, in red, where it is wrong. */
function Problem({ reason }: ProblemProps): JSX.Element | undefined {
	return reason === undefined ? undefined : (
		<p className="acs-error" role="alert">
			{reason}
		</p>
	);
}

interface FieldProps {
	label: string;
	/** Marked with a red star, the one sign of a field that has to be filled in. */
	required?: boolean;
	/** What is wrong with it, shown in red under it. */
	problem?: string;
	children: ReactNode;
}

/** One line of a form: a name, the field, and under the field what is wrong with it. */
function Field({ label, required = false, problem, children }: FieldProps): JSX.Element {
	return (
		<div className="acs-field">
			<span className="acs-label">
				{label}
				{required ? (
					<span className="acs-required" aria-hidden="true">
						{" *"}
					</span>
				) : undefined}
			</span>
			<div className="acs-stack">
				{children}
				<Problem reason={problem} />
			</div>
		</div>
	);
}

/** What a field shows in place of a key that is stored: a key is never shown. */
const hidden = "••••••••••••••••";

interface TextFieldProps extends Omit<FieldProps, "children"> {
	value: string;
	onChange: (value: string) => void;
	/** A key: what is typed is not shown. */
	secret?: boolean;
	/** A key that is stored already: the field stands for it without showing it. */
	stored?: boolean;
}

/** One line of a form that takes one line of text. */
function TextField(props: TextFieldProps): JSX.Element {
	const { label, required, problem, value, onChange, secret = false, stored = false } = props;
	return (
		<Field label={label} required={required} problem={problem}>
			<input
				className="acs-input"
				type={secret ? "password" : "text"}
				autoComplete="off"
				spellCheck={false}
				aria-label={label}
				aria-invalid={problem !== undefined}
				placeholder={stored ? hidden : undefined}
				value={value}
				onChange={(event) => {
					onChange(event.target.value);
				}}
			/>
		</Field>
	);
}

export { Field, type FieldProps, Problem, TextField, type TextFieldProps };
