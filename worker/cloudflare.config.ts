import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "christmas-tree-photo-vault",
		compatibilityDate: "2026-12-03",
		entrypoint,
		observability: {
			enabled: true,
			logs: {
				enabled: true,
				headSamplingRate: 1,
			},
			traces: {
				enabled: true,
				headSamplingRate: 1,
			},
		},
		env: {
			PHOTO_BUNDLES: bindings.kv({
				id: "f570a39544284f2f8f152dc4862a6c1b",
			}),
		},
	},
});
