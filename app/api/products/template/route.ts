
import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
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
        { message: "Akses ditolak" },
        { status: 403 }
      );
    }

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "StockStore";

    const sheet = workbook.addWorksheet("Data Barang");

    sheet.columns = [
      { header: "SKU", key: "sku", width: 20 },
      { header: "Barcode", key: "barcode", width: 22 },
      { header: "Nama Barang", key: "name", width: 40 },
      { header: "Kategori", key: "category", width: 25 },
      { header: "Satuan", key: "unit", width: 18 },
      { header: "Stok", key: "stock", width: 15 },
      { header: "Minimum Stok", key: "minimumStock", width: 18 },
      { header: "Harga Modal", key: "costPrice", width: 20 },
      { header: "Harga Toko", key: "sellingPrice", width: 20 },
      { header: "Harga Shopee", key: "shopeePrice", width: 20 },
      { header: "Deskripsi", key: "description", width: 40 },
    ];

    sheet.getColumn("sku").numFmt = "@";
    sheet.getColumn("barcode").numFmt = "@";

    for (const key of [
      "costPrice",
      "sellingPrice",
      "shopeePrice",
    ]) {
      sheet.getColumn(key).numFmt = "#,##0.00";
    }

    const header = sheet.getRow(1);

    header.height = 30;

    header.eachCell((cell) => {
      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
      };

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A5F" },
      };

      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
      };
    });

    sheet.views = [
      { state: "frozen", ySplit: 1 },
    ];

    const guide = workbook.addWorksheet("Panduan");

    guide.columns = [
      { header: "Kolom", key: "column", width: 25 },
      { header: "Petunjuk", key: "guide", width: 65 },
      { header: "Contoh", key: "example", width: 30 },
    ];

    guide.addRows([
      ["SKU", "Wajib, kode unik barang", "ATK001"],
      ["Barcode", "Opsional, gunakan format teks", "8991234567890"],
      ["Nama Barang", "Wajib diisi", "Pulpen Faster C6"],
      ["Kategori", "Wajib diisi", "Pulpen"],
      ["Satuan", "Wajib, satuan dasar barang", "Pcs"],
      ["Stok", "Bilangan bulat minimal 0", 120],
      ["Minimum Stok", "Bilangan bulat minimal 0", 12],
      ["Harga Modal", "Angka tanpa tulisan Rp", 1900],
      ["Harga Toko", "Angka tanpa tulisan Rp", 2500],
      ["Harga Shopee", "Angka tanpa tulisan Rp", 2800],
      ["Deskripsi", "Opsional", "Pulpen tinta hitam"],
    ]);

    guide.getRow(1).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="Template_Data_Barang.xlsx"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Template error:", error);

    return NextResponse.json(
      { message: "Gagal membuat template Excel" },
      { status: 500 }
    );
  }
}
