import * as XLSX from "xlsx";

export const EXPORT_SCHEMA_VERSION = 1;

export interface ExportAccount {
  id: string;
  username: string;
  email: string | null;
}

export interface ExportSettings {
  id: string;
  currencySymbol: string;
  defaultFuelPricePerL: number;
  defaultFuelConsumptionPer100km: number;
  language: string;
  activeVehicleId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportVehicle {
  id: string;
  name: string;
  make: string;
  model: string;
  year: number;
  batteryCapacityKwh: number;
  initialOdometerKm: number;
  currentOdometerKm: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExportProvider {
  id: string;
  name: string;
  type: string;
  pricePerKwhDefault: number | null;
  stationCount: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExportChargingSession {
  id: string;
  vehicleId: string;
  vehicleName: string | null;
  providerId: string | null;
  providerName: string | null;
  journeyId: string | null;
  journeyName: string | null;
  date: string;
  energyChargedKwh: number;
  cost: number;
  pricePerKwh: number;
  startBatteryPct: number | null;
  endBatteryPct: number | null;
  chargingType: string;
  odometerKm: number | null;
  durationMinutes: number | null;
  location: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportJourney {
  id: string;
  vehicleId: string;
  vehicleName: string | null;
  name: string;
  startDate: string;
  endDate: string;
  startOdometerKm: number | null;
  endOdometerKm: number | null;
  distanceKm: number | null;
  startBatteryPct: number | null;
  endBatteryPct: number | null;
  startLocation: string | null;
  endLocation: string | null;
  isRoundTrip: boolean;
  isPublic: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportExpense {
  id: string;
  vehicleId: string;
  vehicleName: string | null;
  date: string;
  category: string;
  amount: number;
  title: string;
  description: string | null;
  odometerKm: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportTrip {
  id: string;
  vehicleId: string;
  vehicleName: string | null;
  date: string;
  distanceKm: number;
  startOdometerKm: number | null;
  endOdometerKm: number | null;
  energyUsedKwh: number | null;
  avgSpeedKmh: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserDataExportPayload {
  app: "ev-tracker";
  schemaVersion: number;
  exportedAt: string;
  account: ExportAccount | null;
  settings: ExportSettings;
  counts: {
    vehicles: number;
    chargingSessions: number;
    journeys: number;
    expenses: number;
    trips: number;
    providers: number;
  };
  vehicles: ExportVehicle[];
  providers: ExportProvider[];
  chargingSessions: ExportChargingSession[];
  journeys: ExportJourney[];
  expenses: ExportExpense[];
  trips: ExportTrip[];
}

function toDateOnly(iso: string): string {
  return iso.split("T")[0] || iso;
}

/**
 * Generates a timestamped backup filename (e.g., ev-tracker-backup-2026-12-18.json).
 */
export function buildExportFilename(format: "json" | "xlsx", exportedAtIso?: string): string {
  const datePart = (exportedAtIso || new Date().toISOString()).split("T")[0];
  return `ev-tracker-backup-${datePart}.${format}`;
}

/**
 * Serializes a UserDataExportPayload into a multi-sheet Excel (.xlsx) buffer.
 * The first sheet ("Charging Sessions") uses headers directly compatible with the importer.
 */
export function buildExportWorkbookBuffer(payload: UserDataExportPayload): Buffer {
  const workbook = XLSX.utils.book_new();

  // 1. Charging Sessions first so re-importing the file via /import works out of the box
  const sessionRows = payload.chargingSessions.map((s: ExportChargingSession) => ({
    Date: toDateOnly(s.date),
    "Energy (kWh)": s.energyChargedKwh,
    Cost: s.cost,
    "Price/kWh": s.pricePerKwh,
    "Charging Type": s.chargingType,
    Provider: s.providerName ?? "",
    "Odometer (km)": s.odometerKm ?? "",
    "Start Battery (%)": s.startBatteryPct ?? "",
    "End Battery (%)": s.endBatteryPct ?? "",
    "Duration (min)": s.durationMinutes ?? "",
    Location: s.location ?? "",
    Notes: s.notes ?? "",
    Journey: s.journeyName ?? "",
    Vehicle: s.vehicleName ?? "",
    ID: s.id,
  }));
  const sessionsSheet =
    sessionRows.length > 0
      ? XLSX.utils.json_to_sheet(sessionRows)
      : XLSX.utils.aoa_to_sheet([
          [
            "Date",
            "Energy (kWh)",
            "Cost",
            "Price/kWh",
            "Charging Type",
            "Provider",
            "Odometer (km)",
            "Start Battery (%)",
            "End Battery (%)",
            "Duration (min)",
            "Location",
            "Notes",
            "Journey",
            "Vehicle",
            "ID",
          ],
        ]);
  XLSX.utils.book_append_sheet(workbook, sessionsSheet, "Charging Sessions");

  // 2. Journeys
  const journeyRows = payload.journeys.map((j: ExportJourney) => ({
    Name: j.name,
    "Start Date": toDateOnly(j.startDate),
    "End Date": toDateOnly(j.endDate),
    "Start Location": j.startLocation ?? "",
    "End Location": j.endLocation ?? "",
    "Distance (km)": j.distanceKm ?? "",
    "Start Odometer (km)": j.startOdometerKm ?? "",
    "End Odometer (km)": j.endOdometerKm ?? "",
    "Start Battery (%)": j.startBatteryPct ?? "",
    "End Battery (%)": j.endBatteryPct ?? "",
    "Round Trip": j.isRoundTrip ? "Yes" : "No",
    Public: j.isPublic ? "Yes" : "No",
    Notes: j.notes ?? "",
    Vehicle: j.vehicleName ?? "",
    ID: j.id,
  }));
  const journeysSheet =
    journeyRows.length > 0
      ? XLSX.utils.json_to_sheet(journeyRows)
      : XLSX.utils.aoa_to_sheet([
          [
            "Name",
            "Start Date",
            "End Date",
            "Start Location",
            "End Location",
            "Distance (km)",
            "Start Odometer (km)",
            "End Odometer (km)",
            "Start Battery (%)",
            "End Battery (%)",
            "Round Trip",
            "Public",
            "Notes",
            "Vehicle",
            "ID",
          ],
        ]);
  XLSX.utils.book_append_sheet(workbook, journeysSheet, "Journeys");

  // 3. Expenses
  const expenseRows = payload.expenses.map((e: ExportExpense) => ({
    Date: toDateOnly(e.date),
    Category: e.category,
    Title: e.title,
    Amount: e.amount,
    "Odometer (km)": e.odometerKm ?? "",
    Description: e.description ?? "",
    Vehicle: e.vehicleName ?? "",
    ID: e.id,
  }));
  const expensesSheet =
    expenseRows.length > 0
      ? XLSX.utils.json_to_sheet(expenseRows)
      : XLSX.utils.aoa_to_sheet([
          ["Date", "Category", "Title", "Amount", "Odometer (km)", "Description", "Vehicle", "ID"],
        ]);
  XLSX.utils.book_append_sheet(workbook, expensesSheet, "Expenses");

  // 4. Trips
  const tripRows = payload.trips.map((t: ExportTrip) => ({
    Date: toDateOnly(t.date),
    "Distance (km)": t.distanceKm,
    "Start Odometer (km)": t.startOdometerKm ?? "",
    "End Odometer (km)": t.endOdometerKm ?? "",
    "Energy Used (kWh)": t.energyUsedKwh ?? "",
    "Avg Speed (km/h)": t.avgSpeedKmh ?? "",
    Notes: t.notes ?? "",
    Vehicle: t.vehicleName ?? "",
    ID: t.id,
  }));
  const tripsSheet =
    tripRows.length > 0
      ? XLSX.utils.json_to_sheet(tripRows)
      : XLSX.utils.aoa_to_sheet([
          [
            "Date",
            "Distance (km)",
            "Start Odometer (km)",
            "End Odometer (km)",
            "Energy Used (kWh)",
            "Avg Speed (km/h)",
            "Notes",
            "Vehicle",
            "ID",
          ],
        ]);
  XLSX.utils.book_append_sheet(workbook, tripsSheet, "Trips");

  // 5. Vehicles
  const vehicleRows = payload.vehicles.map((v: ExportVehicle) => ({
    Name: v.name,
    Make: v.make,
    Model: v.model,
    Year: v.year,
    "Battery Capacity (kWh)": v.batteryCapacityKwh,
    "Initial Odometer (km)": v.initialOdometerKm,
    "Current Odometer (km)": v.currentOdometerKm,
    ID: v.id,
  }));
  const vehiclesSheet =
    vehicleRows.length > 0
      ? XLSX.utils.json_to_sheet(vehicleRows)
      : XLSX.utils.aoa_to_sheet([
          [
            "Name",
            "Make",
            "Model",
            "Year",
            "Battery Capacity (kWh)",
            "Initial Odometer (km)",
            "Current Odometer (km)",
            "ID",
          ],
        ]);
  XLSX.utils.book_append_sheet(workbook, vehiclesSheet, "Vehicles");

  // 6. Backup Info / Settings summary
  const summaryRows = [
    { Field: "App", Value: payload.app },
    { Field: "Schema Version", Value: payload.schemaVersion },
    { Field: "Exported At", Value: payload.exportedAt },
    { Field: "Username", Value: payload.account?.username ?? "Guest" },
    { Field: "Currency", Value: payload.settings.currencySymbol },
    { Field: "Language", Value: payload.settings.language },
    { Field: "Fuel Price / L", Value: payload.settings.defaultFuelPricePerL },
    { Field: "ICE Fuel Consumption (L/100km)", Value: payload.settings.defaultFuelConsumptionPer100km },
    { Field: "Vehicles Count", Value: payload.counts.vehicles },
    { Field: "Charging Sessions Count", Value: payload.counts.chargingSessions },
    { Field: "Journeys Count", Value: payload.counts.journeys },
    { Field: "Expenses Count", Value: payload.counts.expenses },
    { Field: "Trips Count", Value: payload.counts.trips },
    { Field: "Providers Count", Value: payload.counts.providers },
  ];
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Backup Info");

  const arrayBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return Buffer.from(arrayBuffer);
}
