"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Zap, LayoutDashboard, BarChart3, BatteryCharging, Compass, Receipt, TrendingUp, Settings, User as UserIcon, LogOut, LogIn } from "lucide-react";
import { useLanguage } from "./language-provider";
import { signOutAction } from "@/app/actions";

interface HeaderProps {
  user?: { id: string; username: string } | null;
}

export function Header({ user }: HeaderProps) {
  const pathname = usePathname();
  const { t } = useLanguage();

  const isAuthPage = pathname === "/signin" || pathname === "/signup";

  const navItems = [
    { href: "/", label: t("navDashboard"), icon: LayoutDashboard },
    { href: "/statistics", label: t("navStatistics"), icon: BarChart3 },
    { href: "/charging", label: t("navCharging"), icon: BatteryCharging },
    { href: "/journeys", label: t("navJourneys"), icon: Compass },
    { href: "/expenses", label: t("navExpenses"), icon: Receipt },
    { href: "/ice-comparison", label: t("navIceComparison"), icon: TrendingUp },
    { href: "/settings", label: t("navSettings"), icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-neutral-950/80 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-900 transition-colors duration-300">
      <div className="max-w-6xl xl:max-w-7xl mx-auto px-3 py-2 md:px-4 md:py-3 flex flex-wrap xl:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 md:gap-x-4">
        {/* Logo & Title */}
        <Link href="/" className="order-1 shrink-0 flex items-center gap-2 md:gap-3 group">
          <div className="w-8 h-8 md:w-10 md:h-10 shrink-0 rounded-lg md:rounded-xl bg-neutral-900 dark:bg-neutral-100 flex items-center justify-center text-white dark:text-neutral-950 shadow-md group-hover:scale-105 transition-transform">
            <Zap className="w-4 h-4 md:w-5 md:h-5 fill-current" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base md:text-xl font-extrabold text-neutral-900 dark:text-white tracking-tight font-outfit m-0 leading-none uppercase whitespace-nowrap">
              {t("appName")}
            </h1>
            <p className="text-[9px] md:text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold tracking-wider uppercase mt-0.5 md:mt-1 whitespace-nowrap">
              {t("appTagline")}
            </p>
          </div>
        </Link>

        {/* Navigation */}
        {!isAuthPage && user && (
          <div className="order-3 w-full xl:order-2 xl:w-auto xl:flex-1 min-w-0 overflow-x-auto pb-0.5 xl:pb-0">
            <nav className="flex w-max mx-auto items-center bg-neutral-100 dark:bg-neutral-900/80 p-0.5 md:p-1 rounded-xl border border-neutral-200 dark:border-neutral-800/80 h-9 md:h-10">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`h-full shrink-0 flex items-center justify-center gap-1.5 px-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer active:scale-[0.99] ${
                      isActive
                        ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-sm"
                        : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        {/* User / Auth Controls */}
        <div className="order-2 xl:order-3 shrink-0 flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <span
                title={user.username}
                className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-neutral-700 dark:text-neutral-300 px-3 h-9 md:h-10 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 max-w-[140px]"
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{user.username}</span>
              </span>

              <form action={signOutAction}>
                <button
                  type="submit"
                  title={t("signOut")}
                  aria-label={t("signOut")}
                  className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 h-9 md:h-10 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 transition-all cursor-pointer whitespace-nowrap active:scale-[0.99]"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t("signOut")}</span>
                </button>
              </form>
            </div>
          ) : (
            !isAuthPage && (
              <div className="flex items-center gap-2">
                <Link
                  href="/signin"
                  className="flex items-center justify-center gap-1.5 px-3 h-9 md:h-10 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-xl font-bold text-xs border border-neutral-200 dark:border-neutral-800 transition-all cursor-pointer whitespace-nowrap active:scale-[0.99]"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{t("signIn")}</span>
                </Link>
                <Link
                  href="/signup"
                  className="flex items-center justify-center gap-1.5 px-3 h-9 md:h-10 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 rounded-xl font-bold text-xs shadow-sm active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>{t("signUp")}</span>
                </Link>
              </div>
            )
          )}
        </div>
      </div>
    </header>
  );
}
