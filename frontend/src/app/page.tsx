import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileText,
  Gauge,
  Presentation,
  PenLine,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";

import { Button } from "../components/ui/button";

import { FreeConsultationForm } from "../components/landing/FreeConsultationForm";
import { getServicePricing, type ServicePricing } from "../server/service-pricing";
import { ANALYTICS_EVENTS } from "../lib/analytics-events";
import { editingService } from "../lib/order-options";

export const dynamic = "force-dynamic";

const ORDER_DISCOUNT_PERCENT: number = 0;
const ORDER_DISCOUNT_LABEL = ORDER_DISCOUNT_PERCENT.toLocaleString("fa-IR");

const steps = [
  "ثبت دقیق مشخصات و فایل‌ها",
  "بررسی و تأیید سفارش توسط مدیر",
  "انجام کار و تحویل خروجی نهایی",
];

const features = [
  {
    icon: ClipboardList,
    title: "ثبت سفارش دقیق",
    body: "موضوع، دانشگاه، رشته، مرحله کار، منابع، شیوه‌نامه و فایل‌های لازم در یک فرم منظم دریافت می‌شود.",
  },
  {
    icon: Gauge,
    title: "بررسی پیش از شروع",
    body: "هر سفارش ابتدا توسط مدیر بررسی می‌شود و فقط پس از تأیید وارد مسیر انجام می‌شود.",
  },
  {
    icon: FileCheck2,
    title: "پیگیری و تحویل",
    body: "وضعیت سفارش، فایل‌های ثبت‌شده، یادداشت‌ها و خروجی نهایی همیشه از حساب کاربری قابل پیگیری است.",
  },
];

const services = [
  {
    analyticsKey: "bachelor_thesis",
    impressionEvent: ANALYTICS_EVENTS.LANDING_SERVICE_BACHELOR_THESIS_VIEWED,
    sampleFile: "bachelor-thesis.pdf",
    icon: FileText,
    title: "پایان‌نامه کارشناسی",
    body: "راهنمایی در انتخاب موضوع، تنظیم ساختار، گردآوری منابع، نگارش بخش‌ها و آماده‌سازی فایل نهایی مطابق خواسته دانشگاه.",
  },
  {
    analyticsKey: "master_thesis",
    impressionEvent: ANALYTICS_EVENTS.LANDING_SERVICE_MASTER_THESIS_VIEWED,
    sampleFile: "master-thesis.pdf",
    icon: FileText,
    title: "پایان‌نامه کارشناسی ارشد",
    body: "از انتخاب موضوع و پروپوزال تا نگارش فصل‌ها، تحلیل، و آماده‌سازی فایل نهایی طبق شیوه‌نامه دانشگاه.",
  },
  {
    analyticsKey: "proposal",
    impressionEvent: ANALYTICS_EVENTS.LANDING_SERVICE_PROPOSAL_VIEWED,
    sampleFile: "proposal.pdf",
    icon: ClipboardList,
    title: "پروپوزال پایان‌نامه",
    body: "تبدیل ایده اولیه به پروپوزال منظم شامل مسئله پژوهش، اهداف، پرسش‌ها، روش انجام و منابع اولیه.",
  },
  {
    analyticsKey: "research_assignment",
    impressionEvent: ANALYTICS_EVENTS.LANDING_SERVICE_RESEARCH_ASSIGNMENT_VIEWED,
    sampleFile: "research-assignment.pdf",
    icon: SearchCheck,
    title: "تحقیق دانشگاهی",
    body: "تهیه تحقیق کلاسی یا پژوهشی با ساختار منظم، منابع قابل بررسی، و نگارش متناسب با خواسته استاد.",
  },
  {
    analyticsKey: "presentation",
    impressionEvent: ANALYTICS_EVENTS.LANDING_SERVICE_PRESENTATION_VIEWED,
    sampleFile: "presentation.pdf",
    icon: Presentation,
    title: "ارائه و پاورپوینت",
    body: "طراحی اسلاید دفاع، ارائه کلاسی یا ارائه پژوهشی با متن منسجم، ساختار روشن و فایل قابل تحویل.",
  },
  {
    analyticsKey: editingService.order_type,
    impressionEvent: ANALYTICS_EVENTS.LANDING_SERVICE_EDITING_VIEWED,
    sampleFile: "editing.pdf",
    icon: PenLine,
    title: editingService.label,
    body: "اصلاح املا، نشانه‌گذاری و نثر متن موجود، با حفظ معنی و ساختار و تحویل Word قابل‌ویرایش و PDF.",
  },
];

const requiredInputs = [
  "موضوع، ایده اولیه یا توضیح کاری که نیاز دارید",
  "نام دانشگاه، رشته، مقطع و شیوه‌نامه یا قالب دانشگاه",
  "منابع، مقالات، فایل داده، پروپوزال یا هر فایل آماده‌ای که دارید",
  "مهلت تحویل، زبان سفارش، روش یا رویکرد موردنظر استاد",
  "توضیحات استاد، اصلاحات قبلی، یا نکته‌هایی که باید رعایت شود",
];

export default async function LandingPage() {
  let pricing: ServicePricing[] = [];
  try {
    pricing = await getServicePricing();
  } catch {
    // Keep samples and order registration available during database outages.
    console.error("Landing page service pricing could not be loaded.");
  }
  const pricingByType = new Map(pricing.map((item) => [item.order_type, item]));

  return (
    <main>
      {ORDER_DISCOUNT_PERCENT > 0 ? (
        <Link
          href="/order"
          className="flex min-h-12 items-center justify-center gap-2 bg-amber-300 px-4 py-2 text-center text-sm font-bold text-slate-950 transition hover:bg-amber-200 sm:text-base"
          data-analytics-event={ANALYTICS_EVENTS.LANDING_DISCOUNT_BANNER_CLICKED}
          data-analytics-discount={ORDER_DISCOUNT_PERCENT}
        >
          <span className="flex flex-wrap items-center justify-center gap-x-2">
            <span>تخفیف ویژه</span>
            <strong className="text-3xl font-black text-red-700 sm:text-4xl">
              {ORDER_DISCOUNT_LABEL}٪
            </strong>
            <span>روی تمام سفارش‌ها</span>
          </span>
        </Link>
      ) : null}
      <section className="relative min-h-[calc(100svh-64px)] overflow-hidden">
        <Image
          src="/images/thesis-hero.png"
          alt="میز کار دانشگاهی برای مدیریت سفارش خدمات پژوهشی"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-slate-950/35" />
        <div className="absolute inset-0 bg-gradient-to-l from-teal-950/95 via-slate-950/68 to-slate-900/28" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(245,158,11,0.22),transparent_30%)]" />
        <div className="relative mx-auto grid min-h-[calc(100svh-64px)] w-full max-w-7xl items-center gap-6 px-4 pb-24 pt-16 lg:grid-cols-[1.25fr_0.75fr] lg:px-8">
          <div className="max-w-2xl rounded-lg border border-white/25 bg-slate-950/72 p-5 text-white shadow-2xl shadow-slate-950/45 backdrop-blur-[32px] hero-text-shadow sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <Image
                src="/images/daneshyar-logo.png"
                alt="لوگوی دانشیار"
                width={56}
                height={56}
                className="h-14 w-14 rounded-lg bg-white/95 object-contain p-1"
              />
              <div>
                <p className="text-xl font-bold">دانشیار</p>
                <p className="text-sm text-slate-200">
                  همراه مسیر دانشگاهی شما
                </p>
              </div>
            </div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-md border border-amber-200/70 bg-amber-300 px-3 py-2 text-sm font-medium text-slate-950 shadow-sm">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              پایان‌نامه کارشناسی و ارشد، پروپوزال، تحقیق و ارائه
            </div>
            <h1 className="text-4xl font-semibold leading-tight tracking-normal sm:text-5xl lg:text-6xl">
              خدمات دانشگاهی از ایده تا تحویل
            </h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-slate-100 sm:text-lg">
              سفارش پژوهشی خود را با جزئیات ثبت کنید، مسیر انجام را شفاف ببینید
              و خروجی نهایی را در زمان توافق‌شده دریافت کنید.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                className="border-amber-300 bg-amber-300 text-slate-950 hover:bg-amber-200"
              >
                <Link
                  href="/order"
                  data-analytics-event={ANALYTICS_EVENTS.LANDING_ORDER_CTA_CLICKED}
                  data-analytics-location="hero"
                >
                  ثبت سفارش
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-white/70 bg-white/95 text-slate-950 hover:bg-white"
              >
                <Link
                  href="/orders"
                  data-analytics-event={ANALYTICS_EVENTS.LANDING_ORDERS_CTA_CLICKED}
                  data-analytics-location="hero"
                >
                  سفارش‌های من
                </Link>
              </Button>
            </div>
          </div>
          <FreeConsultationForm />
        </div>
      </section>

      <section aria-labelledby="samples-heading" className="relative z-10 mx-auto -mt-28 w-full max-w-7xl px-4 pb-10 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-2xl border border-slate-700/60 bg-[#101f28] shadow-2xl shadow-slate-950/20">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_100%_0%,rgba(45,212,191,0.14),transparent_55%)]" />
          <div className="px-5 py-7 text-slate-100 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-200/10 text-amber-200">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium text-teal-200">نمونه‌کارهای واقعی</p>
                <h2 id="samples-heading" className="mt-2 text-xl font-semibold sm:text-2xl">نمونه‌کارها و تعرفه خدمات</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                  پیش‌نمایش PDF از ۲۰٪ ابتدایی خروجی را ببینید. تعداد صفحات یا اسلایدهای نمونه به بالا گرد می‌شود.
                </p>
              </div>
            </div>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {services.map((service) => {
                const Icon = service.icon;
                const rate = pricingByType.get(service.analyticsKey);
                const unitLabel = rate?.unit === "slide" ? "اسلاید" : "صفحه";
                return (
                  <article key={service.analyticsKey} className="group row-span-2 grid grid-rows-subgrid gap-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.035] shadow-lg shadow-black/10 transition duration-300 hover:border-teal-200/35 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-black/20">
                    <div className="flex flex-col p-4 pb-5">
                      <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-teal-200/15 bg-teal-200/[0.07] text-teal-200 transition-colors group-hover:border-teal-200/30 group-hover:bg-teal-200/10">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="mb-4 text-sm font-semibold leading-7 text-slate-100 lg:min-h-14">{service.title}</h3>
                      <Button
                        asChild
                        variant="outline"
                        className="mt-auto min-h-11 w-full gap-2 border-white/20 bg-white/[0.03] px-2 text-xs font-medium text-slate-200 hover:border-teal-200/40 hover:bg-teal-200/10 hover:text-teal-100 focus-visible:ring-teal-200"
                      >
                        <a
                          href={`/sample/${service.sampleFile}`}
                          download
                          data-analytics-event={ANALYTICS_EVENTS.LANDING_SAMPLE_DOWNLOAD_CLICKED}
                          data-analytics-label={service.analyticsKey}
                          data-analytics-location="sample_download"
                        >
                          دانلود نمونه PDF
                          <span className="sr-only"> {service.title}</span>
                          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </a>
                      </Button>
                    </div>
                    <div className="border-t border-white/10 bg-slate-950/20 p-4 pt-5" aria-label={`تعرفه ${service.title}`}>
                      {rate ? (
                        <>
                          <p className="text-xs font-medium text-slate-300">تعرفه هر {unitLabel}</p>
                          <p className="mt-3 flex flex-col items-start gap-2 text-[1.625rem] font-bold leading-none tracking-tight text-amber-200 tabular-nums">
                            <span>{rate.price_per_unit_toman.toLocaleString("fa-IR")}</span>
                            <span className="text-xs font-normal tracking-normal text-slate-400">تومان</span>
                          </p>
                          <div className="mt-5 rounded-lg border border-teal-200/10 bg-teal-200/[0.045] px-3 py-3">
                            <p className="flex flex-wrap items-center justify-between gap-1 text-[11px] leading-6 text-slate-300">
                              <span>هزینه تقریبی</span>
                              <span className="whitespace-nowrap text-teal-200">{rate.estimate_quantity.toLocaleString("fa-IR")} {unitLabel}</span>
                            </p>
                            <p className="mt-2 flex flex-col items-start gap-1 text-lg font-semibold leading-7 text-slate-100 tabular-nums">
                              <span>{(rate.price_per_unit_toman * rate.estimate_quantity).toLocaleString("fa-IR")}</span>
                              <span className="text-[11px] font-normal text-slate-400">تومان</span>
                            </p>
                          </div>
                        </>
                      ) : (
                        <p className="text-sm leading-7 text-slate-300">تعرفه در حال حاضر در دسترس نیست.</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto grid w-full max-w-7xl gap-4 px-4 pb-10 lg:px-8">
        <div className="tool-surface grid gap-4 p-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <div
              key={step}
              className="flex items-start gap-3 rounded-md bg-white p-4"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal-50 text-sm font-bold text-teal-800">
                {index + 1}
              </span>
              <p className="text-sm font-medium leading-7">{step}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-5 px-4 pb-16 lg:px-8">
        <div>
          <p className="mb-2 text-sm font-bold text-primary">خدمات دانشیار</p>
          <h2 className="text-2xl font-semibold tracking-tight">چه کارهایی انجام می‌شود؟</h2>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
            این سامانه برای سفارش‌های دانشگاهی طراحی شده است؛ از کارهای پژوهشی
            بلندمدت تا تحقیق و ارائه کلاسی. قبل از شروع، سفارش توسط مدیر بررسی
            می‌شود تا محدوده کار، فایل‌های لازم و زمان تحویل روشن باشد.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.title}
                className="tool-surface p-5"
                data-analytics-impression={service.impressionEvent}
                data-analytics-label={service.analyticsKey}
              >
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-teal-50 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold">{service.title}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {service.body}
                </p>
              </article>
            );
          })}
        </div>

        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">روند کار شفاف است</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              از ثبت اولیه تا تأیید مدیر و تحویل خروجی، همه چیز در حساب کاربری
              شما قابل مشاهده است.
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="tool-surface p-5">
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-teal-50 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {feature.body}
                </p>
              </article>
            );
          })}
        </div>
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          سفارش پس از تأیید مدیر وارد مرحله انجام می‌شود و فایل نهایی پس از
          بازبینی در همین سامانه قرار می‌گیرد.
        </div>

        <section className="tool-surface grid gap-5 p-5 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <h2 className="text-xl font-semibold">
              برای ثبت سفارش چه چیزهایی لازم است؟
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              هرچه اطلاعات اولیه دقیق‌تر باشد، بررسی مدیر سریع‌تر انجام می‌شود و
              سفارش با ابهام کمتری شروع می‌شود.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {requiredInputs.map((item) => (
              <div
                key={item}
                className="flex items-start gap-2 rounded-md border border-border bg-white p-3 text-sm leading-7"
              >
                <CheckCircle2
                  className="mt-1 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
