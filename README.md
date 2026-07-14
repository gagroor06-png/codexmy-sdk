# CodexMy SDK

Small, dependency-light clients for the CodexMy OpenAI-compatible API.

## Python

```python
from codexmy import CodexMy

client = CodexMy(api_key="sk-...")
response = client.responses.create(
    model="gpt-5.5",
    input=[{"role": "user", "content": [{"type": "input_text", "text": "Hello"}]}],
)
print(response["output_text"])
```

## TypeScript

```ts
import { CodexMy } from "@codexmy/sdk";

const client = new CodexMy({ apiKey: process.env.CODEXMY_API_KEY! });
const response = await client.responses.create({
  model: "gpt-5.5",
  input: [{ role: "user", content: [{ type: "input_text", text: "Hello" }] }],
});
console.log(response.output_text);
```

The default Base URL is `https://api.codexmy.shop/v1`. Store keys in environment variables and never commit them.
