"use client";

import { useMemo, useState } from "react";
import { Building2, ChevronRight } from "lucide-react";
import { ProviderSortBy, ProviderStatPoint } from "@/types";
import { useLanguage } from "@/components/layout/language-provider";
import { AllProvidersModal } from "@/components/statistics/all-providers-modal";

interface TopProvidersCardProps {
  providers: ProviderStatPoint[];
  currencySymbol: string;
}

export function TopProvidersCard({ providers, currencySymbol }: TopProvidersCardProps) {
  const { t } = useLanguage();
  const [sortBy, setSortBy] = useState<ProviderSortBy>("sessions");
  const [modalOpen, setModalOpen] = useState(false);

  const sortedProviders = useMemo(() => {
    const copy = [...providers];
    copy.sort((a: ProviderStatPoint, b: ProviderStatPoint) => {
      if (sortBy === "sessions") {
        if (b.sessionsCount !== a.sessionsCount) return b.sessionsCount - a.sessionsCount;
        return b.totalCost - a.totalCost;
      }
      if (sortBy === "energy") {
        if (b.totalEnergyKwh !== a.totalEnergyKwh) return b.totalEnergyKwh - a.totalEnergyKwh;
        return b.totalCost - a.totalCost;
      }
      if (b.totalCost !== a.totalCost) return b.totalCost - a.totalCost;
      return b.totalEnergyKwh - a.totalEnergyKwh;
    });
    return copy;
  }, [providers, sortBy]);

  const topThree = sortedProviders.slice(0, 3);

  const sortOptions: { key: ProviderSortBy; label: string }[] = [
    { key: "sessions", label: t("rankBySessions") },
    { key: "energy", label: t("rankByEnergy") },
    { key: "cost", label: t("rankByCost") },
  ];

  const getMetricValue = (p: ProviderStatPoint): number => {
    if (sortBy === "sessions") return p.sessionsCount;
    if (sortBy === "energy") return p.totalEnergyKwh;
    return p.totalCost;
  };

  const maxMetric = Math.max(1, ...sortedProviders.map((p: ProviderStatPoint) => getMetricValue(p)));

  return (
    <>
      <div className="bg-white dark:bg-neutral-900/40 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-neutral-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white font-outfit m-0">
                {t("topProvidersTitle")}
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t("topProvidersDesc")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Ranking Switcher */}
            <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-xl border border-neutral-200 dark:border-neutral-700/80">
              {sortOptions.map((opt: { key: ProviderSortBy; label: string }) => {
                const active = sortBy === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSortBy(opt.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer active:scale-[0.99] ${
                      active
                        ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-sm"
                        : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {sortedProviders.length > 0 && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 transition-all active:scale-[0.99] cursor-pointer whitespace-nowrap"
              >
                <span>{t("viewAllProviders")}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Provider Rows */}
        {topThree.length === 0 ? (
          <div className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
            {t("noProviderData")}
          </div>
        ) : (
          <div className="space-y-3">
            {topThree.map((provider: ProviderStatPoint, index: number) => {
              const barWidth = Math.max(4, Math.round((getMetricValue(provider) / maxMetric) * 100));
              return (
                <div
                  key={provider.providerName}
                  className="p-3.5 rounded-xl bg-neutral-100/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 shrink-0 rounded-lg font-outfit text-xs font-extrabold flex items-center justify-center ${
                          index === 0
                            ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950"
                            : "bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                        {provider.providerName}
                      </span>
                    </div>

                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 whitespace-nowrap font-outfit">
                      {provider.sessionsCount} {t("providerSessionsShort")}
                    </span>
                  </div>

                  {/* Proportional bar */}
                  <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                    <div
                      className="h-full bg-neutral-900 dark:bg-neutral-100 rounded-full transition-all duration-500"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  {/* Details Row */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                        {t("providerTotalCostCol")}
                      </span>
                      <span className="font-bold text-neutral-900 dark:text-white font-outfit">
                        {currencySymbol}
                        {provider.totalCost.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                        {t("providerTotalKwhCol")}
                      </span>
                      <span className="font-bold text-neutral-900 dark:text-white font-outfit">
                        {provider.totalEnergyKwh.toLocaleString()} kWh
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-semibold uppercase text-neutral-500 dark:text-neutral-400">
                        {t("providerAvgPriceCol")}
                      </span>
                      <span className="font-bold text-neutral-900 dark:text-white font-outfit">
                        {currencySymbol}
                        {provider.avgPricePerKwh.toFixed(2)} / kWh
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AllProvidersModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        providers={sortedProviders}
        sortBy={sortBy}
        onSortChange={setSortBy}
        currencySymbol={currencySymbol}
      />
    </>
  );
}
