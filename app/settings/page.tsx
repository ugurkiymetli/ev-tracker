import { getDashboardData } from "@/server/services/ev-service";
import { getExportCounts } from "@/server/services/export-service";
import { SettingsForms } from "@/components/settings/settings-forms";

export const revalidate = 0;

export default async function SettingsPage() {
  const [{ vehicle, settings, sessions, allProviders }, exportCounts] = await Promise.all([
    getDashboardData(),
    getExportCounts(),
  ]);

  return (
    <SettingsForms
      vehicle={vehicle}
      settings={settings}
      sessionsCount={sessions.length}
      exportCounts={exportCounts}
      providers={allProviders.map((p: { id: string; name: string; type: string }) => ({
        id: p.id,
        name: p.name,
        type: p.type,
      }))}
    />
  );
}
