import { cookies } from "next/headers";
import { getDashboardData } from "@/server/services/ev-service";
import {
  calculatePeriodStats,
  getAvailablePeriodOptions,
  getSeasonForMonth,
} from "@/server/calculators/statistics";
import { PeriodFilter, SeasonKey, StatsPeriodType } from "@/types";
import { StatisticsView } from "@/components/statistics/statistics-view";
import LandingPage from "@/app/landing/page";

export const revalidate = 0;

const VALID_SEASONS: SeasonKey[] = ["SPRING", "SUMMER", "AUTUMN", "WINTER"];

export default async function StatisticsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { user, vehicle, settings, sessions } = await getDashboardData();

  if (!user) {
    return <LandingPage />;
  }

  const cookieStore = await cookies();
  const cookieLang = cookieStore.get("ev_tracker_lang")?.value;
  const lang =
    cookieLang === "tr" || cookieLang === "en"
      ? cookieLang
      : settings.language === "tr"
      ? "tr"
      : "en";

  const params = await searchParams;
  const rawPeriod = typeof params?.period === "string" ? params.period.toUpperCase() : "ALL";
  const periodType: StatsPeriodType =
    rawPeriod === "YEAR" || rawPeriod === "SEASON" || rawPeriod === "MONTH"
      ? rawPeriod
      : "ALL";

  const { availableYears } = getAvailablePeriodOptions(sessions);
  const now = new Date();
  const defaultYear = availableYears[0] || now.getFullYear();

  const rawYear = typeof params?.year === "string" ? parseInt(params.year, 10) : NaN;
  const year = !isNaN(rawYear) && rawYear >= 2000 && rawYear <= 2100 ? rawYear : defaultYear;

  const rawSeason = typeof params?.season === "string" ? params.season.toUpperCase() : "";
  const season: SeasonKey = VALID_SEASONS.includes(rawSeason as SeasonKey)
    ? (rawSeason as SeasonKey)
    : getSeasonForMonth(now.getMonth());

  const rawMonth = typeof params?.month === "string" ? parseInt(params.month, 10) : NaN;
  const month =
    !isNaN(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : now.getMonth() + 1;

  const filter: PeriodFilter =
    periodType === "ALL"
      ? { type: "ALL" }
      : periodType === "YEAR"
      ? { type: "YEAR", year }
      : periodType === "SEASON"
      ? { type: "SEASON", year, season }
      : { type: "MONTH", year, month };

  const stats = calculatePeriodStats(vehicle, sessions, filter, lang);
  const currencySymbol = settings.currencySymbol || "$";

  return <StatisticsView stats={stats} currencySymbol={currencySymbol} />;
}
