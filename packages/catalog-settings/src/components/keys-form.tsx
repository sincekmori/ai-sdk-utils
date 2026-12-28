// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, useState, useTransition } from "react";

import type { ProviderView } from "../providers.ts";
import { Problem, TextField } from "./field.tsx";
import { RemoveProvider } from "./remove-provider.tsx";
import { useScreen } from "./screen.ts";

interface KeysFormProps {
	provider: ProviderView;
	/** Called once the keys are stored. */
	onDone: () => void;
}

/**
 * What the form offers for a provider that was written as JSON and says more
 * than the form knows (a gateway's layout, its models): the keys it names, and
 * nothing else. The rest of it is edited where it was written.
 */
function KeysForm({ provider, onDone }: KeysFormProps): JSX.Element {
	const { settings, t } = useScreen();
	const [values, setValues] = useState<Record<string, string>>({});
	const [reason, setReason] = useState<string>();
	const [pending, start] = useTransition();
	const typed = Object.values(values).some((value) => value.trim() !== "");
	const save = (): void => {
		start(async () => {
			const refused = await settings.setKeys(values);
			setReason(refused?.reason);
			if (refused === undefined) {
				setValues({});
				onDone();
			}
		});
	};
	return (
		<form className="acs-stack" action={save}>
			{provider.keyNames.map((name) => {
				const missing = provider.missing.includes(name);
				return (
					<TextField
						key={name}
						// The provider's key goes by what it is; any other value by its own name.
						label={name === provider.keyName ? t.apiKey : name}
						required={missing}
						secret
						stored={!missing}
						value={values[name] ?? ""}
						onChange={(value) => {
							setValues({ ...values, [name]: value });
						}}
					/>
				);
			})}
			<Problem reason={reason} />
			<div className="acs-end">
				<RemoveProvider
					name={provider.name}
					pending={pending}
					start={start}
					onRefusal={(refusal) => {
						setReason(refusal?.reason);
					}}
				/>
				{provider.keyNames.length === 0 ? undefined : (
					<button
						type="submit"
						className="acs-button acs-button-primary"
						disabled={pending || !typed}
					>
						{t.save}
					</button>
				)}
			</div>
		</form>
	);
}

export { KeysForm, type KeysFormProps };
