import { defineConfig } from "tsdown";

/**
 * Single, shared build configuration for every package in the monorepo.
 *
 * `workspace` makes tsdown discover each `packages/*` package and apply these
 * options to it. A package adds a tsdown config of its own only for what
 * differs (packages/catalog has a second entry and ships a file besides).
 */
export default defineConfig({
	workspace: ["packages/*"],
	entry: ["src/index.ts"],
	format: ["esm", "cjs"],
	dts: true,
	clean: true,
	sourcemap: true,
	treeshake: true,
	// Auto-generate each package.json `exports` map (plus legacy `main`/
	// `module`/`types`) from the build outputs, so they are never hand-written.
	exports: { legacy: true },
	// Validate the published package shape on every build (locally and in CI).
	publint: true,
	// Every package ships CJS too, so keep checking the node10 / node16-cjs
	// resolutions as well (tsdown 0.23 made `esm-only` the default profile).
	attw: { profile: "strict" },
});
