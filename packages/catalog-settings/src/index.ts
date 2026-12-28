// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

// What an app imports: the screen, the state behind it, what the app tells it,
// and a host for pages outside Tauri. The Tauri host is an entry of its own,
// "ai-sdk-catalog-settings/tauri", so this one loads no Tauri API.

export type { Actions, Outcome } from "./actions.ts";
export { defaultRole, type RoleSpec } from "./app.ts";
export { CatalogSettings, type CatalogSettingsProps } from "./components/catalog-settings.tsx";
export type { Host, Loaded } from "./host.ts";
export type { CheckedField, Labels } from "./labels.ts";
export {
	ar,
	de,
	en,
	es,
	fa,
	fr,
	he,
	id,
	it,
	ja,
	ko,
	labelsFor,
	pl,
	ptBR,
	ru,
	th,
	tr,
	vi,
	zhHans,
	zhHant,
} from "./languages.ts";
export { memoryHost, type Seed } from "./memory-host.ts";
export { type Listed, listModels, type Offered } from "./models.ts";
export {
	blankDraft,
	draftOf,
	type FieldProblem,
	type HeaderRow,
	type ProviderDraft,
	type ProviderView,
	type Refusal,
} from "./providers.ts";
export type { RoleState } from "./roles.ts";
export { type AppSpec, readSnapshot, type Snapshot } from "./snapshot.ts";
export type { JsonView, Settings, Store, Verdict } from "./settings.ts";
export { createSettings } from "./store.ts";
export { useCatalogSettings, useSettingsOf } from "./use-catalog-settings.ts";
export { type Vendor, vendors } from "./vendors.ts";
export { verify } from "./verify.ts";
