
import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import prisma from "@/lib/prisma";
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

    const products = await prisma.product.findMany({
      include: {
        category: true,
        baseUnit: true,
        units: {
          include: {
            unit: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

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
      { header: "Nilai Modal Stok", key: "stockValue", width: 22 },
      { header: "Status", key: "status", width: 15 },
    ];

    for (const product of products) {
      sheet.addRow({
        sku: product.sku,
        barcode: product.barcode || "",
        name: product.name,
        category: product.category.name,
        unit: product.baseUnit.name,
        stock: product.stock,
        minimumStock: product.minimumStock,
        costPrice: Number(product.costPrice),
        sellingPrice: Number(product.sellingPrice),
        shopeePrice: Number(product.shopeePrice),
        description: product.description || "",
        stockValue: Number(
          product.costPrice.mul(product.stock)
        ),
        status: product.isActive ? "Aktif" : "Nonaktif",
      });
    }

    sheet.getColumn("sku").numFmt = "@";
    sheet.getColumn("barcode").numFmt = "@";

    for (const key of [
      "costPrice",
      "sellingPrice",
      "shopeePrice",
      "stockValue",
    ]) {
      sheet.getColumn(key).numFmt = "#,##0.00";
    }

    const units = workbook.addWorksheet("Konversi Satuan");

    units.columns = [
      { header: "SKU", key: "sku", width: 20 },
      { header: "Nama Barang", key: "name", width: 40 },
      { header: "Satuan", key: "unit", width: 20 },
      { header: "Konversi", key: "conversion", width: 15 },
      { header: "Barcode", key: "barcode", width: 22 },
      { header: "Harga Toko", key: "sellingPrice", width: 20 },
      { header: "Harga Shopee", key: "shopeePrice", width: 20 },
    ];

    for (const product of products) {
      for (const item of product.units) {
        units.addRow({
          sku: product.sku,
          name: product.name,
          unit: item.unit.name,
          conversion: item.conversion,
          barcode: item.barcode || "",
          sellingPrice: Number(item.sellingPrice),
          shopeePrice: Number(item.shopeePrice),
        });
      }
    }

    units.getColumn("sku").numFmt = "@";
    units.getColumn("barcode").numFmt = "@";
    units.getColumn("sellingPrice").numFmt = "#,##0.00";
    units.getColumn("shopeePrice").numFmt = "#,##0.00";

    for (const worksheet of workbook.worksheets) {
      worksheet.getRow(1).height = 30;

      worksheet.getRow(1).eachCell((cell) => {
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

      worksheet.views = [
        { state: "frozen", ySplit: 1 },
      ];

      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: {
          row: 1,
          column: worksheet.columnCount,
        },
      };
    }

    const buffer = await workbook.xlsx.writeBuffer();

    const date = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Jakarta",
    }).format(new Date());

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          `attachment; filename="Data_Barang_${date}.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Export products error:", error);

    return NextResponse.json(
      { message: "Gagal export data barang" },
      { status: 500 }
    );
  }
}
