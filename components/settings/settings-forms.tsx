"use client";

import { useEffect, useState } from "react";
import {
  Sliders,
  Car,
  Globe,
  DollarSign,
  CheckCircle2,
  Trash2,
  Zap,
  Search,
  Sun,
  Moon,
  Database,
  FileJson,
  FileSpreadsheet,
  AlertTriangle,
  X,
  Pencil,
} from "lucide-react";
import {
  updateSettingsAction,
  deleteAllDataAction,
  softDeleteProviderAction,
} from "@/app/actions";
import { useLanguage } from "@/components/layout/language-provider";
import { useTheme } from "@/components/layout/theme-provider";
import { useToast } from "@/components/ui/toast";
import { EV_CATALOG } from "@/server/data/vehicles-catalog";
import { Vehicle, Settings } from "@/types";

interface ProviderSimple {
  id: string;
  name: string;
  type: string;
}

interface ExportCounts {
  vehiclesCount: number;
  sessionsCount: number;
  journeysCount: number;
  expensesCount: number;
  tripsCount: number;
}

interface SettingsFormsProps {
  vehicle: Vehicle;
  settings: Settings;
  sessionsCount: number;
  exportCounts?: ExportCounts;
  providers?: ProviderSimple[];
}

export function SettingsForms({
  vehicle,
  settings,
  sessionsCount,
  exportCounts,
  providers = [],
}: SettingsFormsProps) {
  const { t, language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [savingApp, setSavingApp] = useState(false);
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [exportingFormat, setExportingFormat] = useState<"json" | "xlsx" | null>(null);

  const deleteKeyword = t("deleteConfirmKeyword");
  const upperLocale = language === "tr" ? "tr-TR" : "en-US";
  const isDeleteConfirmed =
    deleteConfirmText.trim().toLocaleUpperCase(upperLocale) ===
    deleteKeyword.toLocaleUpperCase(upperLocale);

  useEffect(() => {
    if (!deleteModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) {
        setDeleteModalOpen(false);
        setDeleteConfirmText("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteModalOpen, deleting]);
  const hasVehicle = Boolean(vehicle.make?.trim() && vehicle.model?.trim());
  const [editingSpecs, setEditingSpecs] = useState<boolean>(!hasVehicle);
  const initialMake =
    EV_CATALOG.find(
      (b: { name: string; models: string[] }) =>
        b.name.toLowerCase() === (vehicle.make || "").toLowerCase()
    )?.name || EV_CATALOG[0].name;
  const [selectedMake, setSelectedMake] = useState<string>(initialMake);
  const [selectedModel, setSelectedModel] = useState<string>(
    vehicle.model || EV_CATALOG[0].models[0]
  );

  const currentBrandObj = EV_CATALOG.find(
    (b: { name: string; models: string[] }) => b.name === selectedMake
  );
  const availableModels = currentBrandObj ? currentBrandObj.models : [];
  const modelOptions = availableModels.includes(selectedModel)
    ? availableModels
    : selectedModel
      ? [selectedModel, ...availableModels]
      : availableModels;

  const [providerSearch, setProviderSearch] = useState("");
  const [providerList, setProviderList] = useState<ProviderSimple[]>(providers);

  const filteredProviders = providerList.filter((p) =>
    p.name.toLowerCase().includes(providerSearch.toLowerCase().trim())
  );

  const handleAppSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingApp(true);
    try {
      const formData = new FormData(e.currentTarget);
      const newLang = formData.get("language") as "en" | "tr";
      if (newLang && (newLang === "en" || newLang === "tr")) {
        setLanguage(newLang);
      }
      await updateSettingsAction(formData);
      toast({
        title: t("appSettingsSavedTitle"),
        description: t("appSettingsSavedDesc"),
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: t("errorTitle"),
        description: err.message || t("errSaveApp"),
        variant: "error",
      });
    } finally {
      setSavingApp(false);
    }
  };

  const handleVehicleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingVehicle(true);
    try {
      const formData = new FormData(e.currentTarget);
      await updateSettingsAction(formData);
      if (editingSpecs && selectedMake && selectedModel) {
        setEditingSpecs(false);
      }
      toast({
        title: t("vehicleProfileSavedTitle"),
        description: t("vehicleProfileSavedDesc"),
        variant: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("errSaveVehicle");
      toast({
        title: t("errorTitle"),
        description: message,
        variant: "error",
      });
    } finally {
      setSavingVehicle(false);
    }
  };

  const openDeleteModal = () => {
    setDeleteConfirmText("");
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteModalOpen(false);
    setDeleteConfirmText("");
  };

  const handleDeleteAll = async () => {
    if (!isDeleteConfirmed) return;
    setDeleting(true);
    try {
      await deleteAllDataAction();
      setDeleteModalOpen(false);
      setDeleteConfirmText("");
      toast({
        title: t("dataDeletedTitle"),
        description: t("dataDeletedDesc"),
        variant: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("errDeleteData");
      toast({
        title: t("errorTitle"),
        description: message,
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportData = async (format: "json" | "xlsx") => {
    setExportingFormat(format);
    try {
      const response = await fetch(`/api/export?format=${format}`, {
        method: "GET",
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(t("exportErrorDesc"));
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/);
      const fallbackDate = new Date().toISOString().split("T")[0];
      const filename = filenameMatch?.[1] || `ev-tracker-backup-${fallbackDate}.${format}`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast({
        title: t("exportSuccessTitle"),
        description: t("exportSuccessDesc"),
        variant: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("exportErrorDesc");
      toast({
        title: t("errorTitle"),
        description: message,
        variant: "error",
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleSoftDeleteProvider = async (providerId: string, name: string) => {
    if (!confirm(t("confirmRemoveProvider"))) return;
    try {
      await softDeleteProviderAction(providerId);
      setProviderList((prev) => prev.filter((p) => p.id !== providerId));
      toast({
        title: t("providerRemovedTitle"),
        description: `${name} ${t("providerRemovedDesc")}`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: t("errorTitle"),
        description: t("errRemoveProvider"),
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-neutral-900 dark:text-white font-outfit tracking-tight">
          {t("settingsTitle")}
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          {t("settingsDesc")}
        </p>
      </div>

      {/* 1. App Settings Panel (Theme, Language & Currency Symbol) */}
      <section className="bg-white dark:bg-neutral-900/40 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md space-y-6">
        <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-200 dark:border-neutral-800">
          <Sliders className="w-5 h-5 text-neutral-900 dark:text-neutral-100" />
          <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 font-outfit m-0">
            {t("appSettingsPanel")}
          </h3>
        </div>

        <form onSubmit={handleAppSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                {theme === "dark" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span>{t("themeSelection")}</span>
              </label>
              <select
                name="theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as "dark" | "light")}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white transition-all cursor-pointer"
              >
                <option value="dark">{t("themeDark")}</option>
                <option value="light">{t("themeLight")}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>{t("languageSelection")}</span>
              </label>
              <select
                name="language"
                defaultValue={settings.language || "en"}
                onChange={(e) => {
                  const newLang = e.target.value as "en" | "tr";
                  if (newLang === "en" || newLang === "tr") {
                    setLanguage(newLang);
                  }
                }}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white transition-all cursor-pointer"
              >
                <option value="en">English (US / UK) 🇬🇧</option>
                <option value="tr">Türkçe (TR) 🇹🇷</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5" />
                <span>{t("currencySymbol")}</span>
              </label>
              <select
                name="currencySymbol"
                defaultValue={settings.currencySymbol || "$"}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white transition-all cursor-pointer"
              >
                <option value="$">USD ($) — US Dollar</option>
                <option value="€">EUR (€) — Euro</option>
                <option value="₺">TRY (₺) — Türk Lirası</option>
                <option value="£">GBP (£) — British Pound</option>
                <option value="C$">CAD ($) — Canadian Dollar</option>
                <option value="A$">AUD ($) — Australian Dollar</option>
                <option value="¥">JPY / CNY (¥) — Yen / Yuan</option>
                <option value="CHF">CHF (Fr) — Swiss Franc</option>
                <option value="kr">SEK / NOK / DKK (kr) — Krona</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              disabled={savingApp}
              className="py-2.5 px-5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 rounded-xl font-bold text-xs shadow-md hover:shadow-lg active:scale-[0.99] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingApp ? t("saving") : t("saveAppSettings")}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Car Settings Panel (Vehicle Profile) */}
      <section className="bg-white dark:bg-neutral-900/40 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
              <Car className="w-4.5 h-4.5 text-neutral-900 dark:text-neutral-100" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 font-outfit m-0">
                {t("activeProfilePanel")}
              </h3>
              {hasVehicle && (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                  {vehicle.year ? `${vehicle.year} · ` : ""}
                  {vehicle.make} {vehicle.model}
                </p>
              )}
            </div>
          </div>

          {hasVehicle && (
            <button
              type="button"
              onClick={() => setEditingSpecs((prev: boolean) => !prev)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white bg-neutral-100/80 hover:bg-neutral-200/80 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 transition-all active:scale-[0.99] flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {editingSpecs ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>{t("doneEditingVehicle")}</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t("changeVehicle")}</span>
                </>
              )}
            </button>
          )}
        </div>

        <form onSubmit={handleVehicleSubmit} className="space-y-4">
          {(!hasVehicle || editingSpecs) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 animate-fade-in">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                  {t("vehicleMake")}
                </label>
                <select
                  name="vehicleMake"
                  value={selectedMake}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                    const newMake = e.target.value;
                    setSelectedMake(newMake);
                    const bObj = EV_CATALOG.find(
                      (b: { name: string; models: string[] }) => b.name === newMake
                    );
                    if (bObj && bObj.models.length > 0) {
                      setSelectedModel(bObj.models[0]);
                    }
                  }}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
                >
                  {EV_CATALOG.map((b: { name: string; models: string[] }) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                  {t("vehicleModel")}
                </label>
                <select
                  name="vehicleModel"
                  value={selectedModel}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                    setSelectedModel(e.target.value)
                  }
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
                >
                  {modelOptions.map((m: string) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                  {t("vehicleYear")}
                </label>
                <input
                  type="number"
                  name="vehicleYear"
                  defaultValue={vehicle.year || 2024}
                  required
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                {t("vehicleName")}
              </label>
              <input
                type="text"
                name="vehicleName"
                defaultValue={vehicle.name}
                required
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                {t("batteryCapacity")}
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  name="batteryCapacityKwh"
                  defaultValue={vehicle.batteryCapacityKwh}
                  required
                  className="glass-input w-full px-3.5 pr-12 py-2.5 rounded-xl text-sm font-medium tabular-nums"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-neutral-400 dark:text-neutral-500">
                  kWh
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                {t("initialOdometer")}
              </label>
              <div className="relative">
                <input
                  type="number"
                  name="initialOdometerKm"
                  defaultValue={vehicle.initialOdometerKm}
                  required
                  className="glass-input w-full px-3.5 pr-10 py-2.5 rounded-xl text-sm font-medium tabular-nums"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-neutral-400 dark:text-neutral-500">
                  km
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                {t("currentOdometer")}
              </label>
              <div className="relative">
                <input
                  type="number"
                  name="currentOdometerKm"
                  defaultValue={vehicle.currentOdometerKm}
                  required
                  className="glass-input w-full px-3.5 pr-10 py-2.5 rounded-xl text-sm font-medium tabular-nums"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-neutral-400 dark:text-neutral-500">
                  km
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              disabled={savingVehicle}
              className="py-2.5 px-5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 rounded-xl font-bold text-xs shadow-md hover:shadow-lg active:scale-[0.99] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingVehicle ? t("saving") : t("saveVehicleProfile")}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Charging Providers Admin & Soft Delete Panel */}
      <section className="bg-white dark:bg-neutral-900/40 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-neutral-900 dark:text-neutral-100" />
            <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 font-outfit m-0">
              {t("chargingNetworksAndProviders")} ({providerList.length})
            </h3>
          </div>
        </div>

        <div className="relative">
          <input
            type="text"
            placeholder={t("searchProvider")}
            value={providerSearch}
            onChange={(e) => setProviderSearch(e.target.value)}
            className="glass-input w-full pl-9 px-3.5 py-2 rounded-xl text-xs font-medium"
          />
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
        </div>

        <div className="max-h-56 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl">
          {filteredProviders.length > 0 ? (
            filteredProviders.map((prov) => (
              <div
                key={prov.id}
                className="p-3 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-neutral-900 dark:text-white">
                    {prov.name}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 font-medium">
                    {prov.type}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSoftDeleteProvider(prov.id, prov.name)}
                  className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-500/10 rounded-lg transition-all cursor-pointer"
                  title={t("removeProvider")}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          ) : (
            <div className="p-4 text-center text-xs text-neutral-400 italic">
              {t("noMatchingProviders")}
            </div>
          )}
        </div>
      </section>

      {/* 4. Data Management & Backup Panel */}
      <section className="bg-white dark:bg-neutral-900/40 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md space-y-5">
        <div className="flex items-start gap-2.5 pb-3 border-b border-neutral-200 dark:border-neutral-800">
          <Database className="w-5 h-5 text-neutral-900 dark:text-neutral-100 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 font-outfit m-0">
              {t("dataManagementTitle")}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              {t("dataManagementDesc")}
            </p>
          </div>
        </div>

        {/* Row 1: Export & Backup */}
        <div className="space-y-4">
          {exportCounts && (
            <div className="flex flex-wrap gap-2">
              {[
                { label: t("exportCountVehicles"), value: exportCounts.vehiclesCount },
                { label: t("exportCountSessions"), value: exportCounts.sessionsCount },
                { label: t("exportCountJourneys"), value: exportCounts.journeysCount },
                { label: t("exportCountExpenses"), value: exportCounts.expensesCount },
                { label: t("exportCountTrips"), value: exportCounts.tripsCount },
              ].map((item: { label: string; value: number }) => (
                <div
                  key={item.label}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-100/80 text-neutral-800 border border-neutral-200 dark:bg-neutral-800/60 dark:text-neutral-200 dark:border-neutral-800 flex items-center gap-1.5"
                >
                  <span className="font-bold font-outfit text-neutral-900 dark:text-white">
                    {item.value}
                  </span>
                  <span className="text-neutral-500 dark:text-neutral-400">{item.label}</span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => handleExportData("json")}
                className="w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 rounded-xl font-bold text-xs shadow-md hover:shadow-lg active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <FileJson className="w-4 h-4" />
                <span>
                  {exportingFormat === "json" ? t("exportingData") : t("exportJsonBtn")}
                </span>
              </button>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 text-center">
                {t("exportJsonHint")}
              </p>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => handleExportData("xlsx")}
                className="w-full py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-xl font-semibold text-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>
                  {exportingFormat === "xlsx" ? t("exportingData") : t("exportExcelBtn")}
                </span>
              </button>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 text-center">
                {t("exportExcelHint")}
              </p>
            </div>
          </div>
        </div>

        {/* Row 2: Delete All Data */}
        <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 font-outfit flex items-center gap-1.5 m-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{t("deleteAllData")}</span>
            </h4>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t("deleteAllDataDesc")} ({sessionsCount} {t("sessionsCount")} {t("logged")})
            </p>
          </div>

          <button
            type="button"
            disabled={deleting}
            onClick={openDeleteModal}
            className="py-2.5 px-4 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 rounded-xl font-bold text-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>{deleting ? t("deletingData") : t("deleteAllData")}</span>
          </button>
        </div>
      </section>

      {/* Delete All Data Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          onClick={closeDeleteModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-modal-title"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl p-6 space-y-5"
            onClick={(e: React.MouseEvent<HTMLDivElement>) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3
                  id="delete-confirm-modal-title"
                  className="text-base font-bold text-neutral-900 dark:text-white font-outfit m-0"
                >
                  {t("deleteConfirmModalTitle")}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50"
                aria-label={t("cancel")}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {t("deleteConfirmModalDesc")}
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="delete-confirm-input"
                className="block text-xs font-bold text-neutral-700 dark:text-neutral-300"
              >
                {t("deleteConfirmInputLabel").replace("{keyword}", deleteKeyword)}
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                value={deleteConfirmText}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setDeleteConfirmText(e.target.value)
                }
                placeholder={deleteKeyword}
                autoFocus
                disabled={deleting}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-xl font-semibold text-xs transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleDeleteAll}
                disabled={!isDeleteConfirmed || deleting}
                className="py-2.5 px-4 bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600 text-white rounded-xl font-bold text-xs shadow-sm transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                <span>{deleting ? t("deletingData") : t("deleteConfirmButton")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
