import { NextRequest } from "next/server";
import {
  buildExportFilename,
  buildExportWorkbookBuffer,
  getUserDataExport,
} from "@/server/services/export-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const formatParam = request.nextUrl.searchParams.get("format")?.toLowerCase();
    const format: "json" | "xlsx" = formatParam === "xlsx" ? "xlsx" : "json";

    const payload = await getUserDataExport();
    const filename = buildExportFilename(format, payload.exportedAt);

    if (format === "xlsx") {
      const buffer = buildExportWorkbookBuffer(payload);
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const jsonBody = JSON.stringify(payload, null, 2);
    return new Response(jsonBody, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Data export failed:", err);
    return Response.json(
      { error: "Failed to export data" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
