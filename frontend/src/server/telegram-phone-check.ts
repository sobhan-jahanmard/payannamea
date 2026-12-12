import { TELEGRAM_ACCOUNT_REQUIRED, TELEGRAM_NOT_FOUND_CODE } from "../lib/telegram-phone";
import { ApiError } from "./http";
import { normalizeIranianPhone } from "./phone";

/**
 * Whether a phone number can be reached on Telegram.
 * "unknown" means the check could not be completed; callers should not block on it.
 */
export type TelegramPhoneStatus = "registered" | "not_registered" | "unknown";

const GATEWAY_URL = "https://gatewayapi.telegram.org/checkSendAbility";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5000;
const DEFAULT_MOCK_MISSING = ["09990000000"];

// Gateway charges for each confirmed check, so reuse recent answers per instance.
const cache = new Map<string, { status: TelegramPhoneStatus; expiresAt: number }>();

type Provider = "gateway" | "mock" | "off";

function provider(): Provider {
  const configured = process.env.TELEGRAM_PHONE_CHECK?.trim().toLowerCase();
  if (configured === "off" || configured === "mock" || configured === "gateway") return configured;
  return process.env.TELEGRAM_GATEWAY_TOKEN?.trim() ? "gateway" : "off";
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

async function gatewayStatus(phone: string): Promise<TelegramPhoneStatus> {
  const token = process.env.TELEGRAM_GATEWAY_TOKEN?.trim();
  if (!token) return "unknown";
  try {
    const response = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ phone_number: toE164(phone) }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store"
    });
    const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (body?.ok === true) return "registered";
    const error = typeof body?.error === "string" ? body.error : `HTTP_${response.status}`;
    // Phone-specific errors mean the number cannot receive Telegram messages.
    // Token, balance, flood and server errors are ours, not the customer's.
    if (/PHONE/i.test(error) && !/FLOOD|TOO_MANY|INTERNAL/i.test(error)) return "not_registered";
    console.warn(`Telegram phone check unavailable: ${error}`);
    return "unknown";
  } catch (error) {
    console.warn("Telegram phone check failed", error instanceof Error ? error.message : error);
    return "unknown";
  }
}

/** Reusable check: does this (Iranian) phone number have a Telegram account? */
export async function checkTelegramPhone(rawPhone: string): Promise<TelegramPhoneStatus> {
  const phone = normalizeIranianPhone(rawPhone);
  const mode = provider();
  if (mode === "off") return "unknown";
  if (mode === "mock") return mockStatus(phone);

  const cached = cache.get(phone);
  if (cached && cached.expiresAt > Date.now()) return cached.status;
  const status = await gatewayStatus(phone);
  if (status !== "unknown") cache.set(phone, { status, expiresAt: Date.now() + CACHE_TTL_MS });
  return status;
}

/** Throws a 422 with code `telegram_not_found` when the number is known not to be on Telegram. */
export async function assertPhoneHasTelegram(rawPhone: string): Promise<void> {
  if (await checkTelegramPhone(rawPhone) === "not_registered") {
    throw new ApiError(422, TELEGRAM_ACCOUNT_REQUIRED, TELEGRAM_NOT_FOUND_CODE);
  }
}

export function clearTelegramPhoneCache(): void {
  cache.clear();
}
