import assert from "node:assert/strict";
import { test } from "node:test";
import { flushAnalyticsEvents, trackAnalyticsEvent } from "./analytics";
import { ANALYTICS_EVENTS, pageEngagedEvent, pageScrollEvent, pageTimeEvent } from "./analytics-events";

test("browser excludes staff and discards queued visitor events on staff login", async (t) => {
  const guestView = ANALYTICS_EVENTS.PAGE_VIEW;
  const customerEvent = ANALYTICS_EVENTS.ORDER_CREATED;
  const failedEvent = pageTimeEvent("home", 25);
  const queuedEvent = pageEngagedEvent("home", 15);
  const guestAfterLogout = pageScrollEvent("home", 25);
  const local = new Map<string, string>();
  const session = new Map<string, string>();
  const storage = (map: Map<string, string>) => ({
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value)
  });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: { hostname: "daneshyar.example", pathname: "/" },
      localStorage: storage(local),
      sessionStorage: storage(session),
      setTimeout() { return 1; }
    }
  });
  const sent: string[] = [];
  let fail = false;
  const fetchMock = t.mock.method(globalThis, "fetch", async (_url: RequestInfo | URL, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)).event_name);
    return new Response(null, { status: fail ? 503 : 202 });
  });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  try {
    for (const role of ["admin", "operator"]) {
      local.set("payanname_auth_token", "staff-session");
      local.set("payanname_auth_user", JSON.stringify({ role }));
      trackAnalyticsEvent(ANALYTICS_EVENTS.PAGE_VIEW);
      flushAnalyticsEvents();
    }
    assert.deepEqual(sent, []);

    local.clear();
    trackAnalyticsEvent(guestView);
    await settle();
    local.set("payanname_auth_token", "customer-session");
    local.set("payanname_auth_user", JSON.stringify({ role: "customer" }));
    trackAnalyticsEvent(customerEvent);
    await settle();
    assert.deepEqual(sent, [guestView, customerEvent]);

    local.clear();
    fail = true;
    trackAnalyticsEvent(failedEvent);
    trackAnalyticsEvent(queuedEvent);
    await settle();
    local.set("payanname_auth_token", "staff-session");
    local.set("payanname_auth_user", JSON.stringify({ role: "admin" }));
    flushAnalyticsEvents();
    local.clear();
    fail = false;
    trackAnalyticsEvent(guestAfterLogout);
    await settle();
    assert.deepEqual(sent, [guestView, customerEvent, failedEvent, guestAfterLogout]);
  } finally {
    flushAnalyticsEvents();
    fetchMock.mock.restore();
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
