// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, type TransitionStartFunction, useState, useTransition } from "react";

import type { CheckedField } from "../labels.ts";
import { blankDraft, type ProviderDraft, type ProviderView, type Refusal } from "../providers.ts";
import { isOwn, vendors } from "../vendors.ts";
import { Field, Problem, TextField } from "./field.tsx";
import { HeaderRows } from "./header-rows.tsx";
import { RemoveProvider } from "./remove-provider.tsx";
import { useScreen } from "./screen.ts";
import { Select } from "./select.tsx";

interface ProviderFormProps {
	/** The provider that is changed. Left out, one is added. */
	provider?: ProviderView;
	/** What the form holds. Nothing yet while a new provider has no vendor. */
	draft: ProviderDraft | undefined;
	onDraft: (draft: ProviderDraft) => void;
	/** Called once the form is done with: saved, removed or cancelled. */
	onDone: () => void;
}

/** A setting's name as its label: `organization` reads "Organization". */
const titled = (name: string): string => `${name.slice(0, 1).toUpperCase()}${name.slice(1)}`;

interface ButtonsProps {
	/** The provider that is changed. Left out, one is added, and there is nothing to remove yet. */
	provider?: ProviderView;
	/** Whether the form can be left without saving: there is something else to go back to. */
	canCancel: boolean;
	pending: boolean;
	start: TransitionStartFunction;
	onCancel: () => void;
	onRefusal: (refusal: Refusal | undefined) => void;
}

/**
 * The form's last line. The button that keeps the form's contents stands last,
 * where reading ends; what leaves the form or takes the provider away stands
 * before it, in the same place for both.
 */
function Buttons(props: ButtonsProps): JSX.Element {
	const { provider, canCancel, pending, start, onCancel, onRefusal } = props;
	const { t } = useScreen();
	return (
		<div className="acs-end">
			{provider === undefined ? undefined : (
				<RemoveProvider
					name={provider.name}
					pending={pending}
					start={start}
					onRefusal={onRefusal}
				/>
			)}
			{provider === undefined && canCancel ? (
				<button type="button" className="acs-button" onClick={onCancel}>
					{t.cancel}
				</button>
			) : undefined}
			<button type="submit" className="acs-button acs-button-primary" disabled={pending}>
				{t.save}
			</button>
		</div>
	);
}

/**
 * The form of one provider: every setting its vendor's SDK takes, each with
 * the value the vendor gives it already filled in. A new provider starts with
 * the choice of its vendor.
 */
function ProviderForm(props: ProviderFormProps): JSX.Element {
	const { provider, draft, onDraft, onDone } = props;
	const { settings, t } = useScreen();
	const [refusal, setRefusal] = useState<Refusal>();
	const [pending, start] = useTransition();
	const taken = settings.providers.map(({ name }) => name);
	const vendor = draft === undefined ? undefined : vendors[draft.vendorId];
	const stored = provider?.keyName !== undefined && !provider.missing.includes(provider.keyName);
	const set = (change: Partial<ProviderDraft>): void => {
		if (draft !== undefined) {
			onDraft({ ...draft, ...change });
		}
	};
	const save = (): void => {
		if (draft !== undefined) {
			start(async () => {
				const refused = await settings.saveProvider(draft, provider?.name);
				setRefusal(refused);
				if (refused === undefined) {
					onDone();
				}
			});
		}
	};
	const problem = (field: CheckedField): string | undefined => {
		const { [field]: kind } = refusal ?? {};
		return kind === undefined ? undefined : t.problem(field, kind);
	};
	return (
		<form className="acs-stack" action={save}>
			{provider === undefined ? (
				<Select
					label={t.chooseProvider}
					placeholder={t.chooseProvider}
					value={draft?.vendorId}
					groups={[
						{
							choices: Object.entries(vendors).map(([value, { label }]) => ({
								value,
								text: label,
							})),
						},
					]}
					onChange={(vendorId) => {
						onDraft(blankDraft(vendorId, taken));
						setRefusal(undefined);
					}}
				/>
			) : undefined}
			{draft === undefined || vendor === undefined ? undefined : (
				<>
					<TextField
						label={t.name}
						required
						problem={problem("name")}
						value={draft.name}
						onChange={(name) => {
							set({ name });
						}}
					/>
					<TextField
						label={t.apiKey}
						required={isOwn(vendor, draft.baseURL) && !stored}
						problem={problem("apiKey")}
						secret
						stored={stored}
						value={draft.apiKey}
						onChange={(apiKey) => {
							set({ apiKey });
						}}
					/>
					<TextField
						label="Base URL"
						problem={problem("baseURL")}
						value={draft.baseURL}
						onChange={(baseURL) => {
							set({ baseURL });
						}}
					/>
					{vendor.options.map((option) => (
						<TextField
							key={option}
							label={titled(option)}
							value={draft.options[option] ?? ""}
							onChange={(value) => {
								set({ options: { ...draft.options, [option]: value } });
							}}
						/>
					))}
					<Field label={t.headers}>
						<HeaderRows
							headers={draft.headers}
							onChange={(headers) => {
								set({ headers });
							}}
						/>
					</Field>
					<Problem reason={refusal?.reason} />
					<Buttons
						provider={provider}
						canCancel={taken.length > 0}
						pending={pending}
						start={start}
						onCancel={onDone}
						onRefusal={setRefusal}
					/>
				</>
			)}
		</form>
	);
}

export { ProviderForm, type ProviderFormProps };
