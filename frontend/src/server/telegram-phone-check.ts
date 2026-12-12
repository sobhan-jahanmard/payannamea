import { TELEGRAM_ACCOUNT_REQUIRED, TELEGRAM_NOT_FOUND_CODE } from "../lib/telegram-phone";
import { ApiError } from "./http";
import { normalizeIranianPhone } from "./phone";

/**
 * Whether a phone number can be reached on Telegram.
 * "unknown" means the check could not be completed; callers should not block on it.
 */
export type TelegramPhoneStatus = "registered" | "not_registered" | "unknown";

/** Free lookup through the Telegram user API (MTProto `contacts.resolvePhone`). */
export type TelegramPhoneResolver = (e164Phone: string) => Promise<TelegramPhoneStatus>;

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;
// Telegram asks clients to call contacts.resolvePhone at most once every 3 seconds.
const MIN_INTERVAL_MS = 3000;
const DEFAULT_MOCK_MISSING = ["09990000000"];

const cache = new Map<string, { status: TelegramPhoneStatus; expiresAt: number }>();
let queue: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;
let resolverOverride: TelegramPhoneResolver | null = null;

type Provider = "mtproto" | "mock" | "off";

function provider(): Provider {
  const configured = process.env.TELEGRAM_PHONE_CHECK?.trim().toLowerCase();
  if (configured === "off" || configured === "mock" || configured === "mtproto") return configured;
  return process.env.TELEGRAM_SESSION?.trim() ? "mtproto" : "off";
}

function toE164(phone: string): string {
  return `+98${phone.slice(1)}`;
}

function mockStatus(phone: string): TelegramPhoneStatus {
  const missing = process.env.TELEGRAM_PHONE_CHECK_MOCK_MISSING?.split(",").map((value) => value.trim()).filter(Boolean)
    ?? DEFAULT_MOCK_MISSING;
  return missing.some((value) => {
    try {
      return normalizeIranianPhone(value) === phone;
    } catch {
      return false;
    }
  }) ? "not_registered" : "registered";
}

function rpcErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "errorMessage" in error && typeof error.errorMessage === "string") {
    return error.errorMessage;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Telegram answers PHONE_NOT_OCCUPIED both for numbers without an account and for numbers
 * whose owner hid them from phone lookups. Session, flood and network errors are ours.
 */
export function statusFromResolveError(message: string): TelegramPhoneStatus {
  return /PHONE_NOT_OCCUPIED|PHONE_NUMBER_INVALID/.test(message) ? "not_registered" : "unknown";
}

const mtprotoResolver: TelegramPhoneResolver = async (e164Phone) => {
  const apiId = Number(process.env.TELEGRAM_API_ID);
  const apiHash = process.env.TELEGRAM_API_HASH?.trim();
  const session = process.env.TELEGRAM_SESSION?.trim();
  if (!apiId || !apiHash || !session) return "unknown";

  // Loaded lazily so routes that never check phones do not pay for the MTProto client.
  const [{ TelegramClient, Api }, { StringSession }, { Logger, LogLevel }] = await Promise.all([
    import("telegram"), import("telegram/sessions"), import("telegram/extensions/Logger")
  ]);
  const client = new TelegramClient(new StringSession(session), apiId, apiHash, {
    connectionRetries: 1,
    requestRetries: 1,
    floodSleepThreshold: 0,
    deviceModel: "Daneshyar website",
    appVersion: "1.0",
    baseLogger: new Logger(LogLevel.NONE)
  });
  try {
    await client.connect();
    await client.invoke(new Api.contacts.ResolvePhone({ phone: e164Phone.replace(/^\+/, "") }));
    return "registered";
  } catch (error) {
    const message = rpcErrorMessage(error);
    const status = statusFromResolveError(message);
    if (status === "unknown") console.warn(`Telegram phone check unavailable: ${message}`);
    return status;
  } finally {
    await client.destroy().catch(() => undefined);
  }
};

function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), REQUEST_TIMEOUT_MS))]);
}

/** Calls the resolver one at a time, spaced by MIN_INTERVAL_MS, and never throws. */
function scheduleLookup(e164Phone: string): Promise<TelegramPhoneStatus> {
  const resolver = resolverOverride ?? mtprotoResolver;
  const run = async () => {
    const wait = lastCallAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCallAt = Date.now();
    try {
      return await withTimeout(resolver(e164Phone), "unknown" as TelegramPhoneStatus);
    } catch (error) {
      console.warn("Telegram phone check failed", rpcErrorMessage(error));
      return "unknown" as TelegramPhoneStatus;
    }
  };
  const result = queue.then(run, run);
  queue = result;
  return result;
}

/** Reusable check: does this (Iranian) phone number have a Telegram account? */
export async function checkTelegramPhone(rawPhone: string): Promise<TelegramPhoneStatus> {
  const phone = normalizeIranianPhone(rawPhone);
  const mode = provider();
  if (mode === "off") return "unknown";
  if (mode === "mock") return mockStatus(phone);

  const cached = cache.get(phone);
  if (cached && cached.expiresAt > Date.now()) return cached.status;
  const status = await scheduleLookup(toE164(phone));
  if (status !== "unknown") cache.set(phone, { status, expiresAt: Date.now() + CACHE_TTL_MS });
  return status;
}

/** Throws a 422 with code `telegram_not_found` when the number is known not to be on Telegram. */
export async function assertPhoneHasTelegram(rawPhone: string): Promise<void> {
  if (await checkTelegramPhone(rawPhone) === "not_registered") {
    throw new ApiError(422, TELEGRAM_ACCOUNT_REQUIRED, TELEGRAM_NOT_FOUND_CODE);
  }
}

/** Test hook: replace the MTProto lookup and reset cache and pacing. */
export function setTelegramPhoneResolverForTests(resolver: TelegramPhoneResolver | null): void {
  resolverOverride = resolver;
  cache.clear();
  lastCallAt = 0;
  queue = Promise.resolve();
}
