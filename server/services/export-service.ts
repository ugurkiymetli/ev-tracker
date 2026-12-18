import { prisma } from "@/lib/db/prisma";
import { getOrCreateDefaultVehicleAndSettings } from "./ev-service";
import {
  EXPORT_SCHEMA_VERSION,
  buildExportFilename,
  buildExportWorkbookBuffer,
  type ExportChargingSession,
  type ExportExpense,
  type ExportJourney,
  type ExportProvider,
  type ExportTrip,
  type ExportVehicle,
  type UserDataExportPayload,
} from "../exporters/data-exporter";

export {
  EXPORT_SCHEMA_VERSION,
  buildExportFilename,
  buildExportWorkbookBuffer,
  type UserDataExportPayload,
};

export interface ExportCountsSummary {
  vehiclesCount: number;
  sessionsCount: number;
  journeysCount: number;
  expensesCount: number;
  tripsCount: number;
}

/**
 * Fetches lightweight record counts for the current user's backup scope.
 */
export async function getExportCounts(): Promise<ExportCountsSummary> {
  const { vehicle, user } = await getOrCreateDefaultVehicleAndSettings();

  const vehicles = user
    ? await prisma.vehicle.findMany({
        where: { userId: user.id },
        select: { id: true },
      })
    : vehicle.userId === null
      ? [{ id: vehicle.id }]
      : [];

  const vehicleIds = vehicles.map((v: { id: string }) => v.id);
  if (vehicleIds.length === 0) {
    return {
      vehiclesCount: 0,
      sessionsCount: 0,
      journeysCount: 0,
      expensesCount: 0,
      tripsCount: 0,
    };
  }

  const [sessionsCount, journeysCount, expensesCount, tripsCount] = await Promise.all([
    prisma.chargingSession.count({ where: { vehicleId: { in: vehicleIds } } }),
    prisma.journey.count({ where: { vehicleId: { in: vehicleIds } } }),
    prisma.expense.count({ where: { vehicleId: { in: vehicleIds } } }),
    prisma.trip
      .count({ where: { vehicleId: { in: vehicleIds } } })
      .catch((err: unknown) => {
        console.warn("Skipping Trip count during export (schema mismatch):", err);
        return 0;
      }),
  ]);

  return {
    vehiclesCount: vehicleIds.length,
    sessionsCount,
    journeysCount,
    expensesCount,
    tripsCount,
  };
}

/**
 * Collects all data belonging to the current user (or guest default profile)
 * in a lossless, serializable structure suitable for full backup and recovery.
 * Never includes sensitive fields such as password hashes.
 */
export async function getUserDataExport(): Promise<UserDataExportPayload> {
  const { vehicle, settings, user } = await getOrCreateDefaultVehicleAndSettings();

  const rawVehicles = user
    ? await prisma.vehicle.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
      })
    : vehicle.userId === null
      ? [vehicle]
      : [];

  const vehicleIds = rawVehicles.map((v: { id: string }) => v.id);
  const vehicleNameMap = new Map<string, string>(
    rawVehicles.map((v: { id: string; name: string }) => [v.id, v.name])
  );

  const [rawSessions, rawJourneys, rawExpenses, rawTrips] =
    vehicleIds.length > 0
      ? await Promise.all([
          prisma.chargingSession.findMany({
            where: { vehicleId: { in: vehicleIds } },
            include: {
              provider: true,
              journey: { select: { id: true, name: true } },
            },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          }),
          prisma.journey.findMany({
            where: { vehicleId: { in: vehicleIds } },
            orderBy: { startDate: "desc" },
          }),
          prisma.expense.findMany({
            where: { vehicleId: { in: vehicleIds } },
            orderBy: { date: "desc" },
          }),
          prisma.trip
            .findMany({
              where: { vehicleId: { in: vehicleIds } },
              orderBy: { date: "desc" },
            })
            .catch((err: unknown) => {
              // Legacy Turso databases may have a Trip table without the `date` column;
              // skip Trip rows gracefully so the rest of the backup still succeeds.
              console.warn("Skipping Trip rows during export (schema mismatch):", err);
              return [];
            }),
        ])
      : [[], [], [], []];

  // Deduplicate providers referenced by the user's charging sessions
  const providerMap = new Map<string, ExportProvider>();
  rawSessions.forEach((session) => {
    if (session.provider && !providerMap.has(session.provider.id)) {
      providerMap.set(session.provider.id, {
        id: session.provider.id,
        name: session.provider.name,
        type: session.provider.type,
        pricePerKwhDefault: session.provider.pricePerKwhDefault,
        stationCount: session.provider.stationCount,
        isDeleted: session.provider.isDeleted,
        createdAt: session.provider.createdAt.toISOString(),
        updatedAt: session.provider.updatedAt.toISOString(),
      });
    }
  });

  const vehicles: ExportVehicle[] = rawVehicles.map((v) => ({
    id: v.id,
    name: v.name,
    make: v.make,
    model: v.model,
    year: v.year,
    batteryCapacityKwh: v.batteryCapacityKwh,
    initialOdometerKm: v.initialOdometerKm,
    currentOdometerKm: v.currentOdometerKm,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  }));

  const providers: ExportProvider[] = Array.from(providerMap.values()).sort(
    (a: ExportProvider, b: ExportProvider) => a.name.localeCompare(b.name)
  );

  const chargingSessions: ExportChargingSession[] = rawSessions.map((s) => ({
    id: s.id,
    vehicleId: s.vehicleId,
    vehicleName: vehicleNameMap.get(s.vehicleId) ?? null,
    providerId: s.providerId,
    providerName: s.provider?.name ?? null,
    journeyId: s.journeyId,
    journeyName: s.journey?.name ?? null,
    date: s.date.toISOString(),
    energyChargedKwh: s.energyChargedKwh,
    cost: s.cost,
    pricePerKwh: s.pricePerKwh,
    startBatteryPct: s.startBatteryPct,
    endBatteryPct: s.endBatteryPct,
    chargingType: s.chargingType,
    odometerKm: s.odometerKm,
    durationMinutes: s.durationMinutes,
    location: s.location,
    notes: s.notes,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));

  const journeys: ExportJourney[] = rawJourneys.map((j) => ({
    id: j.id,
    vehicleId: j.vehicleId,
    vehicleName: vehicleNameMap.get(j.vehicleId) ?? null,
    name: j.name,
    startDate: j.startDate.toISOString(),
    endDate: j.endDate.toISOString(),
    startOdometerKm: j.startOdometerKm,
    endOdometerKm: j.endOdometerKm,
    distanceKm: j.distanceKm,
    startBatteryPct: j.startBatteryPct,
    endBatteryPct: j.endBatteryPct,
    startLocation: j.startLocation,
    endLocation: j.endLocation,
    isRoundTrip: j.isRoundTrip,
    isPublic: j.isPublic,
    notes: j.notes,
    createdAt: j.createdAt.toISOString(),
    updatedAt: j.updatedAt.toISOString(),
  }));

  const expenses: ExportExpense[] = rawExpenses.map((e) => ({
    id: e.id,
    vehicleId: e.vehicleId,
    vehicleName: vehicleNameMap.get(e.vehicleId) ?? null,
    date: e.date.toISOString(),
    category: e.category,
    amount: e.amount,
    title: e.title,
    description: e.description,
    odometerKm: e.odometerKm,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  }));

  const trips: ExportTrip[] = rawTrips.map((t) => ({
    id: t.id,
    vehicleId: t.vehicleId,
    vehicleName: vehicleNameMap.get(t.vehicleId) ?? null,
    date: t.date.toISOString(),
    distanceKm: t.distanceKm,
    startOdometerKm: t.startOdometerKm,
    endOdometerKm: t.endOdometerKm,
    energyUsedKwh: t.energyUsedKwh,
    avgSpeedKmh: t.avgSpeedKmh,
    notes: t.notes,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  const exportedAt = new Date().toISOString();

  return {
    app: "ev-tracker",
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt,
    account: user
      ? {
          id: user.id,
          username: user.username,
          email: user.email ?? null,
        }
      : null,
    settings: {
      id: settings.id,
      currencySymbol: settings.currencySymbol,
      defaultFuelPricePerL: settings.defaultFuelPricePerL,
      defaultFuelConsumptionPer100km: settings.defaultFuelConsumptionPer100km,
      language: settings.language,
      activeVehicleId: settings.activeVehicleId,
      createdAt: settings.createdAt.toISOString(),
      updatedAt: settings.updatedAt.toISOString(),
    },
    counts: {
      vehicles: vehicles.length,
      chargingSessions: chargingSessions.length,
      journeys: journeys.length,
      expenses: expenses.length,
      trips: trips.length,
      providers: providers.length,
    },
    vehicles,
    providers,
    chargingSessions,
    journeys,
    expenses,
    trips,
  };
}
