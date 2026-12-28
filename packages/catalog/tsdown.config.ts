import { defineConfig } from "tsdown";

// On top of the shared options in the root tsdown.config.ts.
export default defineConfig({
	// A second entry, published as "ai-sdk-catalog/node". It reads config files
	// from disk, so it stays out of the main entry, which also runs in a browser.
	// (package.json's "typesVersions" lets TypeScript's node10 resolution find it.)
	entry: ["src/index.ts", "src/node.ts"],
	// tsdown regenerates the exports map on every build, so an entry beyond the
	// build outputs is declared here, not in package.json: the config file's
	// JSON Schema, shipped for `"$schema"` pointers.
	exports: { customExports: { "./schema.json": "./schema.json" } },
});
