# ai-sdk-catalog examples

Config files come in three sizes; each is a valid config as it is:

| File                                                           | What it shows                                                                                                                                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`ai-sdk-catalog.minimal.json`](ai-sdk-catalog.minimal.json)   | The smallest useful config: one provider at its vendor's own endpoint, one role.                                                                                           |
| [`ai-sdk-catalog.standard.json`](ai-sdk-catalog.standard.json) | Several providers, default call settings, and a local server that speaks OpenAI's API (Ollama).                                                                            |
| [`ai-sdk-catalog.advanced.json`](ai-sdk-catalog.advanced.json) | Everything above plus `options`, a role with settings of its own, and your own gateway: several routes including two of one vendor, `headers`, `query`, `methods`, `slug`. |

The JSON examples point at the package's shipped [`schema.json`](../schema.json) through `"$schema"` (here as the relative `../schema.json`; in your own project, `./node_modules/ai-sdk-catalog/schema.json` or a versioned CDN URL), so editors validate and autocomplete them.
It is generated from the Zod `ConfigSchema` by [`scripts/generate-schema.ts`](../scripts/generate-schema.ts), and a test fails if it drifts.
Regenerate it after changing `src/schema.ts`:

```bash
pnpm generate-schema && pnpm format
```

[`basic.ts`](basic.ts) is a walkthrough that loads the advanced config.
