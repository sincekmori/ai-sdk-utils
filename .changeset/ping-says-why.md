---
"ai-sdk-ping": minor
---

`ping` now tells why a model did not answer.

**Breaking:** `ping` resolves to a `PingResult` instead of a `boolean`: `{ success: true }` when the model answered, and `{ success: false, error }` when it did not, where `error` is what the AI SDK gave (for a request the provider refused, an `APICallError` with the status code and the provider's own message).
Where the code read `if (await ping(model))`, it now reads `if ((await ping(model)).success)`.

`ping` also takes an `abortSignal`, to give a probe up after a time: the request is stopped, and the result is a failure whose `error` is the signal's reason.
