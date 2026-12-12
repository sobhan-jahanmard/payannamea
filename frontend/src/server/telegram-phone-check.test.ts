import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { TELEGRAM_NOT_FOUND_CODE } from "../lib/telegram-phone";
import { ApiError } from "./http";
import { assertPhoneHasTelegram, checkTelegramPhone, clearTelegramPhoneCache } from "./telegram-phone-check";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
  clearTelegramPhoneCache();
});

function gatewayReply(body: unknown) {
  return async () => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}

test("without configuration the check is skipped and never blocks", async (t) => {
  delete process.env.TELEGRAM_PHONE_CHECK;
  delete process.env.TELEGRAM_GATEWAY_TOKEN;
  const fetchMock = t.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected network request"); });
  assert.equal(await checkTelegramPhone("09121234567"), "unknown");
  await assertPhoneHasTelegram("09121234567");
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("mock mode flags only the configured test numbers", async () => {
  process.env.TELEGRAM_PHONE_CHECK = "mock";
  process.env.TELEGRAM_PHONE_CHECK_MOCK_MISSING = "09990000000, +989350000000";
  assert.equal(await checkTelegramPhone("۰۹۹۹۰۰۰۰۰۰۰"), "not_registered");
  assert.equal(await checkTelegramPhone("09350000000"), "not_registered");
  assert.equal(await checkTelegramPhone("09121234567"), "registered");
  await assert.rejects(assertPhoneHasTelegram("09990000000"),
    (error) => error instanceof ApiError && error.status === 422 && error.code === TELEGRAM_NOT_FOUND_CODE);
});

test("gateway sends E.164 with bearer token and caches confirmed results", async (t) => {
  process.env.TELEGRAM_GATEWAY_TOKEN = "test-token";
  const fetchMock = t.mock.method(globalThis, "fetch", gatewayReply({ ok: true, result: { request_id: "1" } }));
  assert.equal(await checkTelegramPhone("09121234567"), "registered");
  assert.equal(await checkTelegramPhone("+989121234567"), "registered");
  assert.equal(fetchMock.mock.callCount(), 1);
  const [url, init] = fetchMock.mock.calls[0].arguments as [string, RequestInit];
  assert.equal(url, "https://gatewayapi.telegram.org/checkSendAbility");
  assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-token");
  assert.deepEqual(JSON.parse(String(init.body)), { phone_number: "+989121234567" });
});

test("gateway phone errors block; token, balance and network errors fail open", async (t) => {
  process.env.TELEGRAM_GATEWAY_TOKEN = "test-token";
  t.mock.method(console, "warn", () => undefined);
  const fetchMock = t.mock.method(globalThis, "fetch", gatewayReply({ ok: false, error: "PHONE_NUMBER_NOT_FOUND" }));
  assert.equal(await checkTelegramPhone("09121111111"), "not_registered");
  fetchMock.mock.mockImplementation(gatewayReply({ ok: false, error: "ACCESS_TOKEN_INVALID" }));
  assert.equal(await checkTelegramPhone("09122222222"), "unknown");
  fetchMock.mock.mockImplementation(gatewayReply({ ok: false, error: "BALANCE_NOT_ENOUGH" }));
  assert.equal(await checkTelegramPhone("09123333333"), "unknown");
  fetchMock.mock.mockImplementation(async () => { throw new Error("timeout"); });
  assert.equal(await checkTelegramPhone("09124444444"), "unknown");
});
