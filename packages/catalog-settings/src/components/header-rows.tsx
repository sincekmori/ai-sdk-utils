// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import type { JSX } from "react";

import type { HeaderRow } from "../providers.ts";
import { PlusIcon, RemoveIcon } from "./icons.tsx";
import { useScreen } from "./screen.ts";

interface HeaderRowsProps {
	headers: readonly HeaderRow[];
	onChange: (headers: HeaderRow[]) => void;
}

/**
 * Extra request headers, a name and a value a line. Each line has the button
 * that takes it away, and one button under them adds a line. A line left
 * empty is not saved. The name and the value are code, read left to right in
 * every language.
 */
function HeaderRows({ headers, onChange }: HeaderRowsProps): JSX.Element {
	const { t } = useScreen();
	const next = Math.max(-1, ...headers.map(({ id }) => id)) + 1;
	const set = (changed: HeaderRow): void => {
		onChange(headers.map((row) => (row.id === changed.id ? changed : row)));
	};
	return (
		<div className="acs-stack">
			{headers.map((row) => (
				<div key={row.id} className="acs-pair">
					<input
						className="acs-input"
						dir="ltr"
						aria-label={t.headerName}
						spellCheck={false}
						value={row.name}
						onChange={(event) => {
							set({ ...row, name: event.target.value });
						}}
					/>
					<input
						className="acs-input"
						dir="ltr"
						aria-label={t.headerValue}
						spellCheck={false}
						value={row.value}
						onChange={(event) => {
							set({ ...row, value: event.target.value });
						}}
					/>
					<button
						type="button"
						className="acs-remove"
						aria-label={t.removeHeader}
						onClick={() => {
							onChange(headers.filter(({ id }) => id !== row.id));
						}}
					>
						<RemoveIcon />
					</button>
				</div>
			))}
			<div>
				<button
					type="button"
					className="acs-button acs-button-icon"
					aria-label={t.addHeader}
					onClick={() => {
						onChange([...headers, { id: next, name: "", value: "" }]);
					}}
				>
					<PlusIcon />
				</button>
			</div>
		</div>
	);
}

export { HeaderRows, type HeaderRowsProps };
