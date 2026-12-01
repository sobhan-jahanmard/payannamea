"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { analyticsEventGroups, getAnalyticsEventGuide } from "../../lib/analytics-event-guide";
import type { AnalyticsEventFilter } from "../../lib/analytics-events";
import { cn } from "../../lib/utils";
import { Label } from "../ui/label";

const allEventsLabel = "همهٔ رویدادها";
const listedEvents = new Set<AnalyticsEventFilter>(analyticsEventGroups.flatMap(({ events }) => events));

export function EventFilterPicker({ value, onChange }: {
  value: AnalyticsEventFilter | "";
  onChange: (event: AnalyticsEventFilter | "") => void;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<AnalyticsEventFilter | "">("");
  const selected = value ? getAnalyticsEventGuide(value) : null;
  const guide = preview ? getAnalyticsEventGuide(preview) : null;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (panel && window.matchMedia("(max-width: 639px)").matches
      && panel.getBoundingClientRect().bottom > window.innerHeight) {
      panel.scrollIntoView({ block: "nearest" });
    }
    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [open]);

  function choose(event: AnalyticsEventFilter | "") {
    onChange(event);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function renderOption(event: AnalyticsEventFilter | "", label: string) {
    return (
      <button
        key={event}
        type="button"
        data-event-option
        aria-pressed={value === event}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          value === event && "bg-teal-50 font-medium text-teal-900"
        )}
        onPointerEnter={(e) => { if (e.pointerType !== "touch") setPreview(event); }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPreview(event); }}
        onClick={() => choose(event)}
      >
        <span>{label}</span>
        {value === event ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      </button>
    );
  }

  return (
    <div
      ref={rootRef}
      className="relative min-w-0 space-y-2"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          triggerRef.current?.focus();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-event-option]"));
        const current = options.findIndex((option) => option === event.target);
        if (current === -1 && event.target !== triggerRef.current) return;
        event.preventDefault();
        const next = event.key === "ArrowDown"
          ? (current + 1) % options.length
          : (current < 1 ? options.length - 1 : current - 1);
        options[next]?.focus();
      }}
    >
      <Label id={`${id}-label`} htmlFor={id}>نام رویداد</Label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={open}
        aria-controls={`${id}-options`}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 text-start text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => {
          setPreview(value);
          setOpen(!open);
        }}
      >
        <span id={`${id}-value`} className="truncate">{selected?.label ?? allEventsLabel}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      <div
        ref={panelRef}
        id={`${id}-options`}
        hidden={!open}
        className="absolute start-0 z-30 mt-1 w-full rounded-lg border border-border bg-white shadow-lg sm:w-[min(34rem,calc(100vw-3rem))]"
      >
        <div className="grid sm:grid-cols-[1.15fr_1fr]">
          <div className="max-h-[min(21rem,45vh)] overflow-y-auto border-t border-border p-2 sm:border-e sm:border-t-0">
            {renderOption("", allEventsLabel)}
            {value && selected && !listedEvents.has(value) ? renderOption(value, selected.label) : null}
            {analyticsEventGroups.map((group) => (
              <div key={group.label} role="group" aria-label={group.label} className="mt-2 border-t border-border pt-2">
                <p className="px-2.5 pb-1 text-xs font-semibold text-muted-foreground">{group.label}</p>
                {group.events.map((event) => renderOption(event, getAnalyticsEventGuide(event).label))}
              </div>
            ))}
          </div>
          <div className="order-first min-w-0 p-3 sm:order-none sm:p-4">
            <div aria-live="polite" className="min-h-[5.25rem] space-y-1 text-sm leading-6">
              {guide ? (
                <>
                  <p className="font-semibold">{guide.label}</p>
                  <p>{guide.description}</p>
                  {guide.href ? <a className="inline-block text-primary underline underline-offset-2" dir="ltr" href={guide.href}>{guide.href}</a> : null}
                  {preview && !listedEvents.has(preview) ? <bdi className="block break-all font-mono text-xs text-muted-foreground">{preview}</bdi> : null}
                </>
              ) : (
                <p className="text-muted-foreground">برای دیدن توضیح، روی یک رویداد مکث کنید یا آن را انتخاب کنید.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      {!open && selected ? (
        <p className="text-xs leading-5 text-muted-foreground">
          {selected.description}
          {selected.href ? <> <a className="inline-block text-primary underline underline-offset-2" dir="ltr" href={selected.href}>{selected.href}</a></> : null}
        </p>
      ) : null}
    </div>
  );
}
