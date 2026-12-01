import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

class FakeD1 {
  prepare(sql) {
    const statement = {
      params: [],
      bind(...values) { this.params = values; return this; },
      async all() { return { results: [] }; },
      async first() { return null; },
      async run() { return { success: true }; }
    };
    return statement;
  }
}

const request = (path, options = {}) => new Request(`https://nova.test${path}`, options);

test("health endpoint reports the service without exposing secrets", async () => {
  const response = await worker.fetch(request("/api/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.name, "NOVA AI");
  assert.equal(body.status, "online");
  assert.equal("NOVA_API_KEY" in body, false);
});

test("private memory endpoints reject requests without a bearer key", async () => {
  const response = await worker.fetch(request("/api/memories"), { DB: new FakeD1() });
  assert.equal(response.status, 401);
});

test("private memory endpoints reject an incorrect bearer key", async () => {
  const response = await worker.fetch(request("/api/memories", {
    headers: { authorization: "Bearer wrong-key" }
  }), { DB: new FakeD1(), NOVA_API_KEY: "correct-key" });
  assert.equal(response.status, 401);
});

test("manual memory creation works without Workers AI when D1 is available", async () => {
  const response = await worker.fetch(request("/api/memories", {
    method: "POST",
    headers: {
      authorization: "Bearer user-key",
      "content-type": "application/json"
    },
    body: JSON.stringify({ category: "project", content: "NOVA AI utilise une mémoire persistante." })
  }), { DB: new FakeD1(), NOVA_API_KEY: "user-key" });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.status, "active");
  assert.equal(body.category, "project");
});

test("memory search keeps a lexical fallback when Workers AI is not configured", async () => {
  const response = await worker.fetch(request("/api/memories/search?q=projet%20NOVA", {
    headers: { authorization: "Bearer user-key" }
  }), { DB: new FakeD1(), NOVA_API_KEY: "user-key" });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.memories, []);
});

test("chat relays to the local Ollama bridge using both Cloudflare Access and bridge credentials", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, init) => {
    captured = { url: String(url), headers: new Headers(init.headers), body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ message: { role: "assistant", content: "Réponse générée par Ollama." } }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const response = await worker.fetch(request("/api/chat", {
      method: "POST",
      headers: {
        authorization: "Bearer user-key",
        "content-type": "application/json"
      },
      body: JSON.stringify({ message: "Bonjour NOVA" })
    }), {
      DB: new FakeD1(),
      NOVA_API_KEY: "user-key",
      OLLAMA_BRIDGE_URL: "https://nova-ollama.example.test/v1/chat",
      OLLAMA_MODEL: "qwen2.5:3b",
      NOVA_BRIDGE_KEY: "bridge-secret",
      CF_ACCESS_CLIENT_ID: "access-client-id",
      CF_ACCESS_CLIENT_SECRET: "access-client-secret"
    });

    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.answer, "Réponse générée par Ollama.");
    assert.equal(captured.url, "https://nova-ollama.example.test/v1/chat");
    assert.equal(captured.headers.get("cf-access-client-id"), "access-client-id");
    assert.equal(captured.headers.get("cf-access-client-secret"), "access-client-secret");
    assert.equal(captured.headers.get("x-nova-bridge-key"), "bridge-secret");
    assert.equal(captured.body.model, "qwen2.5:3b");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
