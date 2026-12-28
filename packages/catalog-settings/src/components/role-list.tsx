// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, useState, useTransition } from "react";

import type { RoleState } from "../roles.ts";
import { Field } from "./field.tsx";
import { useScreen } from "./screen.ts";
import { type Group, Select } from "./select.tsx";

interface RoleRowProps {
	role: RoleState;
}

/**
 * One role: the model it uses, chosen from every provider's models. What
 * calling that model came to shows under it, since a role is the one place a
 * key, an address and a model's name can be told right or wrong.
 */
function RoleRow({ role }: RoleRowProps): JSX.Element {
	const { settings, t } = useScreen();
	const [refused, setRefused] = useState<string>();
	const [pending, start] = useTransition();
	const label = role.label ?? t.defaultRole;
	const { [role.name]: verdict } = settings.verdicts;
	const reason = refused ?? verdict?.reason;
	const models: Group[] = settings.providers
		.map((provider) => ({
			label: provider.name,
			choices: (settings.offered[provider.name] ?? []).map((model) => ({
				value: `${provider.name}:${model}`,
				text: model,
			})),
		}))
		.filter(({ choices }) => choices.length > 0);
	// A role the app can do without can be left without a model: the default
	// role's model then serves it.
	const groups = role.required ? models : [{ choices: [{ value: "", text: t.unset }] }, ...models];
	return (
		<Field label={label} required={role.required} problem={reason}>
			<Select
				label={label}
				placeholder={role.required ? t.chooseModel : t.unset}
				value={role.address}
				shown={role.address}
				groups={groups}
				invalid={reason !== undefined}
				busy={pending || (verdict?.pending ?? false)}
				onChange={(address) => {
					// Not set, and left so: there is nothing to write.
					if (address === "" && role.address === undefined) {
						return;
					}
					start(async () => {
						const refusal = await settings.setRole(role.name, address === "" ? undefined : address);
						setRefused(refusal?.reason);
					});
				}}
			/>
		</Field>
	);
}

/** The roles of the app, each with the model it uses. */
function RoleList(): JSX.Element {
	const { settings, t } = useScreen();
	return (
		<section className="acs-section" data-acs-part="roles">
			<div className="acs-heading">
				<h3 className="acs-title">{t.roles}</h3>
			</div>
			<div className="acs-tile">
				{settings.roles.map((role) => (
					<RoleRow key={role.name} role={role} />
				))}
			</div>
		</section>
	);
}

export { RoleList, RoleRow };
