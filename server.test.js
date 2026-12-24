import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { computeOrderTotals, createServer } from "./server.js";

let server;
let origin;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("health and session checks work without MySQL credentials", async () => {
  const health = await fetch(`${origin}/healthz`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });

  const session = await fetch(`${origin}/api/auth/session`);
  assert.equal(session.status, 200);
  assert.deepEqual(await session.json(), { user: null });
});

test("order endpoints reject requests without a server-side session", async () => {
  const create = await fetch(`${origin}/api/orders`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({})
  });
  assert.equal(create.status, 401);
  assert.deepEqual(await create.json(), { error: "Please sign in to continue." });

  const list = await fetch(`${origin}/api/orders`);
  assert.equal(list.status, 401);
  assert.deepEqual(await list.json(), { error: "Please sign in to continue." });
});

test("mutating API requests reject cross-origin requests", async () => {
  const response = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers: { origin: "https://untrusted.example", "content-type": "application/json" },
    body: JSON.stringify({ email: "someone@example.com", password: "example-password" })
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Cross-origin requests are not allowed." });
});

test("static source files are served and Supabase config is removed", async () => {
  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /DNT|Save Your Day/);

  const legacyConfig = await fetch(`${origin}/api/config`);
  assert.equal(legacyConfig.status, 404);
});

test("computeOrderTotals adds shipping fee and 8% VAT consistently", () => {
  assert.deepEqual(computeOrderTotals(0), { subtotal: 0, shippingFee: 0, vatAmount: 0, total: 0 });
  assert.deepEqual(computeOrderTotals(320000), {
    subtotal: 320000,
    shippingFee: 30000,
    vatAmount: 25600,
    total: 375600
  });
});

test("demo auth rejects invalid role and proxied non-local requests", async () => {
  const badRole = await fetch(`${origin}/api/auth/demo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role: "superadmin" })
  });
  assert.equal(badRole.status, 400);

  const proxied = await fetch(`${origin}/api/auth/demo`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-host": "public.example.com" },
    body: JSON.stringify({ role: "admin" })
  });
  assert.equal(proxied.status, 403);
});
