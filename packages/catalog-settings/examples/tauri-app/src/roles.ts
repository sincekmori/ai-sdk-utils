import type { RoleSpec } from "ai-sdk-catalog-settings";

// Everything this app tells the settings screen: what it uses models for,
// besides the default role every app has. The names are the ones its code asks
// the catalog for. A real app has this one list and knows nothing of vendors.

const rolesIn = (japanese: boolean): RoleSpec[] => [
	{ name: "analysis", label: japanese ? "長文の分析" : "Long analysis", required: false },
];

/** The roles in the language the example starts in. */
const roles = rolesIn(false);

export { roles, rolesIn };
