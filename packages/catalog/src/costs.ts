// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import snapshot from "./costs.json" with { type: "json" };
import type { ModelCost } from "./schema.ts";

/** Price sheets by vendor, then by the vendor's model id, the vendor's newest model first. */
export type ModelCosts = Record<string, Record<string, ModelCost>>;

/**
 * The models.dev price sheets that ship with this package (USD per 1M tokens),
 * by the provider id models.dev gives each vendor: the vendor's language
 * models, the newest first, so the keys of a vendor's table are also its
 * models in the order to offer them. scripts/generate-costs.ts
 * writes costs.json, and says which vendors it holds. It is typed here by what
 * a sheet is, not by the models it happens to hold, so a refresh that drops a
 * model changes no type.
 */
export const modelCosts: ModelCosts = snapshot;
