
import { NextResponse } from "next/server";
import ExcelJS from "exceljs";

import { getSession } from "@/lib/session";

import {
  getReportFilters,
  generateSalesReport,
  ReportError,
} from "@/lib/sales-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const moneyFormat =
  '"Rp" #,##0.##;[Red]("Rp" #,##0.##)';

const percentFormat = "0.00%";

// =====================================
// HELPER EXCEL
// =====================================

function styleHeader(
  sheet: ExcelJS.Worksheet
) {
  const header = sheet.getRow(1);

  header.height = 28;

  header.eachCell((cell) => {
    cell.font = {
      bold: true,
      color: {
        argb: "FFFFFFFF",
      },
      size: 11,
    };

    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: {
        argb: "FF1E3A5F",
      },
    };

    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
  });

  sheet.views = [
    {
      state: "frozen",
      ySplit: 1,
    },
  ];

  sheet.autoFilter = {
    from: {
      row: 1,
      column: 1,
    },

    to: {
      row: 1,
      column: sheet.columnCount,
    },
  };
}

function styleRows(
  sheet: ExcelJS.Worksheet
) {
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    row.height = 22;

    row.eachCell((cell) => {
      cell.alignment = {
        vertical: "middle",
      };

      cell.border = {
        bottom: {
          style: "thin",
          color: {
            argb: "FFE2E8F0",
          },
        },
      };

      if (rowNumber % 2 === 0) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: "FFF1F5F9",
          },
        };
      }
    });
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function channelLabel(channel: string) {
  switch (channel) {
    case "OFFLINE":
      return "Penjualan Toko";

    case "SHOPEE":
      return "Shopee";

    default:
      return "Semua Penjualan";
  }
}

// =====================================
// EXPORT LAPORAN
// =====================================

export async function GET(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Hanya admin yang dapat export laporan",
        },
        { status: 403 }
      );
    }

    const filters = getReportFilters(request);

    const report = await generateSalesReport(
      filters
    );

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "StockStore";

    workbook.created = new Date();

    // =====================================
    // SHEET 1: RINGKASAN
    // =====================================

    const summary = workbook.addWorksheet(
      "Ringkasan"
    );

    summary.columns = [
      {
        header: "Keterangan",
        key: "label",
        width: 40,
      },
      {
        header: "Nilai",
        key: "value",
        width: 35,
      },
    ];

    summary.addRows([
      {
        label: "Nama Aplikasi",
        value: "StockStore",
      },
      {
        label: "Tanggal Awal",
        value: report.startDate,
      },
      {
        label: "Tanggal Akhir",
        value: report.endDate,
      },
      {
        label: "Channel",
        value: channelLabel(report.channel),
      },
      {
        label: "Total Transaksi",
        value: report.summary.transactions,
      },
      {
        label: "Jenis Barang Terjual",
        value: report.summary.totalProducts,
      },
    ]);

    const financialRows = [
      [
        "Penjualan Sebelum Diskon",
        report.summary.subtotal,
      ],
      [
        "Total Diskon",
        report.summary.discount,
      ],
      [
        "Omzet Setelah Diskon",
        report.summary.revenue,
      ],
      [
        "Harga Pokok Penjualan",
        report.summary.totalCost,
      ],
      [
        "Laba Kotor",
        report.summary.grossProfit,
      ],
      [
        "Biaya Admin",
        report.summary.adminFee,
      ],
      [
        "Biaya Layanan",
        report.summary.serviceFee,
      ],
      [
        "Biaya Lainnya",
        report.summary.otherFee,
      ],
      [
        "Total Biaya Marketplace",
        report.summary.totalFees,
      ],
      [
        "Pendapatan Setelah Fee",
        report.summary.netRevenue,
      ],
      [
        "Laba Penjualan",
        report.summary.netProfit,
      ],
    ];

    for (const [label, value] of financialRows) {
      const row = summary.addRow({
        label,
        value: Number(value),
      });

      row.getCell(2).numFmt = moneyFormat;

      if (label === "Laba Penjualan") {
        row.font = {
          bold: true,
        };
      }
    }

    const marginRow = summary.addRow({
      label: "Margin Penjualan",
      value: report.summary.margin / 100,
    });

    marginRow.getCell(2).numFmt =
      percentFormat;

    summary.addRow({
      label: "Catatan",
      value:
        "Laba penjualan belum dikurangi biaya operasional.",
    });

    summary.addRow({
      label: "Dibuat Oleh",
      value: session.name,
    });

    summary.addRow({
      label: "Waktu Export (WIB)",
      value: formatDate(report.generatedAt),
    });

    styleHeader(summary);
    styleRows(summary);

    // =====================================
    // SHEET 2: TRANSAKSI
    // =====================================

    const transactions =
      workbook.addWorksheet("Transaksi");

    transactions.columns = [
      {
        header: "Tanggal (WIB)",
        key: "date",
        width: 25,
      },
      {
        header: "Nomor Invoice",
        key: "invoice",
        width: 52,
      },
      {
        header: "Nomor Pesanan",
        key: "order",
        width: 28,
      },
      {
        header: "Channel",
        key: "channel",
        width: 22,
      },
      {
        header: "Pelanggan",
        key: "customer",
        width: 25,
      },
      {
        header: "Kasir",
        key: "user",
        width: 22,
      },
      {
        header: "Subtotal",
        key: "subtotal",
        width: 22,
      },
      {
        header: "Diskon",
        key: "discount",
        width: 20,
      },
      {
        header: "Omzet",
        key: "revenue",
        width: 22,
      },
      {
        header: "HPP",
        key: "cost",
        width: 22,
      },
      {
        header: "Biaya Admin",
        key: "adminFee",
        width: 20,
      },
      {
        header: "Biaya Layanan",
        key: "serviceFee",
        width: 20,
      },
      {
        header: "Biaya Lain",
        key: "otherFee",
        width: 20,
      },
      {
        header: "Total Fee",
        key: "fees",
        width: 22,
      },
      {
        header: "Laba Penjualan",
        key: "profit",
        width: 22,
      },
    ];

    for (const sale of report.transactions) {
      transactions.addRow({
        date: formatDate(sale.createdAt),

        invoice: sale.invoiceNumber,

        order: sale.orderNumber || "-",

        channel: channelLabel(sale.channel),

        customer: sale.customerName || "-",

        user: sale.user,

        subtotal: Number(sale.subtotal),

        discount: Number(sale.discount),

        revenue: Number(sale.revenue),

        cost: Number(sale.totalCost),

        adminFee: Number(sale.adminFee),

        serviceFee: Number(sale.serviceFee),

        otherFee: Number(sale.otherFee),

        fees: Number(sale.totalFees),

        profit: Number(sale.netProfit),
      });
    }

    for (const key of [
      "subtotal",
      "discount",
      "revenue",
      "cost",
      "adminFee",
      "serviceFee",
      "otherFee",
      "fees",
      "profit",
    ]) {
      transactions.getColumn(key).numFmt =
        moneyFormat;
    }

    styleHeader(transactions);
    styleRows(transactions);

    // =====================================
    // SHEET 3: DETAIL BARANG
    // =====================================

    const details = workbook.addWorksheet(
      "Detail Barang"
    );

    details.columns = [
      {
        header: "Tanggal (WIB)",
        key: "date",
        width: 25,
      },
      {
        header: "Invoice",
        key: "invoice",
        width: 52,
      },
      {
        header: "Channel",
        key: "channel",
        width: 22,
      },
      {
        header: "SKU",
        key: "sku",
        width: 20,
      },
      {
        header: "Nama Barang",
        key: "name",
        width: 35,
      },
      {
        header: "Satuan Jual",
        key: "unit",
        width: 15,
      },
      {
        header: "Qty",
        key: "quantity",
        width: 12,
      },
      {
        header: "Konversi",
        key: "conversion",
        width: 15,
      },
      {
        header: "Qty Satuan Dasar",
        key: "baseQuantity",
        width: 20,
      },
      {
        header: "Harga Modal",
        key: "costPrice",
        width: 22,
      },
      {
        header: "Harga Jual",
        key: "sellingPrice",
        width: 22,
      },
      {
        header: "Subtotal",
        key: "subtotal",
        width: 22,
      },
      {
        header: "Total HPP",
        key: "totalCost",
        width: 22,
      },
      {
        header: "Laba Kotor Barang",
        key: "profit",
        width: 25,
      },
    ];

    for (const sale of report.transactions) {
      for (const item of sale.items) {
        details.addRow({
          date: formatDate(sale.createdAt),

          invoice: sale.invoiceNumber,

          channel: channelLabel(sale.channel),

          sku: item.sku,

          name: item.name,

          unit: item.unitName,

          quantity: item.quantity,

          conversion: item.conversion,

          baseQuantity: item.baseQuantity,

          costPrice: Number(item.costPrice),

          sellingPrice:
            Number(item.sellingPrice),

          subtotal: Number(item.subtotal),

          totalCost: Number(item.totalCost),

          profit: Number(item.grossProfit),
        });
      }
    }

    for (const key of [
      "costPrice",
      "sellingPrice",
      "subtotal",
      "totalCost",
      "profit",
    ]) {
      details.getColumn(key).numFmt =
        moneyFormat;
    }

    styleHeader(details);
    styleRows(details);

    // =====================================
    // SHEET 4: BARANG TERLARIS
    // =====================================

    const products = workbook.addWorksheet(
      "Barang Terlaris"
    );

    products.columns = [
      {
        header: "Ranking",
        key: "rank",
        width: 12,
      },
      {
        header: "SKU",
        key: "sku",
        width: 20,
      },
      {
        header: "Nama Barang",
        key: "name",
        width: 40,
      },
      {
        header: "Satuan Dasar",
        key: "unit",
        width: 18,
      },
      {
        header: "Qty Terjual",
        key: "quantity",
        width: 18,
      },
      {
        header: "Jumlah Transaksi",
        key: "transactions",
        width: 20,
      },
      {
        header: "Penjualan Sebelum Diskon",
        key: "revenue",
        width: 28,
      },
      {
        header: "Total HPP",
        key: "cost",
        width: 22,
      },
      {
        header: "Laba Kotor Barang",
        key: "profit",
        width: 25,
      },
      {
        header: "Margin Kotor",
        key: "margin",
        width: 18,
      },
    ];

    report.products.forEach(
      (product, index) => {
        products.addRow({
          rank: index + 1,

          sku: product.sku,

          name: product.name,

          unit: product.baseUnit,

          quantity: product.quantity,

          transactions: product.transactions,

          revenue: Number(product.revenue),

          cost: Number(product.totalCost),

          profit: Number(product.grossProfit),

          margin: product.margin / 100,
        });
      }
    );

    for (const key of [
      "revenue",
      "cost",
      "profit",
    ]) {
      products.getColumn(key).numFmt =
        moneyFormat;
    }

    products.getColumn("margin").numFmt =
      percentFormat;

    styleHeader(products);
    styleRows(products);

    // =====================================
    // GENERATE FILE EXCEL
    // =====================================

    const buffer =
      await workbook.xlsx.writeBuffer();

    const filename =
      `Laporan_Penjualan_${report.channel}_${report.startDate}_${report.endDate}.xlsx`;

    const bytes = new Uint8Array(buffer);

    return new NextResponse(bytes, {
      status: 200,

      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

        "Content-Disposition":
          `attachment; filename="${filename}"`,

        "Cache-Control":
          "private, no-store",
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

    console.error("Export report error:", error);

    return NextResponse.json(
      {
        message: "Gagal export laporan Excel",
      },
      { status: 500 }
    );
  }
}
