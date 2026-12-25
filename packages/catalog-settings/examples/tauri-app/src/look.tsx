import { type JSX, useEffect, useState } from "react";

// What the example's two pages share: the language, the theme, and whether
// the parts of the settings screen show their names.

interface Look {
	japanese: boolean;
	dark: boolean;
	/** Each part of the settings screen shows its name, to point at it by. */
	parts: boolean;
}

interface LookBarProps {
	look: Look;
	onLook: (look: Look) => void;
	/** Whether to link to the page of all scenarios: a browser has it, the Tauri window does not. */
	review: boolean;
}

/** The look, kept on the document: the theme and the part names are classes of its root. */
function useLook(): [Look, (look: Look) => void] {
	const [look, setLook] = useState<Look>({ japanese: true, dark: false, parts: false });
	useEffect(() => {
		document.documentElement.classList.toggle("dark", look.dark);
		document.documentElement.classList.toggle("parts", look.parts);
	}, [look]);
	return [look, setLook];
}

function LookBar({ look, onLook, review }: LookBarProps): JSX.Element {
	const { japanese, dark, parts } = look;
	return (
		<div className="app-line">
			{review ? <a href="?review">{japanese ? "すべての状態" : "Every state"}</a> : undefined}
			<button
				type="button"
				onClick={() => {
					onLook({ ...look, japanese: !japanese });
				}}
			>
				{japanese ? "English" : "日本語"}
			</button>
			<button
				type="button"
				onClick={() => {
					onLook({ ...look, dark: !dark });
				}}
			>
				{dark ? "Light" : "Dark"}
			</button>
			<button
				type="button"
				aria-pressed={parts}
				onClick={() => {
					onLook({ ...look, parts: !parts });
				}}
			>
				{japanese ? "部品の名前" : "Part names"}
			</button>
		</div>
	);
}

export { type Look, LookBar, useLook };
