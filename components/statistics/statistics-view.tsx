"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Wallet,
  Zap,
  Tag,
  Gauge,
  Route,
  Loader2,
  BarChart3,
} from "lucide-react";
import {
  PeriodFilter,
  PeriodStatsResult,
  SeasonKey,
  StatsPeriodType,
} from "@/types";
import { useLanguage } from "@/components/layout/language-provider";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { AcDcRatioCard } from "@/components/dashboard/ac-dc-ratio-card";
import { TopProvidersCard } from "@/components/statistics/top-providers-card";

interface StatisticsViewProps {
  stats: PeriodStatsResult;
  currencySymbol: string;
}

export function StatisticsView({ stats, currencySymbol }: StatisticsViewProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const { filter, availableYears, availableMonths } = stats;
  const locale = language === "tr" ? "tr-TR" : "en-US";

  const now = new Date();
  const fallbackYear = availableYears[0] || now.getFullYear();
  const activeYear = filter.year || fallbackYear;
  const activeSeason: SeasonKey = filter.season || "SPRING";
  const activeMonth =
    filter.month ||
    (availableMonths.find((m: { year: number; month: number }) => m.year === activeYear)?.month ||
      now.getMonth() + 1);

  const navigateWithFilter = (next: PeriodFilter) => {
    const params = new URLSearchParams();
    params.set("period", next.type.toLowerCase());
    if (next.type === "YEAR" && next.year) {
      params.set("year", String(next.year));
    } else if (next.type === "SEASON") {
      params.set("year", String(next.year || activeYear));
      params.set("season", next.season || activeSeason);
    } else if (next.type === "MONTH") {
      params.set("year", String(next.year || activeYear));
      params.set("month", String(next.month || activeMonth));
    }

    startTransition(() => {
      router.replace(`/statistics?${params.toString()}`, { scroll: false });
    });
  };

  const periodTabs: { type: StatsPeriodType; label: string }[] = [
    { type: "ALL", label: t("periodAllTime") },
    { type: "YEAR", label: t("periodYear") },
    { type: "SEASON", label: t("periodSeason") },
    { type: "MONTH", label: t("periodMonth") },
  ];

  const seasonOptions: { key: SeasonKey; label: string; hint: string }[] = [
    { key: "SPRING", label: t("seasonSpring"), hint: t("seasonSpringMonths") },
    { key: "SUMMER", label: t("seasonSummer"), hint: t("seasonSummerMonths") },
    { key: "AUTUMN", label: t("seasonAutumn"), hint: t("seasonAutumnMonths") },
    { key: "WINTER", label: t("seasonWinter"), hint: t("seasonWinterMonthsHint") },
  ];

  const monthNames = Array.from({ length: 12 }, (_: unknown, idx: number) => ({
    value: idx + 1,
    label: new Date(2026, idx, 1).toLocaleDateString(locale, { month: "long" }),
  }));

  const distanceSubtitle =
    stats.distanceSource === "carryover"
      ? `${stats.distanceKm.toLocaleString()} ${t("statsDistanceDriven")} · ${t("statsDistanceCarryover")}`
      : stats.distanceSource === "within_period"
      ? `${stats.distanceKm.toLocaleString()} ${t("statsDistanceDriven")} · ${t("statsDistanceWithinPeriod")}`
      : t("statsDistanceInsufficient");

  const yearChoices =
    availableYears.length > 0 ? availableYears : [now.getFullYear()];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 flex items-center justify-center shadow-sm">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h2 className="text-2xl font-extrabold text-neutral-900 dark:text-white font-outfit tracking-tight m-0">
              {t("statisticsTitle")}
            </h2>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            {t("statisticsDesc")}
          </p>
        </div>

        {isPending && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          </div>
        )}
      </div>

      {/* Period Selector Card */}
      <section className="bg-white dark:bg-neutral-900/40 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Segmented Period Tabs */}
          <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800/80 p-1 rounded-xl border border-neutral-200 dark:border-neutral-700/80 overflow-x-auto">
            {periodTabs.map((tab: { type: StatsPeriodType; label: string }) => {
              const active = filter.type === tab.type;
              return (
                <button
                  key={tab.type}
                  type="button"
                  onClick={() =>
                    navigateWithFilter({
                      type: tab.type,
                      year: activeYear,
                      season: activeSeason,
                      month: activeMonth,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer active:scale-[0.99] ${
                    active
                      ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-sm"
                      : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Contextual Controls */}
          {filter.type !== "ALL" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
                <Calendar className="w-3.5 h-3.5" />
              </div>

              <select
                aria-label={t("periodYear")}
                value={activeYear}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  navigateWithFilter({
                    ...filter,
                    year: Number(e.target.value),
                    season: activeSeason,
                    month: activeMonth,
                  })
                }
                className="glass-input px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                {yearChoices.map((y: number) => (
                  <option key={y} value={y} className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">
                    {y}
                  </option>
                ))}
              </select>

              {filter.type === "MONTH" && (
                <select
                  aria-label={t("periodMonth")}
                  value={activeMonth}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    navigateWithFilter({
                      type: "MONTH",
                      year: activeYear,
                      month: Number(e.target.value),
                    })
                  }
                  className="glass-input px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {monthNames.map((m: { value: number; label: string }) => (
                    <option
                      key={m.value}
                      value={m.value}
                      className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                    >
                      {m.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Season Pills */}
        {filter.type === "SEASON" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
            {seasonOptions.map((s: { key: SeasonKey; label: string; hint: string }) => {
              const active = activeSeason === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() =>
                    navigateWithFilter({
                      type: "SEASON",
                      year: activeYear,
                      season: s.key,
                    })
                  }
                  className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer active:scale-[0.99] ${
                    active
                      ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-900 dark:border-neutral-100 shadow-sm"
                      : "bg-neutral-100/80 dark:bg-neutral-800/60 text-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200/80 dark:hover:bg-neutral-800"
                  }`}
                >
                  <span className="block text-xs font-bold font-outfit">{s.label}</span>
                  <span
                    className={`block text-[10px] font-medium mt-0.5 ${
                      active
                        ? "text-neutral-300 dark:text-neutral-600"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {s.key === "WINTER"
                      ? `${s.hint} ${activeYear}`
                      : s.hint}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Content */}
      {stats.totalSessions === 0 ? (
        <section className="bg-white dark:bg-neutral-900/40 p-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md text-center space-y-2">
          <p className="text-sm font-bold text-neutral-900 dark:text-white font-outfit">
            {t("statsNoDataPeriod")}
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t("statsNoDataPeriodDesc")}
          </p>
        </section>
      ) : (
        <div className={`space-y-6 transition-opacity ${isPending ? "opacity-60" : "opacity-100"}`}>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiCard
              title={t("statsTotalCost")}
              value={`${currencySymbol}${stats.totalChargingCost.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
              subtitle={`${stats.totalSessions} ${t("statsSessionsSubtitle")}`}
              icon={Wallet}
            />

            <KpiCard
              title={t("statsTotalEnergy")}
              value={`${stats.totalEnergyChargedKwh.toLocaleString()} kWh`}
              subtitle={`${stats.totalSessions} ${t("statsSessionsSubtitle")}`}
              icon={Zap}
            />

            <KpiCard
              title={t("statsAvgPricePerKwh")}
              value={`${currencySymbol}${stats.avgPricePerKwh.toFixed(2)}`}
              subtitle={t("statsPerKwhUnit")}
              icon={Tag}
            />

            <KpiCard
              title={t("statsAvgConsumption")}
              value={
                stats.distanceSource !== "insufficient"
                  ? `${stats.avgConsumptionKwh100km} kWh`
                  : "—"
              }
              subtitle={
                stats.distanceSource !== "insufficient"
                  ? `${t("per100km")} · ${stats.distanceKm.toLocaleString()} km`
                  : t("statsDistanceInsufficient")
              }
              icon={Gauge}
              badgeText={
                stats.distanceSource === "carryover"
                  ? t("statsDistanceCarryover")
                  : stats.distanceSource === "within_period"
                  ? t("statsDistanceWithinPeriod")
                  : undefined
              }
              badgeVariant={stats.distanceSource === "carryover" ? "emerald" : "neutral"}
            />

            <KpiCard
              title={t("statsCostPerKm")}
              value={
                stats.distanceSource !== "insufficient"
                  ? `${currencySymbol}${stats.costPerKm.toFixed(2)}`
                  : "—"
              }
              subtitle={
                stats.distanceSource !== "insufficient"
                  ? `${currencySymbol}${stats.costPer100km} ${t("per100kmValue")}`
                  : distanceSubtitle
              }
              icon={Route}
            />
          </div>

          {/* AC/DC Ratio & Top 3 Providers */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2">
              <AcDcRatioCard
                acSessionsCount={stats.acSessionsCount}
                dcSessionsCount={stats.dcSessionsCount}
                acEnergyChargedKwh={stats.acEnergyChargedKwh}
                dcEnergyChargedKwh={stats.dcEnergyChargedKwh}
                totalSessions={stats.totalSessions}
              />
            </div>

            <div className="lg:col-span-3">
              <TopProvidersCard
                providers={stats.providerStats}
                currencySymbol={currencySymbol}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
