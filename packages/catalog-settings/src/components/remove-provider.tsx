// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, type TransitionStartFunction, useState } from "react";

import type { Refusal } from "../providers.ts";
import { Confirm } from "./confirm.tsx";
import { useScreen } from "./screen.ts";

interface RemoveProviderProps {
	/** The provider's name. */
	name: string;
	/** The form is busy: nothing can be asked of it now. */
	pending: boolean;
	/** The form's own way to be busy, so that its other buttons wait too. */
	start: TransitionStartFunction;
	/** Told why the provider was not taken away, or that it was. */
	onRefusal: (refusal: Refusal | undefined) => void;
}

/**
 * The button that takes a provider away, with its key and the roles that
 * pointed at it. It asks once before it does.
 */
function RemoveProvider({ name, pending, start, onRefusal }: RemoveProviderProps): JSX.Element {
	const { settings, t } = useScreen();
	const [asking, setAsking] = useState(false);
	return (
		<>
			<button
				type="button"
				className="acs-button acs-button-danger"
				disabled={pending}
				onClick={() => {
					setAsking(true);
				}}
			>
				{t.remove}
			</button>
			{asking ? (
				<Confirm
					question={t.removeSure(name)}
					yes={t.remove}
					onYes={() => {
						setAsking(false);
						start(async () => {
							onRefusal(await settings.removeProvider(name));
						});
					}}
					onNo={() => {
						setAsking(false);
					}}
				/>
			) : undefined}
		</>
	);
}

export { RemoveProvider, type RemoveProviderProps };
