import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const from = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
	plugins: [react()],
	clearScreen: false,
	// The port is fixed: `tauri dev` loads this address (src-tauri/tauri.conf.json).
	server: { port: 5183, strictPort: true },
	resolve: {
		// The packages of this repository are read from their source, so a change to either shows at
		// once and nothing has to be built first. The longer names come first.
		alias: [
			{ find: "ai-sdk-catalog-settings/styles.css", replacement: from("../../styles.css") },
			{ find: "ai-sdk-catalog-settings/tauri", replacement: from("../../src/tauri.ts") },
			{ find: "ai-sdk-catalog-settings", replacement: from("../../src/index.ts") },
			{ find: /^ai-sdk-catalog$/u, replacement: from("../../../catalog/src/index.ts") },
			{ find: /^ai-sdk-ping$/u, replacement: from("../../../ping/src/index.ts") },
		],
	},
});
