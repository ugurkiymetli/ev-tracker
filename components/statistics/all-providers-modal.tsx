"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Building2 } from "lucide-react";
import { ProviderSortBy, ProviderStatPoint } from "@/types";
import { useLanguage } from "@/components/layout/language-provider";

interface AllProvidersModalProps {
  open: boolean;
  onClose: () => void;
  providers: ProviderStatPoint[];
  sortBy: ProviderSortBy;
  onSortChange: (sortBy: ProviderSortBy) => void;
  currencySymbol: string;
}

export function AllProvidersModal({
  open,
  onClose,
  providers,
  sortBy,
  onSortChange,
  currencySymbol,
}: AllProvidersModalProps) {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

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

  const maxMetric = Math.max(1, ...providers.map((p: ProviderStatPoint) => getMetricValue(p)));

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="all-providers-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[85vh] flex flex-col bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden"
        onClick={(e: React.MouseEvent<HTMLDivElement>) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="all-providers-modal-title"
                className="text-base font-extrabold text-neutral-900 dark:text-white font-outfit m-0"
              >
                {t("allProvidersModalTitle")}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t("allProvidersModalDesc")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeModal")}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all active:scale-[0.99] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Ranking Switcher */}
        <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-neutral-50/70 dark:bg-neutral-900/60">
          <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
            {providers.length} {t("providerNameCol").toLowerCase()}
          </span>
          <div className="flex items-center bg-neutral-200/80 dark:bg-neutral-800 p-0.5 rounded-xl">
            {sortOptions.map((opt: { key: ProviderSortBy; label: string }) => {
              const active = sortBy === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onSortChange(opt.key)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer active:scale-[0.99] ${
                    active
                      ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-sm"
                      : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable List */}
        <div className="p-5 overflow-y-auto space-y-2.5 flex-1">
          {providers.map((provider: ProviderStatPoint, index: number) => {
            const barWidth = Math.max(4, Math.round((getMetricValue(provider) / maxMetric) * 100));
            return (
              <div
                key={provider.providerName}
                className="p-3.5 rounded-xl bg-neutral-100/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 shrink-0 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-outfit text-xs font-extrabold flex items-center justify-center">
                      {index + 1}
                    </span>
                    <span className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                      {provider.providerName}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300 whitespace-nowrap font-outfit">
                    {provider.sessionsCount} {t("providerSessionsShort")}
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                  <div
                    className="h-full bg-neutral-900 dark:bg-neutral-100 rounded-full transition-all duration-300"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-0.5">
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

        {/* Footer */}
        <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 font-bold text-xs transition-all active:scale-[0.99] cursor-pointer"
          >
            {t("closeModal")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
