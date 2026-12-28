// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { type JSX, useId, useState } from "react";

import { ChevronIcon, Spinner } from "./icons.tsx";

/** One thing to choose. */
interface Choice {
	value: string;
	text: string;
}

/** Choices that belong together, under a name when they have one. */
interface Group {
	label?: string;
	choices: readonly Choice[];
}

interface SelectProps {
	/** The value chosen now. */
	value: string | undefined;
	groups: readonly Group[];
	onChange: (value: string) => void;
	/** What the closed field shows while nothing is chosen. */
	placeholder: string;
	/** What the closed field shows for the choice, where that is more than the choice's own text. */
	shown?: string;
	/** A name for the field, for a screen reader. */
	label: string;
	invalid?: boolean;
	/** Something about the choice is under way. */
	busy?: boolean;
}

/** Brings the choice the keys are on into view. */
const intoView = (element: HTMLElement | null): void => {
	element?.scrollIntoView({ block: "nearest" });
};

/**
 * A field that opens a list to choose one thing from. Drawn here, not by the
 * system, so that it looks the same in every webview and its list can stand in
 * groups.
 */
function Select(props: SelectProps): JSX.Element {
	const {
		value,
		groups,
		onChange,
		placeholder,
		shown,
		label,
		invalid = false,
		busy = false,
	} = props;
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const id = useId();
	const all = groups.flatMap(({ choices }) => choices);
	const chosen = all.find((choice) => choice.value === value);
	const show = (): void => {
		setActive(
			Math.max(
				0,
				all.findIndex((choice) => choice.value === value),
			),
		);
		setOpen(true);
	};
	const pick = (choice: Choice | undefined): void => {
		setOpen(false);
		if (choice !== undefined && choice.value !== value) {
			onChange(choice.value);
		}
	};
	const move = (step: number): void => {
		if (open) {
			setActive(Math.max(0, Math.min(all.length - 1, active + step)));
		} else {
			show();
		}
	};
	const choose = (): void => {
		if (open) {
			pick(all[active]);
		} else {
			show();
		}
	};
	const keys: Record<string, () => void> = {
		ArrowDown: () => {
			move(1);
		},
		ArrowUp: () => {
			move(-1);
		},
		Enter: choose,
		" ": choose,
		Escape: () => {
			setOpen(false);
		},
	};
	return (
		<div className="acs-select">
			<button
				type="button"
				role="combobox"
				className="acs-input acs-select-button"
				aria-label={label}
				aria-expanded={open}
				aria-controls={id}
				aria-invalid={invalid}
				aria-busy={busy}
				onClick={(event) => {
					// A webview on macOS leaves a clicked button without the focus,
					// and it is losing the focus that closes the list.
					event.currentTarget.focus();
					if (open) {
						setOpen(false);
					} else {
						show();
					}
				}}
				onBlur={() => {
					setOpen(false);
				}}
				onKeyDown={(event) => {
					const { [event.key]: act } = keys;
					if (act !== undefined) {
						event.preventDefault();
						act();
					}
				}}
			>
				<span className={chosen === undefined ? "acs-quiet" : undefined}>
					{chosen === undefined ? placeholder : (shown ?? chosen.text)}
				</span>
				{busy ? <Spinner /> : <ChevronIcon />}
			</button>
			{open ? (
				// Keeping the mouse from taking the focus keeps the list open until a click lands.
				<ul
					id={id}
					className="acs-menu"
					role="listbox"
					onMouseDown={(event) => {
						event.preventDefault();
					}}
				>
					{groups.map((group) => (
						<li key={group.label ?? ""} role="presentation">
							{group.label === undefined ? undefined : (
								<div className="acs-menu-head">{group.label}</div>
							)}
							{group.choices.map((choice) => (
								<div
									key={choice.value}
									ref={choice === all[active] ? intoView : undefined}
									role="option"
									aria-selected={choice === all[active]}
									className="acs-option"
									onClick={() => {
										pick(choice);
									}}
								>
									{choice.text}
								</div>
							))}
						</li>
					))}
				</ul>
			) : undefined}
		</div>
	);
}

export { type Choice, type Group, Select, type SelectProps };
