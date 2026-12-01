import "./env";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { DataSource } from "typeorm";
import { POST } from "../app/api/analytics/events/route";
import {
  ANALYTICS_EVENT_PATTERN,
  ANALYTICS_EVENTS,
  analyticsEventFamilyPattern,
  pageEngagedEvent,
  pageScrollEvent,
  pageTimeEvent
} from "../lib/analytics-events";
import { analyticsQuerySchema, getAnalyticsDashboard } from "./analytics";
import { createAccessToken } from "./auth";
import { AnalyticsEventSchema, UserSchema, type UserEntity } from "./db/entities";

test("analytics excludes verified staff for cookie and bearer sessions", async () => {
  const original = globalThis.payannameDataSource;
  const users = ["admin", "operator", "customer"].map((role) => ({ id: randomUUID(), role } as UserEntity));
  const stored: unknown[] = [];
  globalThis.payannameDataSource = {
    isInitialized: true,
    getRepository(schema: unknown) {
      if (schema === UserSchema) {
        return { findOneBy: async ({ id }: { id: string }) => users.find((user) => user.id === id) ?? null };
      }
      assert.equal(schema, AnalyticsEventSchema);
      return { insert: async (value: unknown) => { stored.push(value); } };
    }
  } as unknown as DataSource;

  const payload = { visitor_id: randomUUID(), session_id: randomUUID(), event_name: ANALYTICS_EVENTS.PAGE_VIEW, path: "/", properties: {} };
  const request = (headers: Record<string, string> = {}, eventName: string = payload.event_name) => new Request("http://localhost/api/analytics/events", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ ...payload, event_name: eventName })
  });
  try {
    for (const user of users.slice(0, 2)) {
      const token = createAccessToken(user);
      const sessions: Record<string, string>[] = [
        { authorization: `Bearer ${token}` },
        { cookie: `payanname_auth_token=${encodeURIComponent(token)}` }
      ];
      for (const headers of sessions) {
        const response = await POST(request(headers));
        assert.equal(response.status, 202);
        assert.deepEqual(await response.json(), { accepted: false });
      }
    }
    // A role change after token issuance must use the account's current role.
    const previousRoleToken = createAccessToken({ ...users[0], role: "customer" });
    assert.deepEqual(await (await POST(request({ authorization: `Bearer ${previousRoleToken}` }))).json(), { accepted: false });
    assert.equal(stored.length, 0);

    const guest = await POST(request());
    assert.equal(guest.status, 202);
    assert.deepEqual(await guest.json(), { accepted: true });
    const customer = await POST(request({ authorization: `Bearer ${createAccessToken(users[2])}` }));
    assert.equal(customer.status, 202);
    assert.deepEqual(await customer.json(), { accepted: true });
    assert.equal(stored.length, 2);
    assert.equal((await POST(request({ "sec-fetch-site": "cross-site" }))).status, 403);
    assert.equal((await POST(request({}, "undefined_event"))).status, 422);
    assert.equal((await POST(request({}, ANALYTICS_EVENTS.PAGE_SCROLL))).status, 422);
    assert.equal(stored.length, 2);
    for (const event of [pageScrollEvent("home", 25), pageEngagedEvent("order", 30), pageTimeEvent("home", 120)]) {
      assert.equal((await POST(request({}, event))).status, 202);
    }
    assert.deepEqual(stored.slice(2).map((item) => (item as typeof payload).event_name), [
      "page_scroll_home_25", "page_engaged_order_30s", "page_time_home_2_5m"
    ]);
  } finally {
    globalThis.payannameDataSource = original;
  }
});

test("dashboard queries use the catalog and support family and exact event filters", async () => {
  const original = globalThis.payannameDataSource;
  const queries: Array<{ sql: string; values: unknown[] }> = [];
  globalThis.payannameDataSource = {
    isInitialized: true,
    async query(sql: string, values: unknown[]) {
      queries.push({ sql, values });
      return [];
    }
  } as unknown as DataSource;

  try {
    await getAnalyticsDashboard({ path: "/order", search: "mobile", page: 2 });
    assert.equal(queries.length, 6);
    for (const { sql, values } of queries) {
      assert.match(sql, /event_name ~ \$3/);
      assert.deepEqual(values.slice(2, 5), [ANALYTICS_EVENT_PATTERN, "%/order%", "%mobile%"]);
    }
    assert.deepEqual(queries[0].values.slice(5), [
      ANALYTICS_EVENTS.PAGE_VIEW,
      analyticsEventFamilyPattern(ANALYTICS_EVENTS.PAGE_TIME)
    ]);
    assert.match(queries[0].sql, /event_name ~ \$7/);
    assert.match(queries[4].sql, /limit \$6 offset \$7/);
    assert.deepEqual(queries[4].values.slice(5), [50, 50]);

    queries.length = 0;
    await getAnalyticsDashboard({ event: ANALYTICS_EVENTS.PAGE_SCROLL });
    assert.match(queries[0].sql, /event_name ~ \$3/);
    assert.equal(queries[0].values[2], analyticsEventFamilyPattern(ANALYTICS_EVENTS.PAGE_SCROLL));

    queries.length = 0;
    const exactEvent = pageScrollEvent("home", 25);
    await getAnalyticsDashboard({ event: exactEvent });
    assert.match(queries[0].sql, /event_name = \$3/);
    assert.equal(queries[0].values[2], exactEvent);
    assert.equal(analyticsQuerySchema.safeParse({ event: "undefined_event" }).success, false);
  } finally {
    globalThis.payannameDataSource = original;
  }
});
