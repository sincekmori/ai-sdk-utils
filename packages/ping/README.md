# ai-sdk-ping

Ping a [AI SDK](https://ai-sdk.dev/) `LanguageModel` to verify it is reachable and correctly configured.

## Why

Before committing a model instance to a long-running task or application startup, you may want to confirm that credentials, endpoint, and model ID are all valid.
`ping` sends the smallest possible request and aborts the stream the moment the provider responds, keeping latency and cost to a minimum.
It tells whether the model answered and, when it did not, why.

## Installation

```sh
npm install ai-sdk-ping
```

## Usage

```typescript
import { openai } from "@ai-sdk/openai";
import { ping } from "ai-sdk-ping";

const model = openai("gpt-6-astra");
const result = await ping(model);

if (result.success) {
  // `model` is verified reachable — reuse it with confidence.
} else {
  // What the AI SDK gave: for a refused request, an `APICallError` with the status code and the provider's message.
  console.error(result.error);
}
```

`ping` never rejects: every failure, from a wrong key to a network that cannot be reached, comes back as `{ success: false, error }`.

Works with any AI SDK-compatible provider:

```typescript
import { anthropic } from "@ai-sdk/anthropic";
import { ping } from "ai-sdk-ping";

const { success } = await ping(anthropic("claude-opus-5-5"));
```
