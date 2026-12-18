"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Plus, Pencil, X, BatteryCharging, Zap, Clock, Gauge, ChevronDown, Info, RotateCcw } from "lucide-react";
import { createChargingSessionAction, updateChargingSessionAction } from "@/app/actions";
import { useLanguage } from "@/components/layout/language-provider";
import { useToast } from "@/components/ui/toast";
import { ProviderAutocomplete } from "@/components/ui/provider-autocomplete";
import { ChargingSession } from "@/types";

interface ChargingProviderSimple {
  id: string;
  name: string;
  stationCount?: number;
}

interface ChargingSessionDialogProps {
  session?: ChargingSession;
  providers?: ChargingProviderSimple[];
  userTopProviderIds?: string[];
  defaultOpen?: boolean;
  lastSession?: ChargingSession | null;
  recentNotes?: string[];
}

export function ChargingSessionDialog({
  session,
  providers = [],
  userTopProviderIds = [],
  defaultOpen = false,
  lastSession = null,
  recentNotes = [],
}: ChargingSessionDialogProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const { t } = useLanguage();
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isEdit = Boolean(session);

  // Form State for dynamic calculation & AC/DC selection
  const [chargingType, setChargingType] = useState<"AC" | "DC">(
    session?.chargingType === "DC" ? "DC" : "AC"
  );
  const [costMode, setCostMode] = useState<"TOTAL" | "PER_KWH">("TOTAL");
  const hasOptionalData = Boolean(
    session?.odometerKm ||
      session?.durationMinutes ||
      session?.notes ||
      session?.startBatteryPct ||
      session?.endBatteryPct
  );
  const [showOptional, setShowOptional] = useState(true);
  const [showOdometerTooltip, setShowOdometerTooltip] = useState(false);

  // Refs for mobile keyboard focus chaining
  const energyRef = useRef<HTMLInputElement>(null);
  const costRef = useRef<HTMLInputElement>(null);
  const pricePerKwhRef = useRef<HTMLInputElement>(null);
  const odometerRef = useRef<HTMLInputElement>(null);
  const startBatteryRef = useRef<HTMLInputElement>(null);
  const endBatteryRef = useRef<HTMLInputElement>(null);
  const durationRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLInputElement>(null);

  const focusNext = (ref: React.RefObject<HTMLInputElement | null>) => {
    ref.current?.focus();
  };

  const scrollToField = (e: React.FocusEvent<HTMLInputElement>) => {
    // Give the keyboard time to appear before scrolling
    setTimeout(() => {
      e.target.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  };

  const [energyVal, setEnergyVal] = useState<string>(
    session?.energyChargedKwh ? String(session.energyChargedKwh) : ""
  );
  const [costVal, setCostVal] = useState<string>(
    session?.cost ? String(session.cost) : ""
  );
  const [pricePerKwhVal, setPricePerKwhVal] = useState<string>(
    session?.pricePerKwh ? String(session.pricePerKwh) : ""
  );
  const [durationMins, setDurationMins] = useState<string>(
    session?.durationMinutes ? String(session.durationMinutes) : ""
  );
  const [startBatteryVal, setStartBatteryVal] = useState<string>(
    session?.startBatteryPct !== undefined && session?.startBatteryPct !== null
      ? String(session.startBatteryPct)
      : ""
  );
  const [endBatteryVal, setEndBatteryVal] = useState<string>(
    session?.endBatteryPct !== undefined && session?.endBatteryPct !== null
      ? String(session.endBatteryPct)
      : ""
  );
  const [providerNameVal, setProviderNameVal] = useState<string>(
    session?.provider?.name || session?.location || ""
  );
  const [odometerVal, setOdometerVal] = useState<string>(
    session?.odometerKm !== undefined && session?.odometerKm !== null
      ? String(session.odometerKm)
      : ""
  );
  const [notesVal, setNotesVal] = useState<string>(session?.notes || "");

  const handleRepeatLastSession = () => {
    if (!lastSession) return;
    setChargingType(lastSession.chargingType === "DC" ? "DC" : "AC");
    setEnergyVal(lastSession.energyChargedKwh ? String(lastSession.energyChargedKwh) : "");
    setCostMode("TOTAL");
    setCostVal(lastSession.cost ? String(lastSession.cost) : "");
    setPricePerKwhVal(lastSession.pricePerKwh ? String(lastSession.pricePerKwh) : "");
    setProviderNameVal(lastSession.provider?.name || lastSession.location || "");
    setDurationMins(lastSession.durationMinutes ? String(lastSession.durationMinutes) : "");
    // Intentionally clear odometer & battery % and keep date as today; leave notes untouched
    setOdometerVal("");
    setStartBatteryVal("");
    setEndBatteryVal("");
    toast({
      title: t("repeatLastSessionApplied"),
      description: t("repeatLastSessionAppliedDesc"),
      variant: "success",
    });
  };

  // Helper numeric parsers supporting comma (,) and period (.)
  const parseNum = (str: string) => {
    if (!str) return 0;
    const normalized = str.replace(",", ".");
    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? 0 : parsed;
  };

  const energyNum = parseNum(energyVal);
  const costNum = parseNum(costVal);
  const pricePerKwhNum = parseNum(pricePerKwhVal);
  const durationNum = parseNum(durationMins);

  // Calculated values
  const computedPricePerKwh =
    costMode === "TOTAL" && energyNum > 0 && costNum > 0
      ? (costNum / energyNum).toFixed(3)
      : pricePerKwhVal;

  const computedTotalCost =
    costMode === "PER_KWH" && energyNum > 0 && pricePerKwhNum > 0
      ? (energyNum * pricePerKwhNum).toFixed(2)
      : costVal;

  const avgPowerKw =
    energyNum > 0 && durationNum > 0
      ? (energyNum / (durationNum / 60)).toFixed(1)
      : null;

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    // Validation for battery percentage pairing
    const hasStart = startBatteryVal.trim() !== "";
    const hasEnd = endBatteryVal.trim() !== "";

    if ((hasStart && !hasEnd) || (!hasStart && hasEnd)) {
      toast({
        title: t("errorTitle"),
        description: t("errBatteryBothRequired"),
        variant: "error",
      });
      setLoading(false);
      return;
    }

    if (hasStart && hasEnd) {
      const startNum = parseNum(startBatteryVal);
      const endNum = parseNum(endBatteryVal);

      if (startNum < 0 || startNum > 100 || endNum < 0 || endNum > 100) {
        toast({
          title: t("errorTitle"),
          description: t("errBatteryInvalidRange"),
          variant: "error",
        });
        setLoading(false);
        return;
      }

      if (endNum < startNum) {
        toast({
          title: t("errorTitle"),
          description: t("errEndBatteryLowerThanStart"),
          variant: "error",
        });
        setLoading(false);
        return;
      }
    }

    try {
      const formData = new FormData(e.currentTarget);

      // Normalize decimal separators for energy and cost
      const rawEnergy = String(formData.get("energyChargedKwh") || "").replace(",", ".");
      formData.set("energyChargedKwh", rawEnergy);

      let finalCost = costVal;
      if (costMode === "PER_KWH" && energyNum > 0 && pricePerKwhNum > 0) {
        finalCost = (energyNum * pricePerKwhNum).toFixed(2);
      }
      formData.set("cost", finalCost.replace(",", "."));
      formData.set("chargingType", chargingType);

      if (isEdit) {
        await updateChargingSessionAction(formData);
      } else {
        await createChargingSessionAction(formData);
      }

      setOpen(false);
      toast({
        title: isEdit ? t("sessionUpdatedTitle") : t("sessionSavedTitle"),
        description: isEdit
          ? t("sessionUpdatedDesc")
          : t("sessionSavedDesc"),
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: t("sessionSaveErrorTitle"),
        description: err.message || t("sessionSaveErrorDesc"),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const todayStr = new Date().toISOString().split("T")[0];
  const initialDateStr = session?.date
    ? new Date(session.date).toISOString().split("T")[0]
    : todayStr;

  return (
    <>
      {isEdit ? (
        <button
          onClick={() => setOpen(true)}
          title={t("editSession")}
          className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all cursor-pointer"
        >
          <Pencil className="w-4 h-4" />
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 rounded-xl font-bold text-xs shadow-md hover:shadow-lg active:scale-[0.99] transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t("logSession")}</span>
        </button>
      )}

      {open && mounted && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-start sm:justify-end bg-neutral-900/60 dark:bg-black/80 backdrop-blur-sm transition-opacity font-sans overscroll-contain"
          aria-labelledby="drawer-title"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full sm:w-[540px] max-h-[85vh] sm:max-h-none sm:h-[100dvh] overflow-y-auto text-left bg-white dark:bg-neutral-900 rounded-t-[28px] sm:rounded-none sm:border-l border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_-8px_40px_rgba(0,0,0,0.12)] sm:shadow-[-8px_0_40px_rgba(0,0,0,0.12)] p-5 sm:p-6 space-y-4 flex flex-col animate-drawer overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-900 dark:text-neutral-100">
                  <BatteryCharging className="w-4 h-4" />
                </div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 font-outfit m-0">
                  {isEdit ? t("editModalTitle") : t("logModalTitle")}
                </h3>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {isEdit && session && (
                <input type="hidden" name="sessionId" value={session.id} />
              )}

              {/* Repeat Last Session Shortcut (Add mode only) */}
              {!isEdit && lastSession && (
                <button
                  type="button"
                  onClick={handleRepeatLastSession}
                  className="w-full p-3 rounded-xl bg-neutral-100/80 hover:bg-neutral-200/80 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700/80 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 shrink-0 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 flex items-center justify-center">
                      <RotateCcw className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-neutral-900 dark:text-white font-outfit">
                        {t("repeatLastSession")}
                      </span>
                      <span className="block text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                        {t("repeatLastSessionHint")}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 font-outfit">
                    {lastSession.energyChargedKwh} kWh · {lastSession.chargingType}
                  </span>
                </button>
              )}

              {/* Visual Charging Type Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                  {t("fieldType")}
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-800/80 rounded-xl border border-neutral-200 dark:border-neutral-700/80">
                  <button
                    type="button"
                    onClick={() => setChargingType("AC")}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${chargingType === "AC"
                      ? "bg-emerald-500 text-white dark:text-neutral-950 font-extrabold shadow-sm"
                      : "text-neutral-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                      }`}
                  >
                    <BatteryCharging className="w-3.5 h-3.5" />
                    <span>AC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChargingType("DC")}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${chargingType === "DC"
                      ? "bg-amber-500 text-neutral-950 font-extrabold shadow-sm"
                      : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                      }`}
                  >
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    <span>{t("dcFast")}</span>
                  </button>
                </div>
              </div>

              {/* Date & Energy */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                  {t("fieldDate")}
                </label>
                <input
                  type="date"
                  name="date"
                  defaultValue={initialDateStr}
                  required
                  className="glass-input w-full px-3.5 py-2 rounded-xl text-base sm:text-sm font-medium dark:[color-scheme:dark]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                    {t("fieldEnergy")}
                  </label>
                  <span className="text-[10px] text-neutral-400 font-medium">
                    {t("supportsDecimal")}
                  </span>
                </div>
                <input
                  ref={energyRef}
                  type="text"
                  inputMode="decimal"
                  name="energyChargedKwh"
                  value={energyVal}
                  onChange={(e) => setEnergyVal(e.target.value)}
                  placeholder="45.125"
                  required
                  enterKeyHint="next"
                  onFocus={scrollToField}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(costMode === "TOTAL" ? costRef : pricePerKwhRef))}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm font-bold tracking-wide"
                />
              </div>

              {/* Cost Entry Mode Selector (FEATURE-005) */}
              <div className="space-y-2 bg-neutral-50 dark:bg-neutral-800/40 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                    {t("costEntryMode")}
                  </span>
                  <div className="flex bg-neutral-200 dark:bg-neutral-800 p-0.5 rounded-lg text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCostMode("TOTAL")}
                      className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${costMode === "TOTAL"
                        ? "bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs"
                        : "text-neutral-500 hover:text-neutral-900 text-xs dark:hover:text-white"
                        }`}
                    >
                      {t("modeTotalCost")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCostMode("PER_KWH")}
                      className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${costMode === "PER_KWH"
                        ? "bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs"
                        : "text-neutral-500 hover:text-neutral-900 text-xs dark:hover:text-white"
                        }`}
                    >
                      {t("modePricePerKwh")}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  {costMode === "TOTAL" ? (
                    <>
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-wider mb-1 font-outfit">
                          {t("fieldCost")}
                        </label>
                        <input
                          ref={costRef}
                          type="text"
                          inputMode="decimal"
                          name="cost"
                          value={costVal}
                          onChange={(e) => setCostVal(e.target.value)}
                          placeholder="185.50"
                          required
                          enterKeyHint="next"
                          onFocus={scrollToField}
                          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(odometerRef))}
                          className="glass-input w-full px-3 py-1.5 rounded-lg text-base sm:text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1 font-outfit">
                          {t("fieldPricePerKwh")} {t("autoBadge")}
                        </label>
                        <div className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-sm font-semibold border border-neutral-200 dark:border-neutral-700">
                          {computedPricePerKwh ? `${computedPricePerKwh} / kWh` : "—"}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-wider mb-1 font-outfit">
                          {t("fieldPricePerKwh")}
                        </label>
                        <input
                          ref={pricePerKwhRef}
                          type="text"
                          inputMode="decimal"
                          value={pricePerKwhVal}
                          onChange={(e) => setPricePerKwhVal(e.target.value)}
                          placeholder="4.15"
                          required
                          enterKeyHint="next"
                          onFocus={scrollToField}
                          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(odometerRef))}
                          className="glass-input w-full px-3 py-1.5 rounded-lg text-base sm:text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1 font-outfit">
                          {t("fieldCost")} {t("autoBadge")}
                        </label>
                        <div className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm font-bold border border-neutral-200 dark:border-neutral-700">
                          {computedTotalCost ? computedTotalCost : "—"}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Provider */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                  {t("fieldProvider")}
                </label>
                <ProviderAutocomplete
                  providers={providers}
                  userTopProviderIds={userTopProviderIds}
                  initialValue={providerNameVal}
                  onChange={setProviderNameVal}
                  name="providerName"
                  placeholder={t("placeholderProvider")}
                />
              </div>

              {/* Optional Fields Accordion */}
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setShowOptional(!showOptional)}
                  className="flex items-center justify-between w-full py-2 text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider font-outfit transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
                >
                  <span>{t("optionalFields")}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showOptional ? "rotate-180" : ""}`} />
                </button>

                {showOptional && (
                  <div className="pt-3 space-y-4 animate-fade-in">
                    {/* Odometer with Info Tooltip */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                          {t("fieldOdometer")}
                        </label>
                        <div className="relative flex items-center">
                          <button
                            type="button"
                            onClick={() => setShowOdometerTooltip((prev) => !prev)}
                            onMouseEnter={() => setShowOdometerTooltip(true)}
                            onMouseLeave={() => setShowOdometerTooltip(false)}
                            className="p-0.5 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 focus:outline-none focus:text-neutral-700 dark:focus:text-neutral-200 transition-colors"
                            aria-label={t("odometerInfoTooltip")}
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                          {showOdometerTooltip && (
                            <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 w-64 p-2.5 bg-neutral-900 dark:bg-neutral-800 text-white dark:text-neutral-100 text-[11px] font-medium leading-relaxed rounded-xl shadow-xl border border-neutral-700 dark:border-neutral-700 z-50 animate-fade-in pointer-events-none">
                              {t("odometerInfoTooltip")}
                            </div>
                          )}
                        </div>
                      </div>
                      <input
                        ref={odometerRef}
                        type="number"
                        name="odometerKm"
                        value={odometerVal}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setOdometerVal(e.target.value)}
                        placeholder={t("placeholderOdometer")}
                        enterKeyHint="next"
                        onFocus={scrollToField}
                        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(startBatteryRef))}
                        className="glass-input w-full px-3.5 py-2 rounded-xl text-base sm:text-sm font-medium"
                      />
                    </div>

                    {/* Start & End Battery Percentage */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                          {t("fieldStartBattery")}
                        </label>
                        <input
                          ref={startBatteryRef}
                          type="number"
                          min="0"
                          max="100"
                          name="startBatteryPct"
                          value={startBatteryVal}
                          onChange={(e) => setStartBatteryVal(e.target.value)}
                          required={Boolean(endBatteryVal.trim())}
                          placeholder={t("placeholderBatteryStart")}
                          enterKeyHint="next"
                          onFocus={scrollToField}
                          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(endBatteryRef))}
                          className="glass-input w-full px-3.5 py-2 rounded-xl text-base sm:text-sm font-medium"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                          {t("fieldEndBattery")}
                        </label>
                        <input
                          ref={endBatteryRef}
                          type="number"
                          min="0"
                          max="100"
                          name="endBatteryPct"
                          value={endBatteryVal}
                          onChange={(e) => setEndBatteryVal(e.target.value)}
                          required={Boolean(startBatteryVal.trim())}
                          placeholder={t("placeholderBatteryEnd")}
                          enterKeyHint="next"
                          onFocus={scrollToField}
                          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(durationRef))}
                          className="glass-input w-full px-3.5 py-2 rounded-xl text-base sm:text-sm font-medium"
                        />
                      </div>
                    </div>

                    {/* Duration & Avg Power Calculation (FEATURE-007 & FEATURE-009) */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-neutral-400" />
                          <span>{t("fieldDuration")}</span>
                        </label>
                        <input
                          ref={durationRef}
                          type="number"
                          name="durationMinutes"
                          value={durationMins}
                          onChange={(e) => setDurationMins(e.target.value)}
                          placeholder={t("placeholderDuration")}
                          enterKeyHint="next"
                          onFocus={scrollToField}
                          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), focusNext(notesRef))}
                          className="glass-input w-full px-3.5 py-2 rounded-xl text-base sm:text-sm font-medium"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit flex items-center gap-1">
                          <Gauge className="w-3.5 h-3.5 text-neutral-400" />
                          <span>{t("avgPower")}</span>
                        </label>
                        <div className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm font-bold border border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
                          <span>{avgPowerKw ? `${avgPowerKw} kW` : "—"}</span>
                          {avgPowerKw && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-extrabold uppercase">
                              {t("calculatedBadge")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Notes */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider font-outfit">
                          {t("fieldNotes")}
                        </label>
                        {!isEdit && recentNotes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setNotesVal(recentNotes[0])}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 transition-all active:scale-[0.99] cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t("repeatLastNote")}</span>
                          </button>
                        )}
                      </div>
                      <input
                        ref={notesRef}
                        type="text"
                        name="notes"
                        value={notesVal}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNotesVal(e.target.value)}
                        placeholder={t("placeholderNotes")}
                        enterKeyHint="done"
                        onFocus={scrollToField}
                        className="glass-input w-full px-3.5 py-2 rounded-xl text-base sm:text-sm font-medium"
                      />

                      {!isEdit && recentNotes.length > 0 && (
                        <div className="space-y-1.5 pt-0.5">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                            {t("recentNotesLabel")}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {recentNotes.map((note: string) => {
                              const isSelected = notesVal.trim() === note;
                              return (
                                <button
                                  key={note}
                                  type="button"
                                  onClick={() => setNotesVal(note)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all active:scale-[0.99] cursor-pointer max-w-full truncate ${
                                    isSelected
                                      ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-900 dark:border-neutral-100"
                                      : "bg-neutral-100/80 hover:bg-neutral-200 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700"
                                  }`}
                                >
                                  {note}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-xl font-semibold text-xs transition-all cursor-pointer"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="py-2.5 px-5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 rounded-xl font-bold text-xs shadow-md hover:shadow-lg active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loading ? t("saving") : isEdit ? t("updateSession") : t("saveSession")}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
