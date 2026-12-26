// Netlify runs the functions on Node 18, where ES modules have no global
// `crypto`. Newer Node versions do, so code that relies on it passes the other
// tests and fails only when deployed: it made the Stripe webhook answer 501 to
// every signed event. These tests take the global away first.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

process.env.SUPABASE_URL = "https://db.test";
process.env.SUPABASE_ANON_KEY = "anon-key";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
process.env.STRIPE_SECRET_KEY = "sk_test_x";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_testsecret";

Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true, writable: true });

const { env } = await import("../netlify/functions/bookpilot-lib/env.js");
const webhook = (await import("../netlify/functions/bookpilot-stripe-webhook.mjs")).default;

const USER = "d1000000-0000-4000-8000-000000000001";

function signed(event, secret = "whsec_testsecret") {
  const raw = JSON.stringify(event);
  const at = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", secret).update(`${at}.${raw}`).digest("hex");
  return new Request("https://example.test/api/bp-stripe-webhook", { method: "POST", headers: { "stripe-signature": `t=${at},v1=${v1}` }, body: raw });
}

function fakeDatabase() {
  const writes = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    assert.equal(u.host, "db.test");
    const table = u.pathname.replace("/rest/v1/", "");
    if (table.startsWith("rpc/")) { writes.push({ rpc: table.slice(4), body: JSON.parse(init.body) }); return new Response("", { status: 200 }); }
    if ((init.method || "GET") !== "GET") { writes.push({ table }); return new Response("", { status: 201 }); }
    return Response.json(table === "plans" ? [{ id: "author", stripe_price_id: "price_author" }] : []);
  };
  return writes;
}

test("without a global crypto, a signed event is accepted and applies the plan", async () => {
  const writes = fakeDatabase();
  const subscription = { id: "sub_1", customer: "cus_1", status: "active", metadata: { user_id: USER }, items: { data: [{ price: { id: "price_author" } }] } };
  const res = await webhook(signed({ type: "customer.subscription.updated", data: { object: subscription } }));
  assert.equal(res.status, 200);
  assert.deepEqual(writes.filter((w) => w.rpc).map((w) => w.body), [{ p_user: USER, p_plan: "author" }]);
});

test("without a global crypto, a one-off sale from another product is acknowledged and changes nothing", async () => {
  const writes = fakeDatabase();
  const res = await webhook(signed({ type: "checkout.session.completed", data: { object: { mode: "payment", metadata: {} } } }));
  assert.equal(res.status, 200);
  assert.equal(writes.length, 0);
});

test("without a global crypto, a wrong signature is still refused", async () => {
  assert.equal((await webhook(signed({ type: "x" }, "whsec_other"))).status, 400);
});

test("501 is kept for a missing signing secret", async () => {
  const saved = env.stripeWebhookSecret;
  env.stripeWebhookSecret = "";
  try {
    assert.equal((await webhook(signed({ type: "x" }))).status, 501);
  } finally {
    env.stripeWebhookSecret = saved;
  }
});

test("every function file that uses crypto imports it", () => {
  const root = new URL("../netlify/functions/", import.meta.url);
  const files = [...readdirSync(root).map((f) => f), ...readdirSync(new URL("bookpilot-lib/", root)).map((f) => `bookpilot-lib/${f}`)]
    .filter((f) => /\.m?js$/.test(f));
  for (const file of files) {
    const src = readFileSync(new URL(file, root), "utf8");
    if (/\bcrypto\.(subtle|randomUUID|getRandomValues|createH)/.test(src)) {
      assert.match(src, /import (crypto|\{ webcrypto as crypto \}) from "node:crypto"/, `${file} uses a global crypto`);
    }
  }
});
