"use client";

import { PencilLine, Send, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "../ui/button";

/**
 * Reusable modal shown when an entered phone number has no Telegram account.
 * Uses the native <dialog> element for focus trapping, Escape and backdrop handling.
 */
export function TelegramRequiredDialog({ phone, open, onClose }: {
  phone: string;
  open: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      aria-labelledby="telegram-required-title"
      aria-describedby="telegram-required-description"
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border-0 bg-white p-0 text-slate-950 shadow-2xl shadow-slate-950/40 backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm open:animate-[telegram-dialog-in_180ms_ease-out]"
    >
      <div dir="rtl" className="relative">
        <div className="relative flex flex-col items-center bg-gradient-to-b from-sky-500 to-sky-600 px-6 pb-8 pt-9 text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute left-3 top-3 rounded-full p-2 text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="بستن"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white text-sky-600 shadow-lg ring-8 ring-white/20">
            <Send className="h-7 w-7 -translate-x-0.5 translate-y-0.5" aria-hidden="true" />
            <span className="absolute -bottom-1 -left-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-red-500 text-white">
              <X className="h-4 w-4" aria-hidden="true" />
            </span>
          </span>
          <h2 id="telegram-required-title" className="mt-5 text-center text-lg font-bold leading-8">
            این شماره در تلگرام پیدا نشد
          </h2>
          <p className="ltr mt-2 rounded-full bg-white/15 px-4 py-1 text-sm font-semibold tracking-wider">{phone}</p>
        </div>

        <div className="space-y-4 px-6 py-6">
          <p id="telegram-required-description" className="text-sm leading-7 text-slate-700">
            همهٔ ارتباطات دانشیار، از مشاوره تا ارسال فایل‌ها، از طریق <strong className="font-bold text-slate-950">تلگرام</strong> انجام می‌شود.
            شمارهٔ واردشده حساب تلگرام فعال ندارد؛ برای ادامه، شماره‌ای را وارد کنید که با آن در تلگرام عضو هستید.
          </p>
          <ul className="space-y-2 rounded-xl bg-sky-50 p-4 text-sm leading-6 text-sky-950">
            <li className="flex gap-2"><span aria-hidden="true">•</span>اگر با شمارهٔ دیگری در تلگرام هستید، همان شماره را وارد کنید.</li>
            <li className="flex gap-2"><span aria-hidden="true">•</span>اگر تلگرام ندارید، ابتدا با همین شماره در تلگرام ثبت‌نام کنید و دوباره تلاش کنید.</li>
          </ul>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" autoFocus onClick={onClose} className="min-h-11">
              <PencilLine className="h-4 w-4" aria-hidden="true" />
              اصلاح شماره
            </Button>
            <Button asChild variant="outline" className="min-h-11 border-sky-200 text-sky-800 hover:bg-sky-50">
              <a href="https://telegram.org/" target="_blank" rel="noopener noreferrer">
                <Send className="h-4 w-4" aria-hidden="true" />
                نصب تلگرام
              </a>
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
