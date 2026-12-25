import { defineConfig } from "tsdown";

// On top of the shared options in the root tsdown.config.ts.
export default defineConfig({
	// A second entry, published as "ai-sdk-catalog-settings/tauri". It imports
	// the Tauri API, so it stays out of the main entry, which also runs in a
	// plain web page. (package.json's "typesVersions" lets TypeScript's node10
	// resolution find it.)
	entry: ["src/index.ts", "src/tauri.ts"],
	// tsdown regenerates the exports map on every build, so the stylesheet,
	// which is shipped as it is, is declared here and not in package.json.
	exports: { customExports: { "./styles.css": "./styles.css" } },
	// A stylesheet has no types to resolve, so the check of the types passes it over.
	attw: { profile: "strict", excludeEntrypoints: ["./styles.css"] },
});
