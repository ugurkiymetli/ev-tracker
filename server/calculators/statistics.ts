import {
  ChargingSession,
  Expense,
  Vehicle,
  Settings,
  DashboardStats,
  MonthlyTrendPoint,
  ProviderStatPoint,
  SeasonKey,
  PeriodFilter,
  PeriodMonthOption,
  DistanceSource,
  PeriodStatsResult,
} from "@/types";

/**
 * Calculates average consumption in kWh per 100 km.
 */
export function calculateAverageConsumption(
  totalEnergyChargedKwh: number,
  distanceDrivenKm: number
): number {
  if (distanceDrivenKm <= 0 || totalEnergyChargedKwh <= 0) return 0;
  return Number(((totalEnergyChargedKwh / distanceDrivenKm) * 100).toFixed(2));
}

/**
 * Calculates cost per kilometer (2 decimal places).
 */
export function calculateCostPerKm(
  totalCost: number,
  distanceDrivenKm: number
): number {
  if (distanceDrivenKm <= 0 || totalCost <= 0) return 0;
  return Number((totalCost / distanceDrivenKm).toFixed(2));
}

/**
 * Calculates estimated full battery discharge cycles.
 */
export function calculateBatteryCycles(
  totalEnergyChargedKwh: number,
  batteryCapacityKwh: number
): number {
  if (batteryCapacityKwh <= 0 || totalEnergyChargedKwh <= 0) return 0;
  return Number((totalEnergyChargedKwh / batteryCapacityKwh).toFixed(1));
}

/**
 * Calculates estimated full range (km) based on average consumption.
 */
export function calculateEstimatedRange(
  batteryCapacityKwh: number,
  avgConsumptionKwh100km: number
): number {
  if (avgConsumptionKwh100km <= 0 || batteryCapacityKwh <= 0) return 0;
  return Math.round((batteryCapacityKwh / avgConsumptionKwh100km) * 100);
}

/**
 * Aggregates monthly trends from charging sessions with locale support.
 * All prices & costs rounded to 2 decimal places.
 */
export function calculateMonthlyTrends(
  sessions: ChargingSession[],
  locale: string = "en-US"
): MonthlyTrendPoint[] {
  const map = new Map<string, { energyKwh: number; cost: number; count: number; date: Date }>();

  sessions.forEach((s) => {
    const d = new Date(s.date);
    const yearMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    const existing = map.get(yearMonth) || {
      energyKwh: 0,
      cost: 0,
      count: 0,
      date: new Date(d.getFullYear(), d.getMonth(), 1),
    };

    existing.energyKwh += s.energyChargedKwh;
    existing.cost += s.cost;
    existing.count += 1;
    map.set(yearMonth, existing);
  });

  const sortedKeys = Array.from(map.keys()).sort();

  return sortedKeys.map((key) => {
    const item = map.get(key)!;
    const monthLabel = item.date.toLocaleDateString(locale, {
      month: "short",
      year: "numeric",
    });

    return {
      month: key,
      monthLabel,
      energyKwh: Number(item.energyKwh.toFixed(1)),
      cost: Number(item.cost.toFixed(2)),
      sessionsCount: item.count,
      avgPricePerKwh:
        item.energyKwh > 0 ? Number((item.cost / item.energyKwh).toFixed(2)) : 0,
    };
  });
}

/**
 * Aggregates stats by charging provider with localized unknown fallback.
 * All prices rounded to 2 decimal places.
 */
export function calculateProviderStats(
  sessions: ChargingSession[],
  lang: string = "en"
): ProviderStatPoint[] {
  const map = new Map<string, { count: number; energy: number; cost: number }>();
  const unknownFallback = lang === "tr" ? "Bilinmeyen İstasyon" : "Unknown Provider";

  sessions.forEach((s) => {
    let providerName = s.provider?.name || s.location || unknownFallback;
    if (providerName === "Unknown Provider" && lang === "tr") {
      providerName = "Bilinmeyen İstasyon";
    }
    const existing = map.get(providerName) || { count: 0, energy: 0, cost: 0 };
    existing.count += 1;
    existing.energy += s.energyChargedKwh;
    existing.cost += s.cost;
    map.set(providerName, existing);
  });

  return Array.from(map.entries())
    .map(([providerName, data]) => ({
      providerName,
      sessionsCount: data.count,
      totalEnergyKwh: Number(data.energy.toFixed(1)),
      totalCost: Number(data.cost.toFixed(2)),
      avgPricePerKwh:
        data.energy > 0 ? Number((data.cost / data.energy).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.totalCost - a.totalCost);
}

/**
 * Aggregates primary dashboard KPIs and ownership statistics.
 * All prices & costs formatted to 2 decimal places.
 */
export function calculateDashboardStats(
  vehicle: Vehicle | null,
  sessions: ChargingSession[],
  expenses: Expense[],
  settings: Settings
): DashboardStats {
  const totalSessions = sessions.length;
  const totalEnergyChargedKwh = sessions.reduce((acc, s) => acc + s.energyChargedKwh, 0);
  const totalChargingCost = sessions.reduce((acc, s) => acc + s.cost, 0);

  const avgPricePerKwh =
    totalEnergyChargedKwh > 0 ? Number((totalChargingCost / totalEnergyChargedKwh).toFixed(2)) : 0;

  // Calculate distance driven
  let distanceDrivenKm = 0;
  if (vehicle) {
    distanceDrivenKm = Math.max(0, vehicle.currentOdometerKm - vehicle.initialOdometerKm);
  }

  // If vehicle odometer distance is 0, estimate distance from max session odometer
  if (distanceDrivenKm <= 0 && sessions.length > 0) {
    const odometers = sessions
      .map((s) => s.odometerKm)
      .filter((o): o is number => o !== null && o !== undefined && o > 0);
    if (odometers.length >= 2) {
      distanceDrivenKm = Math.max(...odometers) - Math.min(...odometers);
    }
  }

  const avgConsumptionKwh100km = calculateAverageConsumption(
    totalEnergyChargedKwh,
    distanceDrivenKm
  );
  const costPerKm = calculateCostPerKm(totalChargingCost, distanceDrivenKm);
  const costPer100km = Number((costPerKm * 100).toFixed(2));

  const batteryCapacity = vehicle?.batteryCapacityKwh || 75.0;
  const estimatedBatteryCycles = calculateBatteryCycles(
    totalEnergyChargedKwh,
    batteryCapacity
  );
  const estimatedRangeKm = calculateEstimatedRange(
    batteryCapacity,
    avgConsumptionKwh100km > 0 ? avgConsumptionKwh100km : 18.0
  );

  let acSessionsCount = 0;
  let dcSessionsCount = 0;
  let acEnergyChargedKwh = 0;
  let dcEnergyChargedKwh = 0;
  sessions.forEach((s) => {
    if (s.chargingType === "DC") {
      dcSessionsCount += 1;
      dcEnergyChargedKwh += s.energyChargedKwh;
    } else {
      acSessionsCount += 1;
      acEnergyChargedKwh += s.energyChargedKwh;
    }
  });

  const totalExpensesCost = expenses.reduce((acc, e) => acc + e.amount, 0);
  const totalOwnershipCost = totalChargingCost + totalExpensesCost;

  // ICE savings calculation
  const fuelPricePerL = settings.defaultFuelPricePerL || 1.85;
  const fuelConsumption100km = settings.defaultFuelConsumptionPer100km || 7.5;
  const equivalentIceFuelCost =
    distanceDrivenKm > 0
      ? (distanceDrivenKm / 100) * fuelConsumption100km * fuelPricePerL
      : 0;
  const totalSavedVsIce = Math.max(0, Number((equivalentIceFuelCost - totalChargingCost).toFixed(2)));

  return {
    totalSessions,
    totalEnergyChargedKwh: Number(totalEnergyChargedKwh.toFixed(1)),
    totalChargingCost: Number(totalChargingCost.toFixed(2)),
    avgPricePerKwh,
    avgConsumptionKwh100km,
    costPerKm,
    costPer100km,
    totalDistanceDrivenKm: Math.round(distanceDrivenKm),
    estimatedBatteryCycles,
    estimatedRangeKm,
    acSessionsCount,
    dcSessionsCount,
    acEnergyChargedKwh: Number(acEnergyChargedKwh.toFixed(1)),
    dcEnergyChargedKwh: Number(dcEnergyChargedKwh.toFixed(1)),
    totalExpensesCost: Number(totalExpensesCost.toFixed(2)),
    totalOwnershipCost: Number(totalOwnershipCost.toFixed(2)),
    totalSavedVsIce,
  };
}

/**
 * Sorts charging sessions by date descending, using createdAt descending as tie-breaker.
 */
export function sortSessionsByDateDesc(sessions: ChargingSession[]): ChargingSession[] {
  return [...sessions].sort((a: ChargingSession, b: ChargingSession) => {
    const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateDiff !== 0) return dateDiff;
    const createdA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const createdB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return createdB - createdA;
  });
}

/**
 * Extracts up to `limit` unique, trimmed, non-empty notes ordered from most recent session.
 */
export function extractRecentUniqueNotes(
  sessions: ChargingSession[],
  limit: number = 5
): string[] {
  const sorted = sortSessionsByDateDesc(sessions);
  const seen = new Set<string>();
  const notes: string[] = [];

  for (const session of sorted) {
    const trimmed = session.notes?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    notes.push(trimmed);
    if (notes.length >= limit) break;
  }

  return notes;
}

/**
 * Maps a 0-indexed JS month (0 = Jan ... 11 = Dec) to its meteorological season.
 */
export function getSeasonForMonth(monthIndex0: number): SeasonKey {
  if (monthIndex0 >= 2 && monthIndex0 <= 4) return "SPRING";
  if (monthIndex0 >= 5 && monthIndex0 <= 7) return "SUMMER";
  if (monthIndex0 >= 8 && monthIndex0 <= 10) return "AUTUMN";
  return "WINTER";
}

/**
 * Computes inclusive start and exclusive end dates for a given period filter.
 * Meteorological Winter for `year` spans Dec (year - 1) through Feb (year).
 */
export function getPeriodBounds(
  filter: PeriodFilter
): { start: Date; end: Date } | null {
  if (filter.type === "ALL" || !filter.year) return null;

  const year = filter.year;

  if (filter.type === "YEAR") {
    return {
      start: new Date(year, 0, 1, 0, 0, 0, 0),
      end: new Date(year + 1, 0, 1, 0, 0, 0, 0),
    };
  }

  if (filter.type === "SEASON") {
    const season: SeasonKey = filter.season || "SPRING";
    if (season === "SPRING") {
      return {
        start: new Date(year, 2, 1, 0, 0, 0, 0),
        end: new Date(year, 5, 1, 0, 0, 0, 0),
      };
    }
    if (season === "SUMMER") {
      return {
        start: new Date(year, 5, 1, 0, 0, 0, 0),
        end: new Date(year, 8, 1, 0, 0, 0, 0),
      };
    }
    if (season === "AUTUMN") {
      return {
        start: new Date(year, 8, 1, 0, 0, 0, 0),
        end: new Date(year, 11, 1, 0, 0, 0, 0),
      };
    }
    // WINTER: Dec (year - 1), Jan (year), Feb (year)
    return {
      start: new Date(year - 1, 11, 1, 0, 0, 0, 0),
      end: new Date(year, 2, 1, 0, 0, 0, 0),
    };
  }

  if (filter.type === "MONTH" && filter.month && filter.month >= 1 && filter.month <= 12) {
    return {
      start: new Date(year, filter.month - 1, 1, 0, 0, 0, 0),
      end: new Date(year, filter.month, 1, 0, 0, 0, 0),
    };
  }

  return null;
}

/**
 * Filters charging sessions by the requested period.
 */
export function filterSessionsByPeriod(
  sessions: ChargingSession[],
  filter: PeriodFilter
): ChargingSession[] {
  const bounds = getPeriodBounds(filter);
  if (!bounds) return sessions;

  const startMs = bounds.start.getTime();
  const endMs = bounds.end.getTime();

  return sessions.filter((s: ChargingSession) => {
    const t = new Date(s.date).getTime();
    return t >= startMs && t < endMs;
  });
}

/**
 * Extracts sorted unique years and year-month pairs available in sessions.
 */
export function getAvailablePeriodOptions(sessions: ChargingSession[]): {
  availableYears: number[];
  availableMonths: PeriodMonthOption[];
} {
  const yearsSet = new Set<number>();
  const monthsMap = new Map<string, PeriodMonthOption>();

  sessions.forEach((s: ChargingSession) => {
    const d = new Date(s.date);
    if (isNaN(d.getTime())) return;
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    yearsSet.add(y);
    // Include next year when a December session exists so its Winter season is selectable
    if (m === 12) {
      yearsSet.add(y + 1);
    }
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (!monthsMap.has(key)) {
      monthsMap.set(key, { year: y, month: m });
    }
  });

  const availableYears = Array.from(yearsSet).sort((a: number, b: number) => b - a);
  const availableMonths = Array.from(monthsMap.entries())
    .sort((a: [string, PeriodMonthOption], b: [string, PeriodMonthOption]) =>
      b[0].localeCompare(a[0])
    )
    .map(([, opt]: [string, PeriodMonthOption]) => opt);

  return { availableYears, availableMonths };
}

/**
 * Calculates distance driven (km) for a period.
 * - For ALL: uses vehicle odometer delta, falling back to session odometer min-max.
 * - For filtered periods: prefers carryover from the latest odometer strictly before period start
 *   to the latest odometer inside the period; falls back to min-max within the period.
 */
export function calculatePeriodDistanceKm(
  allSessions: ChargingSession[],
  periodSessions: ChargingSession[],
  filter: PeriodFilter,
  vehicle: Vehicle | null
): { distanceKm: number; source: DistanceSource } {
  const bounds = getPeriodBounds(filter);

  if (!bounds) {
    if (vehicle) {
      const vehicleDelta = Math.max(0, vehicle.currentOdometerKm - vehicle.initialOdometerKm);
      if (vehicleDelta > 0) {
        return { distanceKm: Math.round(vehicleDelta), source: "within_period" };
      }
    }
    const allOdometers = allSessions
      .map((s: ChargingSession) => s.odometerKm)
      .filter((o: number | null | undefined): o is number => o !== null && o !== undefined && o > 0);
    if (allOdometers.length >= 2) {
      const delta = Math.max(...allOdometers) - Math.min(...allOdometers);
      if (delta > 0) {
        return { distanceKm: Math.round(delta), source: "within_period" };
      }
    }
    return { distanceKm: 0, source: "insufficient" };
  }

  const startMs = bounds.start.getTime();
  const sortedPeriodWithOdo = sortSessionsByDateDesc(periodSessions).filter(
    (s: ChargingSession) =>
      s.odometerKm !== null && s.odometerKm !== undefined && s.odometerKm > 0
  );

  if (sortedPeriodWithOdo.length > 0) {
    const latestInPeriodOdo = sortedPeriodWithOdo[0].odometerKm as number;
    const priorWithOdo = sortSessionsByDateDesc(
      allSessions.filter((s: ChargingSession) => {
        const t = new Date(s.date).getTime();
        return (
          t < startMs &&
          s.odometerKm !== null &&
          s.odometerKm !== undefined &&
          s.odometerKm > 0
        );
      })
    );

    if (priorWithOdo.length > 0) {
      const baselineOdo = priorWithOdo[0].odometerKm as number;
      const carryoverDelta = latestInPeriodOdo - baselineOdo;
      if (carryoverDelta > 0) {
        return { distanceKm: Math.round(carryoverDelta), source: "carryover" };
      }
    }
  }

  if (sortedPeriodWithOdo.length >= 2) {
    const odometers = sortedPeriodWithOdo.map((s: ChargingSession) => s.odometerKm as number);
    const delta = Math.max(...odometers) - Math.min(...odometers);
    if (delta > 0) {
      return { distanceKm: Math.round(delta), source: "within_period" };
    }
  }

  return { distanceKm: 0, source: "insufficient" };
}

/**
 * Calculates full period-scoped statistics for the /statistics page.
 */
export function calculatePeriodStats(
  vehicle: Vehicle | null,
  allSessions: ChargingSession[],
  filter: PeriodFilter,
  lang: string = "en"
): PeriodStatsResult {
  const { availableYears, availableMonths } = getAvailablePeriodOptions(allSessions);
  const periodSessions = filterSessionsByPeriod(allSessions, filter);

  const totalSessions = periodSessions.length;
  const totalEnergyChargedKwh = periodSessions.reduce(
    (acc: number, s: ChargingSession) => acc + s.energyChargedKwh,
    0
  );
  const totalChargingCost = periodSessions.reduce(
    (acc: number, s: ChargingSession) => acc + s.cost,
    0
  );
  const avgPricePerKwh =
    totalEnergyChargedKwh > 0
      ? Number((totalChargingCost / totalEnergyChargedKwh).toFixed(2))
      : 0;

  const { distanceKm, source: distanceSource } = calculatePeriodDistanceKm(
    allSessions,
    periodSessions,
    filter,
    vehicle
  );

  const avgConsumptionKwh100km =
    distanceKm > 0 ? calculateAverageConsumption(totalEnergyChargedKwh, distanceKm) : 0;
  const costPerKm = distanceKm > 0 ? calculateCostPerKm(totalChargingCost, distanceKm) : 0;
  const costPer100km = Number((costPerKm * 100).toFixed(2));

  let acSessionsCount = 0;
  let dcSessionsCount = 0;
  let acEnergyChargedKwh = 0;
  let dcEnergyChargedKwh = 0;
  periodSessions.forEach((s: ChargingSession) => {
    if (s.chargingType === "DC") {
      dcSessionsCount += 1;
      dcEnergyChargedKwh += s.energyChargedKwh;
    } else {
      acSessionsCount += 1;
      acEnergyChargedKwh += s.energyChargedKwh;
    }
  });

  const providerStats = calculateProviderStats(periodSessions, lang);

  return {
    filter,
    totalSessions,
    totalEnergyChargedKwh: Number(totalEnergyChargedKwh.toFixed(1)),
    totalChargingCost: Number(totalChargingCost.toFixed(2)),
    avgPricePerKwh,
    avgConsumptionKwh100km,
    costPerKm,
    costPer100km,
    distanceKm,
    distanceSource,
    acSessionsCount,
    dcSessionsCount,
    acEnergyChargedKwh: Number(acEnergyChargedKwh.toFixed(1)),
    dcEnergyChargedKwh: Number(dcEnergyChargedKwh.toFixed(1)),
    providerStats,
    availableYears,
    availableMonths,
  };
}
