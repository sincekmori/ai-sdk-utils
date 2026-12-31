# ai-sdk-ping

## 0.4.1

### Patch Changes

- c815c35: The README describes the second argument of `ping`: `abortSignal`, `providerOptions` and `prompt`.

## 0.4.0

### Minor Changes

- cad6c3c: `ping` now tells why a model did not answer.

  **Breaking:** `ping` resolves to a `PingResult` instead of a `boolean`: `{ success: true }` when the model answered, and `{ success: false, error }` when it did not, where `error` is what the AI SDK gave (for a request the provider refused, an `APICallError` with the status code and the provider's own message).
  Where the code read `if (await ping(model))`, it now reads `if ((await ping(model)).success)`.

  `ping` also takes an `abortSignal`, to give a probe up after a time: the request is stopped, and the result is a failure whose `error` is the signal's reason.

## 0.3.1

### Patch Changes

- f8c6b5f: Move every example, doc and comment to the current model generation (`gpt-6-astra`, `gpt-6-luna`, `claude-sonnet-5-5`, `claude-opus-5-5`, `gemini-3.8-flash`, `qwen3.8:27b`) and refresh the embedded models.dev cost snapshot so those ids carry price sheets.

## 0.3.0

### Minor Changes

- fa765b1: Migrate to AI SDK v7.

  All packages now target the AI SDK v7 line (`ai@7`, `@ai-sdk/provider@4` / `@ai-sdk/provider-utils@5`, providers at `^4`) and require `ai@7` (`peerDependencies: ">=7.0.0"`). A single build cannot support both v6 and v7 because the provider spec differs, so v6 is no longer supported.

  - **gateway-provider**: model type `LanguageModelV3` -> `LanguageModelV4`; the v4 providers fix binary (image / PDF / audio) inputs that the v6-era v3 providers mis-encoded under ai@7.
  - **local-fetch**: replace the now-deprecated `result.toUIMessageStreamResponse()` with the standalone `toUIMessageStream` + `createUIMessageStreamResponse` helpers. Public API is unchanged.
  - **ping**: `streamText` result `fullStream` -> `stream`.

## 0.2.0

### Minor Changes

- 7683625: First release from the ai-sdk-utils monorepo
