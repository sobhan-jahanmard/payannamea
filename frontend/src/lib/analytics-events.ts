export const ANALYTICS_EVENTS = {
  PAGE_VIEW: "page_view",
  PAGE_SCROLL: "page_scroll",
  PAGE_ENGAGED: "page_engaged",
  PAGE_TIME: "page_time",
  NAV_BRAND_CLICKED: "nav_brand_clicked",
  NAV_HOME_CLICKED: "nav_home_clicked",
  NAV_ORDER_CLICKED: "nav_order_clicked",
  NAV_ORDERS_CLICKED: "nav_orders_clicked",
  NAV_FOLLOW_UP_CLICKED: "nav_follow_up_clicked",
  NAV_FOLLOW_UP_LIST_CLICKED: "nav_follow_up_list_clicked",
  NAV_ADMIN_CLICKED: "nav_admin_clicked",
  NAV_ADMIN_USERS_CLICKED: "nav_admin_users_clicked",
  NAV_ADMIN_ANALYTICS_CLICKED: "nav_admin_analytics_clicked",
  NAV_ADMIN_ADVERTISING_CLICKED: "nav_admin_advertising_clicked",
  NAV_LOGIN_CLICKED: "nav_login_clicked",
  NAV_LOGOUT_CLICKED: "nav_logout_clicked",
  LANDING_DISCOUNT_BANNER_CLICKED: "landing_discount_banner_clicked",
  LANDING_ORDER_CTA_CLICKED: "landing_order_cta_clicked",
  LANDING_ORDERS_CTA_CLICKED: "landing_orders_cta_clicked",
  LANDING_SAMPLE_DOWNLOAD_CLICKED: "landing_sample_download_clicked",
  LANDING_SERVICE_BACHELOR_THESIS_VIEWED: "landing_service_bachelor_thesis_viewed",
  LANDING_SERVICE_MASTER_THESIS_VIEWED: "landing_service_master_thesis_viewed",
  LANDING_SERVICE_PROPOSAL_VIEWED: "landing_service_proposal_viewed",
  LANDING_SERVICE_RESEARCH_ASSIGNMENT_VIEWED: "landing_service_research_assignment_viewed",
  LANDING_SERVICE_PRESENTATION_VIEWED: "landing_service_presentation_viewed",
  LANDING_SERVICE_EDITING_VIEWED: "landing_service_editing_viewed",
  CONSULTATION_FORM_STARTED: "consultation_form_started",
  CONSULTATION_LEAD_SUBMITTED: "consultation_lead_submitted",
  PHONE_LOGIN_FORM_STARTED: "phone_login_form_started",
  CUSTOMER_LOGIN_COMPLETED: "customer_login_completed",
  STAFF_LOGIN_COMPLETED: "staff_login_completed",
  ADMIN_LOGIN_FORM_STARTED: "admin_login_form_started",
  ADMIN_LOGIN_FAILED: "admin_login_failed",
  LOGIN_MODE_TOGGLED: "login_mode_toggled",
  ORDER_FORM_STARTED: "order_form_started",
  ORDER_STEP_COMPLETED: "order_step_completed",
  ORDER_STEP_VALIDATION_FAILED: "order_step_validation_failed",
  ORDER_STEP_NAVIGATED: "order_step_navigated",
  ORDER_STEP_BACK_CLICKED: "order_step_back_clicked",
  ORDER_SUBMISSION_STARTED: "order_submission_started",
  ORDER_CREATED: "order_created",
  ORDER_SUBMISSION_FAILED: "order_submission_failed",
  // Historical names remain available when filtering previously collected events.
  LANDING_SERVICE_DOCTORAL_DISSERTATION_VIEWED: "landing_service_doctoral_dissertation_viewed",
  ADMIN_LOGIN_COMPLETED: "admin_login_completed",
  CUSTOMER_LOGIN_FAILED: "customer_login_failed",
  CONSULTATION_LEAD_FAILED: "consultation_lead_failed",
  OTP_REQUESTED: "otp_requested",
  OTP_REQUEST_FAILED: "otp_request_failed",
  OTP_VERIFICATION_FORM_STARTED: "otp_verification_form_started",
  CONSULTATION_OTP_REQUESTED: "consultation_otp_requested",
  CONSULTATION_OTP_REQUEST_FAILED: "consultation_otp_request_failed",
  CONSULTATION_OTP_FORM_STARTED: "consultation_otp_form_started"
} as const;

export const ANALYTICS_SCROLL_MILESTONES = [25, 50, 75, 90] as const;
export const ANALYTICS_ENGAGEMENT_MILESTONES = [15, 30, 60, 120, 300] as const;

const durationBuckets = [
  { below: 10, name: "under_10s" },
  { below: 30, name: "10_30s" },
  { below: 60, name: "30_60s" },
  { below: 120, name: "1_2m" },
  { below: 300, name: "2_5m" },
  { below: Infinity, name: "5m_plus" }
] as const;

type ScrollMilestone = typeof ANALYTICS_SCROLL_MILESTONES[number];
type EngagementMilestone = typeof ANALYTICS_ENGAGEMENT_MILESTONES[number];
type DurationBucket = typeof durationBuckets[number]["name"];

function pageEventPattern(prefix: string, suffixes: readonly (string | number)[]): string {
  return `${prefix}_[a-z0-9_]+_(${suffixes.join("|")})`;
}

const eventFamilyPatterns = {
  [ANALYTICS_EVENTS.PAGE_SCROLL]: pageEventPattern(ANALYTICS_EVENTS.PAGE_SCROLL, ANALYTICS_SCROLL_MILESTONES),
  [ANALYTICS_EVENTS.PAGE_ENGAGED]: pageEventPattern(ANALYTICS_EVENTS.PAGE_ENGAGED, ANALYTICS_ENGAGEMENT_MILESTONES.map((seconds) => `${seconds}s`)),
  [ANALYTICS_EVENTS.PAGE_TIME]: pageEventPattern(ANALYTICS_EVENTS.PAGE_TIME, durationBuckets.map(({ name }) => name))
};

type AnalyticsEventFamily = keyof typeof eventFamilyPatterns;
export type AnalyticsCatalogEvent = typeof ANALYTICS_EVENTS[keyof typeof ANALYTICS_EVENTS];

export type AnalyticsEventName =
  | Exclude<AnalyticsCatalogEvent, AnalyticsEventFamily>
  | `${typeof ANALYTICS_EVENTS.PAGE_SCROLL}_${string}_${ScrollMilestone}`
  | `${typeof ANALYTICS_EVENTS.PAGE_ENGAGED}_${string}_${EngagementMilestone}s`
  | `${typeof ANALYTICS_EVENTS.PAGE_TIME}_${string}_${DurationBucket}`;

export type AnalyticsEventFilter = AnalyticsEventName | AnalyticsEventFamily;

export function analyticsEventFamilyPattern(event: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(eventFamilyPatterns, event)) {
    return `^${eventFamilyPatterns[event as AnalyticsEventFamily]}$`;
  }
}

export const ANALYTICS_EVENT_PATTERN = `^(${[
  ...Object.values(ANALYTICS_EVENTS).filter((event) => !analyticsEventFamilyPattern(event)),
  ...Object.values(eventFamilyPatterns)
].join("|")})$`;

const eventNamePattern = new RegExp(ANALYTICS_EVENT_PATTERN);

export function isAnalyticsEventName(name: string): name is AnalyticsEventName {
  return name.length <= 120 && eventNamePattern.test(name);
}

export function isAnalyticsEventFilter(name: string): name is AnalyticsEventFilter {
  return isAnalyticsEventName(name) || Boolean(analyticsEventFamilyPattern(name));
}

export function pageScrollEvent(page: string, milestone: ScrollMilestone): AnalyticsEventName {
  return `${ANALYTICS_EVENTS.PAGE_SCROLL}_${page}_${milestone}`;
}

export function pageEngagedEvent(page: string, milestone: EngagementMilestone): AnalyticsEventName {
  return `${ANALYTICS_EVENTS.PAGE_ENGAGED}_${page}_${milestone}s`;
}

export function pageTimeEvent(page: string, seconds: number): AnalyticsEventName {
  const bucket = durationBuckets.find(({ below }) => seconds < below) ?? durationBuckets[durationBuckets.length - 1];
  return `${ANALYTICS_EVENTS.PAGE_TIME}_${page}_${bucket.name}`;
}
