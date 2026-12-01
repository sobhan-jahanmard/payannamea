"use client";

import {
  ClipboardList,
  ChartNoAxesCombined,
  Home,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  Megaphone,
  Phone,
  SearchCheck,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ANALYTICS_EVENTS } from "../../lib/analytics-events";
import { cn } from "../../lib/utils";
import { useAuth } from "../auth/AuthProvider";

export function TopNav() {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const auth = useAuth();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const user = mounted ? auth.user : null;
  const isAdmin = mounted && auth.isAdmin;
  const canFollowUp = mounted && auth.canFollowUp;
  const isCustomerPreview =
    pathname === "/status" &&
    searchParams?.get("customer_view") === "1" &&
    (user?.role === "admin" || user?.role === "operator");
  const isCustomer = isCustomerPreview || user?.role === "customer";
  const canUseCustomerPages = Boolean(user);
  const navItems = [
    { href: "/", label: "خانه", icon: Home, event: ANALYTICS_EVENTS.NAV_HOME_CLICKED },
    ...(!user || canUseCustomerPages
      ? [{ href: "/order", label: user && !isCustomer ? "ثبت سفارش برای مشتری" : "ثبت سفارش", icon: ClipboardList, event: ANALYTICS_EVENTS.NAV_ORDER_CLICKED }]
      : []),
    ...(canUseCustomerPages
      ? [{ href: "/orders", label: isAdmin ? "همه سفارش‌ها" : user && !isCustomer ? "سفارش‌های ثبت‌شده" : "سفارش‌های من", icon: ListOrdered, event: ANALYTICS_EVENTS.NAV_ORDERS_CLICKED }]
      : []),
    ...(!isCustomerPreview && canFollowUp
      ? [
          { href: "/follow-up", label: "پیگیری شماره", icon: SearchCheck, event: ANALYTICS_EVENTS.NAV_FOLLOW_UP_CLICKED },
          { href: "/follow-up/list", label: "لیست پیگیری‌ها", icon: ClipboardList, event: ANALYTICS_EVENTS.NAV_FOLLOW_UP_LIST_CLICKED },
        ]
      : []),
    ...(!isCustomerPreview && isAdmin
      ? [
          { href: "/admin", label: "مدیریت", icon: LayoutDashboard, event: ANALYTICS_EVENTS.NAV_ADMIN_CLICKED },
          { href: "/admin/users", label: "کاربران", icon: Users, event: ANALYTICS_EVENTS.NAV_ADMIN_USERS_CLICKED },
          { href: "/admin/analytics", label: "آمار بازدید", icon: ChartNoAxesCombined, event: ANALYTICS_EVENTS.NAV_ADMIN_ANALYTICS_CLICKED },
          { href: "/admin/advertising", label: "تبلیغات", icon: Megaphone, event: ANALYTICS_EVENTS.NAV_ADMIN_ADVERTISING_CLICKED },
        ]
      : []),
  ];

  return (
    <header className="relative z-40 border-b border-border bg-white/88 backdrop-blur-2xl sm:sticky sm:top-0">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3"
          data-analytics-event={ANALYTICS_EVENTS.NAV_BRAND_CLICKED}
        >
          <Image
            src="/images/daneshyar-logo.png"
            alt="لوگوی دانشیار"
            width={40}
            height={40}
            className="h-10 w-10 rounded-md object-contain"
          />
          <div>
            <p className="text-base font-semibold leading-5">دانشیار</p>
            <p className="text-xs text-muted-foreground">
              خدمات دانشگاهی
            </p>
          </div>
        </Link>
        <nav className="flex flex-wrap items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = (() => {
              if (item.href === "/") return pathname === "/";
              if (item.href === "/admin") return pathname === "/admin";
              // match exact or nested routes: /order and /order/123 but not /orders
              if (pathname === item.href) return true;
              if (pathname.startsWith(item.href + "/")) return true;
              // keep existing special-case: mark /status as active for Orders nav
              if (item.href === "/orders" && pathname.startsWith("/status"))
                return true;
              return false;
            })();
            return (
              <Link
                key={item.href}
                href={item.href}
                data-analytics-event={item.event}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium transition",
                  isActive
                    ? "border-primary bg-teal-50 text-teal-900"
                    : "border-border bg-white text-foreground hover:bg-muted",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          {user ? (
            <>
              <div
                className="inline-flex h-10 max-w-full items-center gap-2 rounded-md border border-border bg-muted px-3 text-sm"
                title={isCustomerPreview ? "پیش‌نمایش نمای مشتری" : !isCustomer ? `${user.full_name ?? "کارکنان"} - ${user.username ?? user.email ?? ""}` : user.phone ?? ""}
              >
                <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="ltr max-w-[220px] truncate text-left font-medium text-foreground">
                  {isCustomerPreview ? "پیش‌نمایش مشتری" : !isCustomer ? user.username ?? user.email : user.phone}
                </span>
              </div>
              <button
                type="button"
                onClick={auth.logout}
                data-analytics-event={ANALYTICS_EVENTS.NAV_LOGOUT_CLICKED}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-white px-3 text-sm font-medium text-foreground transition hover:bg-muted"
                title="خروج از حساب"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>خروج</span>
              </button>
            </>
          ) : (
            <Link
                href="/login"
                data-analytics-event={ANALYTICS_EVENTS.NAV_LOGIN_CLICKED}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium transition",
                  pathname.startsWith("/login")
                    ? "border-primary bg-teal-50 text-teal-900"
                    : "border-border bg-white text-foreground hover:bg-muted",
                )}
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>ورود</span>
              </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
