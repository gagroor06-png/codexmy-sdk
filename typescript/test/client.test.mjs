import assert from "node:assert/strict";
import test from "node:test";
import { CodexMy, CodexMyError } from "../dist/index.js";

test("lists models and creates responses", async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "gpt-5.5" }] }), { status: 200 });
    return new Response(JSON.stringify({ id: "resp_1", output_text: "ok" }), { status: 200 });
  };
  const client = new CodexMy({ apiKey: "test-key", baseURL: "https://example.test/v1/", fetch: fetcher });
  assert.equal((await client.models.list())[0].id, "gpt-5.5");
  const response = await client.responses.create({ model: "gpt-5.5", input: "hello" });
  assert.equal(response.output_text, "ok");
  assert.equal(requests[0].options.headers.Authorization, "Bearer test-key");
});

test("normalizes API errors", async () => {
  const client = new CodexMy({ apiKey: "test-key", fetch: async () => new Response(JSON.stringify({ error: { message: "invalid model" } }), { status: 400 }) });
  await assert.rejects(() => client.responses.create({ model: "bad", input: "hello" }), (error) => error instanceof CodexMyError && error.status === 400 && error.message === "invalid model");
});
