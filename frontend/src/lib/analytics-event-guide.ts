import {
  ANALYTICS_ENGAGEMENT_MILESTONES,
  ANALYTICS_EVENTS,
  ANALYTICS_SCROLL_MILESTONES,
  type AnalyticsCatalogEvent,
  type AnalyticsEventFilter
} from "./analytics-events";
import { ORDER_DISCOUNT_PERCENT } from "./order-options";

const groups = {
  page: "بازدید و تعامل",
  navigation: "منوی سایت",
  landing: "صفحهٔ اصلی و خدمات",
  access: "ورود و مشاوره",
  order: "ثبت سفارش"
} as const;

type EventGroup = keyof typeof groups | "archived";

type EventGuide = {
  group: EventGroup;
  label: string;
  description: string;
  href?: `/${string}`;
};

function formatMilestones(values: readonly number[]): string {
  return new Intl.ListFormat("fa-IR").format(values.map((value) => value.toLocaleString("fa-IR")));
}

const guide: Record<AnalyticsCatalogEvent, EventGuide> = {
  [ANALYTICS_EVENTS.PAGE_VIEW]: { group: "page", label: "بازدید صفحه", description: "کاربر یکی از صفحات تحت پایش را باز کرد." },
  [ANALYTICS_EVENTS.PAGE_SCROLL]: { group: "page", label: "پیمایش صفحه", description: `عمق پیمایش به یکی از آستانه‌های ${formatMilestones(ANALYTICS_SCROLL_MILESTONES)} درصد رسید. صفحهٔ بدون نیاز به پیمایش از ابتدا کامل محسوب می‌شود.` },
  [ANALYTICS_EVENTS.PAGE_ENGAGED]: { group: "page", label: "رسیدن به زمان مشخص تعامل", description: `مجموع زمان نمایش صفحه در تب فعال به یکی از آستانه‌های ${formatMilestones(ANALYTICS_ENGAGEMENT_MILESTONES)} ثانیه رسید.` },
  [ANALYTICS_EVENTS.PAGE_TIME]: { group: "page", label: "مدت حضور روی صفحه", description: "هنگام ترک صفحه، مجموع زمانی که صفحه در تب فعال دیده شد ثبت شد." },

  [ANALYTICS_EVENTS.NAV_BRAND_CLICKED]: { group: "navigation", label: "کلیک روی لوگوی دانشیار", description: "کاربر در سربرگ سایت روی لوگوی دانشیار کلیک کرد تا به صفحهٔ اصلی برود.", href: "/" },
  [ANALYTICS_EVENTS.NAV_HOME_CLICKED]: { group: "navigation", label: "کلیک روی خانه در منو", description: "کاربر گزینهٔ «خانه» را در منوی سایت انتخاب کرد.", href: "/" },
  [ANALYTICS_EVENTS.NAV_ORDER_CLICKED]: { group: "navigation", label: "کلیک روی ثبت سفارش در منو", description: "کاربر گزینهٔ «ثبت سفارش» را در منوی سایت انتخاب کرد.", href: "/order" },
  [ANALYTICS_EVENTS.NAV_ORDERS_CLICKED]: { group: "navigation", label: "کلیک روی سفارش‌های من در منو", description: "مشتری گزینهٔ «سفارش‌های من» را در منوی سایت انتخاب کرد.", href: "/orders" },
  [ANALYTICS_EVENTS.NAV_LOGIN_CLICKED]: { group: "navigation", label: "کلیک روی ورود در منو", description: "کاربر روی دکمهٔ «ورود» در سربرگ سایت کلیک کرد.", href: "/login" },
  [ANALYTICS_EVENTS.NAV_LOGOUT_CLICKED]: { group: "navigation", label: "کلیک روی خروج در منو", description: "مشتری روی دکمهٔ «خروج» در سربرگ همان صفحه کلیک کرد." },

  [ANALYTICS_EVENTS.LANDING_DISCOUNT_BANNER_CLICKED]: { group: "landing", label: "کلیک روی بنر تخفیف", description: "کاربر روی بنر تخفیف در صفحهٔ اصلی کلیک کرد تا به فرم سفارش برود.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_ORDER_CTA_CLICKED]: { group: "landing", label: "کلیک روی ثبت سفارش در صفحهٔ اصلی", description: "کاربر روی دکمهٔ «ثبت سفارش» در بخش بالای صفحهٔ اصلی کلیک کرد.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_ORDERS_CTA_CLICKED]: { group: "landing", label: "کلیک روی سفارش‌های من در صفحهٔ اصلی", description: "کاربر روی دکمهٔ «سفارش‌های من» در بخش بالای صفحهٔ اصلی کلیک کرد.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SAMPLE_DOWNLOAD_CLICKED]: { group: "landing", label: "کلیک روی دانلود نمونه", description: "کاربر روی لینک دانلود یکی از نمونه‌های خدمات کلیک کرد.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_BACHELOR_THESIS_VIEWED]: { group: "landing", label: "مشاهدهٔ کارت پایان‌نامه کارشناسی", description: "دست‌کم نیمی از کارت خدمات پایان‌نامهٔ کارشناسی در دید کاربر قرار گرفت.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_MASTER_THESIS_VIEWED]: { group: "landing", label: "مشاهدهٔ کارت پایان‌نامه کارشناسی ارشد", description: "دست‌کم نیمی از کارت خدمات پایان‌نامهٔ کارشناسی ارشد در دید کاربر قرار گرفت.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_PROPOSAL_VIEWED]: { group: "landing", label: "مشاهدهٔ کارت پروپوزال", description: "دست‌کم نیمی از کارت خدمات پروپوزال در دید کاربر قرار گرفت.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_RESEARCH_ASSIGNMENT_VIEWED]: { group: "landing", label: "مشاهدهٔ کارت تحقیق دانشگاهی", description: "دست‌کم نیمی از کارت خدمات تحقیق دانشگاهی در دید کاربر قرار گرفت.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_PRESENTATION_VIEWED]: { group: "landing", label: "مشاهدهٔ کارت ارائه و پاورپوینت", description: "دست‌کم نیمی از کارت خدمات ارائه و پاورپوینت در دید کاربر قرار گرفت.", href: "/" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_EDITING_VIEWED]: { group: "landing", label: "مشاهدهٔ کارت ویراستاری", description: "دست‌کم نیمی از کارت خدمات ویراستاری در دید کاربر قرار گرفت.", href: "/" },

  [ANALYTICS_EVENTS.CONSULTATION_FORM_STARTED]: { group: "access", label: "شروع فرم مشاوره", description: "کاربر برای نخستین بار در این بازدید یکی از فیلدهای فرم مشاورهٔ رایگان را تغییر داد.", href: "/" },
  [ANALYTICS_EVENTS.CONSULTATION_LEAD_SUBMITTED]: { group: "access", label: "ثبت موفق درخواست مشاوره", description: "درخواست مشاورهٔ رایگان کاربر با موفقیت ثبت شد.", href: "/" },
  [ANALYTICS_EVENTS.PHONE_LOGIN_FORM_STARTED]: { group: "access", label: "شروع فرم ورود با موبایل", description: "کاربر برای نخستین بار یکی از فیلدهای فرم ورود یا ثبت‌نام با موبایل را تغییر داد.", href: "/login" },
  [ANALYTICS_EVENTS.CUSTOMER_LOGIN_COMPLETED]: { group: "access", label: "ورود موفق مشتری", description: "کاربر با شمارهٔ موبایل وارد حساب شد یا حساب تازه‌ای ساخت.", href: "/login" },
  [ANALYTICS_EVENTS.ADMIN_LOGIN_FORM_STARTED]: { group: "access", label: "شروع فرم ورود کارکنان", description: "بازدیدکننده برای نخستین بار یکی از فیلدهای فرم ورود مدیر یا اپراتور را تغییر داد.", href: "/login" },
  [ANALYTICS_EVENTS.ADMIN_LOGIN_FAILED]: { group: "access", label: "تلاش ناموفق برای ورود کارکنان", description: "تلاش بازدیدکننده برای ورود با فرم مدیر یا اپراتور ناموفق بود.", href: "/login" },
  [ANALYTICS_EVENTS.LOGIN_MODE_TOGGLED]: { group: "access", label: "جابه‌جایی بین فرم‌های ورود", description: "کاربر بین فرم ورود با موبایل و فرم ورود کارکنان جابه‌جا شد.", href: "/login" },

  [ANALYTICS_EVENTS.ORDER_FORM_STARTED]: { group: "order", label: "شروع فرم ثبت سفارش", description: "کاربر برای نخستین بار یکی از فیلدهای فرم سفارش را تغییر داد.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_STEP_COMPLETED]: { group: "order", label: "تکمیل مرحلهٔ سفارش", description: "اطلاعات مرحلهٔ فعلی تأیید شد و کاربر با دکمهٔ «بعدی» به مرحلهٔ بعد رفت.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_STEP_VALIDATION_FAILED]: { group: "order", label: "خطای اعتبارسنجی مرحلهٔ سفارش", description: "کاربر روی «بعدی» کلیک کرد و اعتبارسنجی فیلدهای مرحله خطا داد.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_STEP_NAVIGATED]: { group: "order", label: "انتخاب مرحله از نوار مراحل", description: "کاربر در نوار مراحل، یکی از مرحله‌های در دسترس فرم سفارش را انتخاب کرد.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_STEP_BACK_CLICKED]: { group: "order", label: "کلیک روی مرحلهٔ قبل", description: "کاربر روی دکمهٔ برگشت به مرحلهٔ قبل فرم سفارش کلیک کرد.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_SUBMISSION_STARTED]: { group: "order", label: "شروع ارسال نهایی سفارش", description: "پس از اعتبارسنجی فرم، ارسال سفارش به سرور شروع شد.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_CREATED]: { group: "order", label: "ثبت موفق سفارش", description: "سفارش ایجاد شد و بارگذاری فایل‌های همراه آن به پایان رسید.", href: "/order" },
  [ANALYTICS_EVENTS.ORDER_SUBMISSION_FAILED]: { group: "order", label: "خطا در ارسال سفارش", description: "هنگام ایجاد سفارش یا بارگذاری یکی از فایل‌های همراه خطا رخ داد.", href: "/order" },

  [ANALYTICS_EVENTS.NAV_FOLLOW_UP_CLICKED]: { group: "archived", label: "کلیک روی پیگیری شماره", description: "کلیک روی گزینهٔ «پیگیری شماره» در منوی کارکنان.", href: "/follow-up" },
  [ANALYTICS_EVENTS.NAV_FOLLOW_UP_LIST_CLICKED]: { group: "archived", label: "کلیک روی فهرست پیگیری‌ها", description: "کلیک روی گزینهٔ «لیست پیگیری‌ها» در منوی کارکنان.", href: "/follow-up/list" },
  [ANALYTICS_EVENTS.NAV_ADMIN_CLICKED]: { group: "archived", label: "کلیک روی مدیریت", description: "کلیک روی گزینهٔ «مدیریت» در منوی مدیر.", href: "/admin" },
  [ANALYTICS_EVENTS.NAV_ADMIN_USERS_CLICKED]: { group: "archived", label: "کلیک روی کاربران", description: "کلیک روی گزینهٔ «کاربران» در منوی مدیر.", href: "/admin/users" },
  [ANALYTICS_EVENTS.NAV_ADMIN_ANALYTICS_CLICKED]: { group: "archived", label: "کلیک روی آمار بازدید", description: "کلیک روی گزینهٔ «آمار بازدید» در منوی مدیر.", href: "/admin/analytics" },
  [ANALYTICS_EVENTS.NAV_ADMIN_ADVERTISING_CLICKED]: { group: "archived", label: "کلیک روی تبلیغات", description: "کلیک روی گزینهٔ «تبلیغات» در منوی مدیر.", href: "/admin/advertising" },
  [ANALYTICS_EVENTS.STAFF_LOGIN_COMPLETED]: { group: "archived", label: "ورود موفق کارکنان", description: "مدیر یا اپراتور با نام کاربری وارد شد.", href: "/login" },
  [ANALYTICS_EVENTS.LANDING_SERVICE_DOCTORAL_DISSERTATION_VIEWED]: { group: "archived", label: "مشاهدهٔ کارت رسالهٔ دکتری", description: "کارت رسالهٔ دکتری در نسخهٔ قبلی صفحهٔ اصلی دیده شد.", href: "/" },
  [ANALYTICS_EVENTS.ADMIN_LOGIN_COMPLETED]: { group: "archived", label: "ورود موفق مدیر", description: "مدیر از فرم قدیمی حساب مدیریتی وارد شد.", href: "/login" },
  [ANALYTICS_EVENTS.CUSTOMER_LOGIN_FAILED]: { group: "archived", label: "ورود ناموفق مشتری", description: "تلاش برای ورود مشتری در فرم قدیمی ناموفق بود.", href: "/login" },
  [ANALYTICS_EVENTS.CONSULTATION_LEAD_FAILED]: { group: "archived", label: "ثبت ناموفق مشاوره", description: "ثبت درخواست مشاوره از فرم قدیمی با خطا روبه‌رو شد.", href: "/" },
  [ANALYTICS_EVENTS.OTP_REQUESTED]: { group: "archived", label: "درخواست کد ورود", description: "کاربر در روند قدیمی ورود، کد یک‌بارمصرف درخواست کرد.", href: "/login" },
  [ANALYTICS_EVENTS.OTP_REQUEST_FAILED]: { group: "archived", label: "خطای درخواست کد ورود", description: "درخواست کد یک‌بارمصرف ورود در روند قدیمی ناموفق بود.", href: "/login" },
  [ANALYTICS_EVENTS.OTP_VERIFICATION_FORM_STARTED]: { group: "archived", label: "شروع فرم کد ورود", description: "کاربر شروع به تکمیل فرم کد یک‌بارمصرف ورود کرد.", href: "/login" },
  [ANALYTICS_EVENTS.CONSULTATION_OTP_REQUESTED]: { group: "archived", label: "درخواست کد مشاوره", description: "کاربر در روند قدیمی مشاوره کد یک‌بارمصرف درخواست کرد.", href: "/" },
  [ANALYTICS_EVENTS.CONSULTATION_OTP_REQUEST_FAILED]: { group: "archived", label: "خطای درخواست کد مشاوره", description: "درخواست کد یک‌بارمصرف در روند قدیمی مشاوره ناموفق بود.", href: "/" },
  [ANALYTICS_EVENTS.CONSULTATION_OTP_FORM_STARTED]: { group: "archived", label: "شروع فرم کد مشاوره", description: "کاربر شروع به تکمیل فرم کد یک‌بارمصرف مشاوره کرد.", href: "/" }
};

const catalog = Object.values(ANALYTICS_EVENTS);

export const analyticsEventGroups = Object.entries(groups).map(([group, label]) => ({
  label,
  events: catalog.filter((event) => guide[event].group === group
    && (event !== ANALYTICS_EVENTS.LANDING_DISCOUNT_BANNER_CLICKED || ORDER_DISCOUNT_PERCENT > 0))
}));

const pageFamilies = [ANALYTICS_EVENTS.PAGE_SCROLL, ANALYTICS_EVENTS.PAGE_ENGAGED, ANALYTICS_EVENTS.PAGE_TIME];

export function getAnalyticsEventGuide(event: AnalyticsEventFilter): EventGuide {
  const family = pageFamilies.find((name) => event.startsWith(`${name}_`));
  return guide[family ?? (event as AnalyticsCatalogEvent)] ?? {
    group: "archived", label: event, description: "این رویداد در گزارش‌های قبلی ثبت شده است."
  };
}
