
import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";

import {
  getReportFilters,
  generateSalesReport,
  ReportError,
} from "@/lib/sales-report";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          message: "Unauthorized",
        },
        { status: 401 }
      );
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Hanya admin yang dapat mengakses laporan",
        },
        { status: 403 }
      );
    }

    const filters = getReportFilters(request);

    const report = await generateSalesReport(
      filters
    );

    return NextResponse.json(report, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });

  } catch (error) {
    if (error instanceof ReportError) {
      return NextResponse.json(
        {
          message: error.message,
        },
        { status: 400 }
      );
    }

    console.error("Sales report error:", error);

    return NextResponse.json(
      {
        message:
          "Gagal mengambil laporan penjualan",
      },
      { status: 500 }
    );
  }
}
