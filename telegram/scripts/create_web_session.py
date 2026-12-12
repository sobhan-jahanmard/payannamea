"""Create a separate Telegram login for the website's free phone check.

Run locally in a terminal:
    telegram\\integration\\.venv\\Scripts\\python.exe telegram\\scripts\\create_web_session.py

It logs in as the configured account (the same API ID/hash, phone and proxy as
telegram/integration), using a NEW authorization named "Daneshyar website". The
existing MCP session is not touched. The login code and any 2FA password are
typed here and never printed. The resulting session string is written to
frontend/.env.local as TELEGRAM_API_ID, TELEGRAM_API_HASH and TELEGRAM_SESSION
and is never shown on screen. Copy the same three values into Vercel yourself.

The website only calls contacts.resolvePhone with it; it sends no messages and
adds no contacts. Revoke it any time in Telegram: Settings > Devices.
"""
from __future__ import annotations

import asyncio
from getpass import getpass
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "telegram/integration"))
from common import load_settings, parse_proxy  # noqa: E402
from telethon import TelegramClient  # noqa: E402
from telethon.sessions import StringSession  # noqa: E402

ENV_FILE = ROOT / "frontend" / ".env.local"
KEYS = ("TELEGRAM_API_ID", "TELEGRAM_API_HASH", "TELEGRAM_SESSION")


def write_env(values: dict[str, str]) -> None:
    lines = ENV_FILE.read_text(encoding="utf-8").splitlines() if ENV_FILE.is_file() else []
    kept = [line for line in lines if not re.match(rf"^\s*({'|'.join(KEYS)})\s*=", line)]
    if kept and kept[-1].strip():
        kept.append("")
    kept.append("# Telegram phone check (created by telegram/scripts/create_web_session.py)")
    kept += [f"{key}={values[key]}" for key in KEYS]
    ENV_FILE.write_text("\n".join(kept) + "\n", encoding="utf-8")


async def main() -> None:
    settings = load_settings()
    client = TelegramClient(
        StringSession(), settings["api_id"], settings["api_hash"],
        proxy=parse_proxy(settings.get("proxy", "")),
        device_model="Daneshyar website", app_version="1.0",
        connection_retries=2, request_retries=2, timeout=15, receive_updates=False,
    )
    print(f"Logging in as {settings['phone'][:6]}... (a new 'Daneshyar website' session).")
    await client.start(
        phone=settings["phone"],
        code_callback=lambda: input("Login code Telegram sent to your account: ").strip(),
        password=lambda: getpass("Two-step verification password (hidden): "),
    )
    try:
        session = client.session.save()
        if not session or len(session) != 353:
            raise RuntimeError("Telegram returned an IPv6 or empty session; run the script again.")
        write_env({
            "TELEGRAM_API_ID": str(settings["api_id"]),
            "TELEGRAM_API_HASH": settings["api_hash"],
            "TELEGRAM_SESSION": session,
        })
    finally:
        await client.disconnect()
    print(f"Done. Saved {', '.join(KEYS)} to {ENV_FILE.relative_to(ROOT)} (values not shown).")
    print("Add the same three values to Vercel > Project > Settings > Environment Variables, then redeploy.")


if __name__ == "__main__":
    asyncio.run(main())
