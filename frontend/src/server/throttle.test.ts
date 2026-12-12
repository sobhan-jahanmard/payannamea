import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { POST as phoneStatus } from "../app/api/auth/phone/status/route";
import { HOUR, RATE_LIMITED_CODE, resetThrottleForTests, throttle } from "./throttle";

afterEach(() => resetThrottleForTests());

const from = (ip?: string, headers: Record<string, string> = {}) => new Request("http://localhost/api/x", {
  method: "POST", headers: { ...(ip ? { "x-real-ip": ip } : {}), ...headers }, body: "{}"
});

test("throttle allows `limit` requests per IP, then returns 429 without calling the handler", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-12T10:00:00Z") });
  const handler = t.mock.fn(async () => Response.json({ ok: true }));
  const route = throttle({ name: "test", limit: 2, ttl: HOUR }, handler);

  const first = await route(from("198.51.100.7"));
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("x-ratelimit-remaining"), "1");
  assert.equal((await route(from("198.51.100.7"))).status, 200);
  const limited = await route(from("198.51.100.7"));
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).code, RATE_LIMITED_CODE);
  assert.equal(limited.headers.get("retry-after"), "3600");
  assert.equal(handler.mock.callCount(), 2);

  assert.equal((await route(from("198.51.100.8"))).status, 200, "other IPs have their own count");
  t.mock.timers.tick(HOUR);
  assert.equal((await route(from("198.51.100.7"))).status, 200, "the window resets after ttl");
});

test("throttle buckets are separate per name and skip requests without a trusted IP", async () => {
  const a = throttle({ name: "a", limit: 1, ttl: HOUR }, async () => Response.json({}));
  const b = throttle({ name: "b", limit: 1, ttl: HOUR }, async () => Response.json({}));
  assert.equal((await a(from("198.51.100.7"))).status, 200);
  assert.equal((await b(from("198.51.100.7"))).status, 200);
  assert.equal((await a(from("198.51.100.7"))).status, 429);
  for (let index = 0; index < 3; index++) assert.equal((await a(from())).status, 200);
});

test("a spoofed Cloudflare header does not bypass the limit", async () => {
  const route = throttle({ name: "spoof", limit: 1, ttl: HOUR }, async () => Response.json({}));
  assert.equal((await route(from("198.51.100.7", { "cf-connecting-ip": "203.0.113.1" }))).status, 200);
  assert.equal((await route(from("198.51.100.7", { "cf-connecting-ip": "203.0.113.2" }))).status, 429);
});

test("the phone status route allows 10 requests per IP per hour", async () => {
  const request = () => new Request("http://localhost/api/auth/phone/status", {
    method: "POST", headers: { "content-type": "application/json", "x-real-ip": "198.51.100.9" }, body: JSON.stringify({ phone: "invalid" })
  });
  for (let index = 0; index < 10; index++) assert.equal((await phoneStatus(request())).status, 422);
  assert.equal((await phoneStatus(request())).status, 429);
});
