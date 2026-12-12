import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { TELEGRAM_NOT_FOUND_CODE } from "../lib/telegram-phone";
import { ApiError } from "./http";
import {
  assertPhoneHasTelegram, checkTelegramPhone, setTelegramPhoneResolverForTests, statusFromResolveError
} from "./telegram-phone-check";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
  setTelegramPhoneResolverForTests(null);
});

test("without configuration the check is skipped and never blocks", async (t) => {
  delete process.env.TELEGRAM_PHONE_CHECK;
  delete process.env.TELEGRAM_SESSION;
  const resolver = t.mock.fn(async () => "not_registered" as const);
  setTelegramPhoneResolverForTests(resolver);
  assert.equal(await checkTelegramPhone("09121234567"), "unknown");
  await assertPhoneHasTelegram("09121234567");
  assert.equal(resolver.mock.callCount(), 0);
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

test("a configured session uses MTProto with E.164 numbers and caches answers", async (t) => {
  process.env.TELEGRAM_SESSION = "session";
  delete process.env.TELEGRAM_PHONE_CHECK;
  const resolver = t.mock.fn(async (phone: string) => phone === "+989990000000" ? "not_registered" as const : "registered" as const);
  setTelegramPhoneResolverForTests(resolver);
  assert.equal(await checkTelegramPhone("09121234567"), "registered");
  assert.equal(await checkTelegramPhone("+989121234567"), "registered");
  assert.equal(resolver.mock.callCount(), 1);
  assert.deepEqual(resolver.mock.calls[0].arguments, ["+989121234567"]);
  await assert.rejects(assertPhoneHasTelegram("09990000000"), (error) => error instanceof ApiError && error.code === TELEGRAM_NOT_FOUND_CODE);
});

test("lookup failures fail open and are not cached", async (t) => {
  process.env.TELEGRAM_SESSION = "session";
  t.mock.method(console, "warn", () => undefined);
  let fail = true;
  const resolver = t.mock.fn(async () => {
    if (fail) throw new Error("network down");
    return "registered" as const;
  });
  setTelegramPhoneResolverForTests(resolver);
  assert.equal(await checkTelegramPhone("09121234567"), "unknown");
  await assertPhoneHasTelegram("09121234567");
  fail = false;
  assert.equal(await checkTelegramPhone("09121234567"), "registered");
});

test("only Telegram's phone errors mean the number has no account", () => {
  assert.equal(statusFromResolveError("PHONE_NOT_OCCUPIED"), "not_registered");
  assert.equal(statusFromResolveError("PHONE_NUMBER_INVALID"), "not_registered");
  for (const message of ["AUTH_KEY_UNREGISTERED", "AUTH_KEY_DUPLICATED", "FLOOD_WAIT_30", "A wait of 30 seconds is required", "timeout"]) {
    assert.equal(statusFromResolveError(message), "unknown");
  }
});
