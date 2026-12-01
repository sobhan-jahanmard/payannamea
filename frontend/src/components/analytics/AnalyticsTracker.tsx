"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "../auth/AuthProvider";

import {
  analyticsPageKey,
  captureUtmSource,
  flushAnalyticsEvents,
  pageViewProperties,
  trackAnalyticsEvent
} from "../../lib/analytics";
import {
  ANALYTICS_ENGAGEMENT_MILESTONES,
  ANALYTICS_EVENTS,
  ANALYTICS_SCROLL_MILESTONES,
  isAnalyticsEventName,
  pageEngagedEvent,
  pageScrollEvent,
  pageTimeEvent
} from "../../lib/analytics-events";

export function AnalyticsTracker() {
  const pathname = usePathname() ?? "/";
  const { loading, isAdmin, isOperator } = useAuth();
  const enabled = !loading && !isAdmin && !isOperator;

  useEffect(() => {
    if (!enabled) {
      flushAnalyticsEvents();
      return;
    }
    captureUtmSource();
    const flushTimer = window.setInterval(flushAnalyticsEvents, 1_000);
    flushAnalyticsEvents();
    return () => window.clearInterval(flushTimer);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || pathname.startsWith("/admin")) return;
    const pageKey = analyticsPageKey(pathname);
    let visibleMilliseconds = 0;
    let visibleSince = document.visibilityState === "visible" ? Date.now() : null;
    let maxScrollPercent = 0;
    let ended = false;
    const reachedEngagement = new Set<number>();
    const reachedScroll = new Set<number>();

    trackAnalyticsEvent(ANALYTICS_EVENTS.PAGE_VIEW, {
      page_name: pageKey,
      ...pageViewProperties()
    });

    const visibleSeconds = () =>
      Math.floor(
        (visibleMilliseconds + (visibleSince === null ? 0 : Date.now() - visibleSince)) / 1_000
      );

    const updateVisibility = () => {
      if (document.visibilityState === "visible") {
        visibleSince ??= Date.now();
      } else if (visibleSince !== null) {
        visibleMilliseconds += Date.now() - visibleSince;
        visibleSince = null;
      }
    };

    const updateScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const percent = scrollable <= 0 ? 100 : Math.min(100, Math.round((window.scrollY / scrollable) * 100));
      maxScrollPercent = Math.max(maxScrollPercent, percent);
      for (const milestone of ANALYTICS_SCROLL_MILESTONES) {
        if (maxScrollPercent >= milestone && !reachedScroll.has(milestone)) {
          reachedScroll.add(milestone);
          trackAnalyticsEvent(pageScrollEvent(pageKey, milestone), {
            page_name: pageKey,
            scroll_percent: milestone
          });
        }
      }
    };

    const engagementTimer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const seconds = visibleSeconds();
      for (const milestone of ANALYTICS_ENGAGEMENT_MILESTONES) {
        if (seconds >= milestone && !reachedEngagement.has(milestone)) {
          reachedEngagement.add(milestone);
          trackAnalyticsEvent(pageEngagedEvent(pageKey, milestone), {
            page_name: pageKey,
            engaged_seconds: milestone,
            max_scroll_percent: maxScrollPercent
          });
        }
      }
    }, 1_000);

    const finish = () => {
      if (ended) return;
      ended = true;
      updateVisibility();
      const seconds = visibleSeconds();
      trackAnalyticsEvent(pageTimeEvent(pageKey, seconds), {
        page_name: pageKey,
        engaged_seconds: seconds,
        max_scroll_percent: maxScrollPercent
      });
    };

    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("pagehide", finish);
    updateScroll();

    return () => {
      finish();
      window.clearInterval(engagementTimer);
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("pagehide", finish);
    };
  }, [enabled, pathname]);

  useEffect(() => {
    if (!enabled || pathname.startsWith("/admin")) return;
    const startedForms = new WeakSet<Element>();

    const handleInteraction = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const trackedElement = target.closest<HTMLElement>("[data-analytics-event]");
      const clickEvent = trackedElement?.dataset.analyticsEvent;
      if (event.type === "click" && trackedElement && clickEvent && isAnalyticsEventName(clickEvent)) {
        trackAnalyticsEvent(clickEvent, {
          ...(trackedElement.dataset.analyticsLabel
            ? { label: trackedElement.dataset.analyticsLabel }
            : {}),
          ...(trackedElement.dataset.analyticsLocation
            ? { location: trackedElement.dataset.analyticsLocation }
            : {})
        });
      }

      const form = target.closest<HTMLFormElement>("[data-analytics-form]");
      const formEvent = form?.dataset.analyticsForm;
      if (event.type === "input" && form && !startedForms.has(form) && formEvent && isAnalyticsEventName(formEvent)) {
        startedForms.add(form);
        trackAnalyticsEvent(formEvent);
      }
    };

    document.addEventListener("click", handleInteraction);
    document.addEventListener("input", handleInteraction);

    const observed = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || observed.has(entry.target)) continue;
          observed.add(entry.target);
          const element = entry.target as HTMLElement;
          const impressionEvent = element.dataset.analyticsImpression;
          if (impressionEvent && isAnalyticsEventName(impressionEvent)) {
            trackAnalyticsEvent(impressionEvent, {
              ...(element.dataset.analyticsLabel ? { label: element.dataset.analyticsLabel } : {})
            });
          }
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.5 }
    );
    document.querySelectorAll("[data-analytics-impression]").forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.removeEventListener("click", handleInteraction);
      document.removeEventListener("input", handleInteraction);
    };
  }, [enabled, pathname]);

  return null;
}

export function CloudflareAnalytics({ token }: { token: string }) {
  useEffect(() => {
    if (["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) return;

    const script = document.createElement("script");
    script.src = "https://static.cloudflareinsights.com/beacon.min.js";
    script.defer = true;
    script.dataset.cfBeacon = JSON.stringify({ token, spa: true });
    document.head.appendChild(script);

    return () => script.remove();
  }, [token]);

  return null;
}
