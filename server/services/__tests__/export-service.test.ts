import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import {
  buildExportFilename,
  buildExportWorkbookBuffer,
  EXPORT_SCHEMA_VERSION,
  type UserDataExportPayload,
} from "../../exporters/data-exporter";
import { parseExcelFileBuffer } from "../../importers/excel-importer";

function createSamplePayload(): UserDataExportPayload {
  return {
    app: "ev-tracker",
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: "2026-12-18T16:30:00.000Z",
    account: {
      id: "user-1",
      username: "driver1",
      email: "driver1@example.com",
    },
    settings: {
      id: "user-1",
      currencySymbol: "₺",
      defaultFuelPricePerL: 45.5,
      defaultFuelConsumptionPer100km: 7.5,
      language: "tr",
      activeVehicleId: "veh-1",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    counts: {
      vehicles: 1,
      chargingSessions: 2,
      journeys: 1,
      expenses: 1,
      trips: 1,
      providers: 1,
    },
    vehicles: [
      {
        id: "veh-1",
        name: "Daily EV",
        make: "Tesla",
        model: "Model Y",
        year: 2024,
        batteryCapacityKwh: 75,
        initialOdometerKm: 1000,
        currentOdometerKm: 12500,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ],
    providers: [
      {
        id: "prov-1",
        name: "ZES",
        type: "FAST_CHARGER",
        pricePerKwhDefault: 12.5,
        stationCount: 500,
        isDeleted: false,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    chargingSessions: [
      {
        id: "sess-1",
        vehicleId: "veh-1",
        vehicleName: "Daily EV",
        providerId: "prov-1",
        providerName: "ZES",
        journeyId: "jrn-1",
        journeyName: "Istanbul to Ankara",
        date: "2026-11-10T10:00:00.000Z",
        energyChargedKwh: 42.5,
        cost: 531.25,
        pricePerKwh: 12.5,
        startBatteryPct: 20,
        endBatteryPct: 80,
        chargingType: "DC",
        odometerKm: 12100,
        durationMinutes: 35,
        location: "Bolu Highway",
        notes: "Fast top-up",
        createdAt: "2026-11-10T10:00:00.000Z",
        updatedAt: "2026-11-10T10:00:00.000Z",
      },
      {
        id: "sess-2",
        vehicleId: "veh-1",
        vehicleName: "Daily EV",
        providerId: null,
        providerName: null,
        journeyId: null,
        journeyName: null,
        date: "2026-11-15T22:00:00.000Z",
        energyChargedKwh: 20,
        cost: 60,
        pricePerKwh: 3,
        startBatteryPct: 50,
        endBatteryPct: 78,
        chargingType: "AC",
        odometerKm: 12500,
        durationMinutes: 180,
        location: "Home",
        notes: null,
        createdAt: "2026-11-15T22:00:00.000Z",
        updatedAt: "2026-11-15T22:00:00.000Z",
      },
    ],
    journeys: [
      {
        id: "jrn-1",
        vehicleId: "veh-1",
        vehicleName: "Daily EV",
        name: "Istanbul to Ankara",
        startDate: "2026-11-10T08:00:00.000Z",
        endDate: "2026-11-10T14:00:00.000Z",
        startOdometerKm: 11850,
        endOdometerKm: 12300,
        distanceKm: 450,
        startBatteryPct: 95,
        endBatteryPct: 25,
        startLocation: "Istanbul",
        endLocation: "Ankara",
        isRoundTrip: false,
        isPublic: true,
        notes: "Smooth trip",
        createdAt: "2026-11-10T08:00:00.000Z",
        updatedAt: "2026-11-10T14:00:00.000Z",
      },
    ],
    expenses: [
      {
        id: "exp-1",
        vehicleId: "veh-1",
        vehicleName: "Daily EV",
        date: "2026-10-01T00:00:00.000Z",
        category: "INSURANCE",
        amount: 18000,
        title: "Annual Kasko",
        description: "Comprehensive coverage",
        odometerKm: 11000,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
      },
    ],
    trips: [
      {
        id: "trip-1",
        vehicleId: "veh-1",
        vehicleName: "Daily EV",
        date: "2026-11-12T00:00:00.000Z",
        distanceKm: 85,
        startOdometerKm: 12300,
        endOdometerKm: 12385,
        energyUsedKwh: 14.2,
        avgSpeedKmh: 72,
        notes: "Commute",
        createdAt: "2026-11-12T00:00:00.000Z",
        updatedAt: "2026-11-12T00:00:00.000Z",
      },
    ],
  };
}

describe("export-service", () => {
  it("builds timestamped backup filenames", () => {
    expect(buildExportFilename("json", "2026-12-18T16:30:00.000Z")).toBe(
      "ev-tracker-backup-2026-12-18.json"
    );
    expect(buildExportFilename("xlsx", "2026-12-18T16:30:00.000Z")).toBe(
      "ev-tracker-backup-2026-12-18.xlsx"
    );
  });

  it("builds a multi-sheet xlsx workbook compatible with the charging importer", () => {
    const payload = createSamplePayload();
    const buffer = buildExportWorkbookBuffer(payload);

    const workbook = XLSX.read(buffer, { type: "buffer" });
    expect(workbook.SheetNames).toEqual([
      "Charging Sessions",
      "Journeys",
      "Expenses",
      "Trips",
      "Vehicles",
      "Backup Info",
    ]);

    const parsed = parseExcelFileBuffer(buffer);
    expect(parsed.totalRows).toBe(2);
    expect(parsed.validRowsCount).toBe(2);
    expect(parsed.invalidRowsCount).toBe(0);
    expect(parsed.previewRows[0].parsed?.energyChargedKwh).toBe(42.5);
    expect(parsed.previewRows[0].parsed?.cost).toBe(531.25);
    expect(parsed.previewRows[0].parsed?.chargingType).toBe("DC");
    expect(parsed.previewRows[0].parsed?.providerName).toBe("ZES");
  });

  it("generates valid headers when all collections are empty", () => {
    const payload: UserDataExportPayload = {
      ...createSamplePayload(),
      counts: {
        vehicles: 0,
        chargingSessions: 0,
        journeys: 0,
        expenses: 0,
        trips: 0,
        providers: 0,
      },
      vehicles: [],
      providers: [],
      chargingSessions: [],
      journeys: [],
      expenses: [],
      trips: [],
    };

    const buffer = buildExportWorkbookBuffer(payload);
    const workbook = XLSX.read(buffer, { type: "buffer" });
    expect(workbook.SheetNames.length).toBe(6);

    const sessionsSheet = workbook.Sheets["Charging Sessions"];
    const headerRow = XLSX.utils.sheet_to_json<string[]>(sessionsSheet, { header: 1 })[0];
    expect(headerRow).toContain("Date");
    expect(headerRow).toContain("Energy (kWh)");
    expect(headerRow).toContain("Cost");
  });
});
