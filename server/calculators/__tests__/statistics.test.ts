import { describe, it, expect } from "vitest";
import {
  calculateAverageConsumption,
  calculateCostPerKm,
  calculateBatteryCycles,
  calculateEstimatedRange,
  calculateMonthlyTrends,
  filterSessionsByPeriod,
  calculatePeriodDistanceKm,
  calculatePeriodStats,
  extractRecentUniqueNotes,
  getSeasonForMonth,
} from "../statistics";
import { ChargingSession, Vehicle } from "@/types";

describe("Statistics Calculator", () => {
  it("calculates average consumption correctly", () => {
    // 50 kWh over 250 km = 20 kWh / 100km
    const result = calculateAverageConsumption(50, 250);
    expect(result).toBe(20);
  });

  it("handles zero distance gracefully", () => {
    expect(calculateAverageConsumption(50, 0)).toBe(0);
  });

  it("calculates cost per km correctly", () => {
    // $25 over 250 km = $0.10 / km
    const result = calculateCostPerKm(25, 250);
    expect(result).toBe(0.1);
  });

  it("calculates battery cycles correctly", () => {
    // 150 kWh charged into 75 kWh battery = 2.0 cycles
    const cycles = calculateBatteryCycles(150, 75);
    expect(cycles).toBe(2.0);
  });

  it("calculates estimated range correctly", () => {
    // 75 kWh battery at 15 kWh/100km = 500 km range
    const range = calculateEstimatedRange(75, 15);
    expect(range).toBe(500);
  });

  it("aggregates monthly trends correctly", () => {
    const mockSessions: Partial<ChargingSession>[] = [
      { date: "2026-01-10", energyChargedKwh: 40, cost: 10, chargingType: "AC" },
      { date: "2026-01-15", energyChargedKwh: 60, cost: 15, chargingType: "DC" },
      { date: "2026-02-01", energyChargedKwh: 50, cost: 12, chargingType: "AC" },
    ];

    const trends = calculateMonthlyTrends(mockSessions as ChargingSession[]);
    expect(trends.length).toBe(2);
    expect(trends[0].month).toBe("2026-01");
    expect(trends[0].energyKwh).toBe(100);
    expect(trends[0].cost).toBe(25);
    expect(trends[1].month).toBe("2026-02");
  });

  it("formats monthly trend month labels according to locale", () => {
    const mockSessions: Partial<ChargingSession>[] = [
      { date: "2026-01-10", energyChargedKwh: 40, cost: 10, chargingType: "AC" },
    ];

    const trTrends = calculateMonthlyTrends(mockSessions as ChargingSession[], "tr-TR");
    expect(trTrends[0].monthLabel).toContain("Oca");
  });

  it("maps months to meteorological seasons accurately", () => {
    expect(getSeasonForMonth(11)).toBe("WINTER"); // Dec
    expect(getSeasonForMonth(0)).toBe("WINTER"); // Jan
    expect(getSeasonForMonth(1)).toBe("WINTER"); // Feb
    expect(getSeasonForMonth(2)).toBe("SPRING"); // Mar
    expect(getSeasonForMonth(5)).toBe("SUMMER"); // Jun
    expect(getSeasonForMonth(8)).toBe("AUTUMN"); // Sep
  });

  it("filters sessions by year, month, and cross-year winter season", () => {
    const sessions = [
      { id: "1", date: "2025-12-20T12:00:00Z", energyChargedKwh: 30, cost: 300, chargingType: "DC" },
      { id: "2", date: "2026-01-10T12:00:00Z", energyChargedKwh: 40, cost: 400, chargingType: "AC" },
      { id: "3", date: "2026-02-15T12:00:00Z", energyChargedKwh: 20, cost: 200, chargingType: "AC" },
      { id: "4", date: "2026-04-05T12:00:00Z", energyChargedKwh: 50, cost: 500, chargingType: "DC" },
    ] as ChargingSession[];

    expect(filterSessionsByPeriod(sessions, { type: "ALL" }).length).toBe(4);
    expect(filterSessionsByPeriod(sessions, { type: "YEAR", year: 2026 }).map((s: ChargingSession) => s.id)).toEqual(["2", "3", "4"]);
    expect(filterSessionsByPeriod(sessions, { type: "SEASON", year: 2026, season: "WINTER" }).map((s: ChargingSession) => s.id)).toEqual(["1", "2", "3"]);
    expect(filterSessionsByPeriod(sessions, { type: "SEASON", year: 2026, season: "SPRING" }).map((s: ChargingSession) => s.id)).toEqual(["4"]);
    expect(filterSessionsByPeriod(sessions, { type: "MONTH", year: 2026, month: 2 }).map((s: ChargingSession) => s.id)).toEqual(["3"]);
  });

  it("calculates period distance using carryover odometer, within-period fallback, and insufficient state", () => {
    const allSessions = [
      { id: "1", date: "2026-01-10T12:00:00Z", energyChargedKwh: 30, cost: 300, chargingType: "AC", odometerKm: 10000 },
      { id: "2", date: "2026-02-05T12:00:00Z", energyChargedKwh: 40, cost: 400, chargingType: "DC", odometerKm: 10300 },
      { id: "3", date: "2026-02-20T12:00:00Z", energyChargedKwh: 20, cost: 200, chargingType: "AC", odometerKm: 10500 },
      { id: "4", date: "2026-05-01T12:00:00Z", energyChargedKwh: 25, cost: 250, chargingType: "AC", odometerKm: null },
    ] as ChargingSession[];

    const febSessions = filterSessionsByPeriod(allSessions, { type: "MONTH", year: 2026, month: 2 });
    expect(calculatePeriodDistanceKm(allSessions, febSessions, { type: "MONTH", year: 2026, month: 2 }, null)).toEqual({
      distanceKm: 500,
      source: "carryover",
    });

    const janSessions = filterSessionsByPeriod(allSessions, { type: "MONTH", year: 2026, month: 1 });
    expect(calculatePeriodDistanceKm(allSessions, janSessions, { type: "MONTH", year: 2026, month: 1 }, null)).toEqual({
      distanceKm: 0,
      source: "insufficient",
    });

    const q1Sessions = [
      { id: "a", date: "2026-01-05T12:00:00Z", energyChargedKwh: 30, cost: 300, chargingType: "AC", odometerKm: 10000 },
      { id: "b", date: "2026-01-25T12:00:00Z", energyChargedKwh: 30, cost: 300, chargingType: "AC", odometerKm: 10250 },
    ] as ChargingSession[];
    expect(calculatePeriodDistanceKm(q1Sessions, q1Sessions, { type: "MONTH", year: 2026, month: 1 }, null)).toEqual({
      distanceKm: 250,
      source: "within_period",
    });
  });

  it("calculates full period stats with AC/DC breakdown and provider stats", () => {
    const vehicle = {
      id: "v1",
      name: "Test EV",
      make: "Tesla",
      model: "Model Y",
      year: 2025,
      batteryCapacityKwh: 75,
      initialOdometerKm: 10000,
      currentOdometerKm: 10500,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as Vehicle;

    const sessions = [
      {
        id: "1",
        date: "2026-01-10T12:00:00Z",
        energyChargedKwh: 40,
        cost: 200,
        pricePerKwh: 5,
        chargingType: "AC",
        odometerKm: 10000,
        provider: { id: "p1", name: "ZES", type: "PUBLIC" },
      },
      {
        id: "2",
        date: "2026-02-10T12:00:00Z",
        energyChargedKwh: 60,
        cost: 600,
        pricePerKwh: 10,
        chargingType: "DC",
        odometerKm: 10500,
        provider: { id: "p2", name: "Trugo", type: "FAST_CHARGER" },
      },
    ] as ChargingSession[];

    const result = calculatePeriodStats(vehicle, sessions, { type: "MONTH", year: 2026, month: 2 }, "tr");
    expect(result.totalSessions).toBe(1);
    expect(result.totalEnergyChargedKwh).toBe(60);
    expect(result.totalChargingCost).toBe(600);
    expect(result.avgPricePerKwh).toBe(10);
    expect(result.distanceKm).toBe(500);
    expect(result.distanceSource).toBe("carryover");
    expect(result.avgConsumptionKwh100km).toBe(12);
    expect(result.costPerKm).toBe(1.2);
    expect(result.acSessionsCount).toBe(0);
    expect(result.dcSessionsCount).toBe(1);
    expect(result.providerStats[0].providerName).toBe("Trugo");
  });

  it("extracts up to 5 recent unique non-empty notes preserving recency and tie-breaker", () => {
    const sessions = [
      { id: "1", date: "2026-02-10T12:00:00Z", createdAt: "2026-02-10T15:00:00Z", notes: "  Home overnight  " },
      { id: "2", date: "2026-02-10T12:00:00Z", createdAt: "2026-02-10T10:00:00Z", notes: "Mall parking" },
      { id: "3", date: "2026-02-09T12:00:00Z", notes: "home overnight" }, // duplicate ignoring case
      { id: "4", date: "2026-02-08T12:00:00Z", notes: "   " }, // blank
      { id: "5", date: "2026-02-07T12:00:00Z", notes: "Highway stop" },
      { id: "6", date: "2026-02-06T12:00:00Z", notes: "Office AC" },
      { id: "7", date: "2026-02-05T12:00:00Z", notes: "Weekend trip" },
      { id: "8", date: "2026-02-04T12:00:00Z", notes: "Extra sixth note" },
    ] as ChargingSession[];

    expect(extractRecentUniqueNotes(sessions, 5)).toEqual([
      "Home overnight",
      "Mall parking",
      "Highway stop",
      "Office AC",
      "Weekend trip",
    ]);
  });
});
