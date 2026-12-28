import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		// The sibling packages are read from their source, so the tests need no build first.
		alias: {
			"ai-sdk-catalog": fileURLToPath(new URL("../catalog/src/index.ts", import.meta.url)),
			"ai-sdk-ping": fileURLToPath(new URL("../ping/src/index.ts", import.meta.url)),
		},
	},
});
