
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ImportProduct = {
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  unit: string;
  stock: number;
  minimumStock: number;
  costPrice: number;
  sellingPrice: number;
  shopeePrice: number;
  description: string | null;
};

type ImportResult = {
  row: number;
  sku: string;
  name: string;
  status: "SUCCESS" | "SKIPPED" | "ERROR";
  message: string;
};

const headers = [
  "SKU",
  "Barcode",
  "Nama Barang",
  "Kategori",
  "Satuan",
  "Stok",
  "Minimum Stok",
  "Harga Modal",
  "Harga Toko",
  "Harga Shopee",
  "Deskripsi",
];

function readText(cell: ExcelJS.Cell) {
  return cell.text.trim();
}

function readNumber(
  cell: ExcelJS.Cell,
  label: string,
  defaultValue = 0
) {
  if (cell.value === null || cell.text.trim() === "") {
    return defaultValue;
  }

  const value = cell.value;

  const number =
    typeof value === "number"
      ? value
      : /^\d+(\.\d+)?$/.test(cell.text.trim())
        ? Number(cell.text.trim())
        : NaN;

  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`${label} harus berupa angka positif atau nol`);
  }

  return number;
}

function validateText(
  value: string,
  label: string,
  max: number
) {
  if (!value) {
    throw new Error(`${label} wajib diisi`);
  }

  if (value.length > max) {
    throw new Error(`${label} maksimal ${max} karakter`);
  }
}

function parseRow(row: ExcelJS.Row): ImportProduct {
  const sku = readText(row.getCell(1));
  const barcode = readText(row.getCell(2));
  const name = readText(row.getCell(3));
  const category = readText(row.getCell(4));
  const unit = readText(row.getCell(5));

  const stock = readNumber(
    row.getCell(6),
    "Stok"
  );

  const minimumStock = readNumber(
    row.getCell(7),
    "Minimum stok",
    5
  );

  const costPrice = readNumber(
    row.getCell(8),
    "Harga modal"
  );

  const sellingPrice = readNumber(
    row.getCell(9),
    "Harga toko"
  );

  const shopeePrice = readNumber(
    row.getCell(10),
    "Harga Shopee"
  );

  const description = readText(row.getCell(11));

  validateText(sku, "SKU", 100);
  validateText(name, "Nama barang", 200);
  validateText(category, "Kategori", 100);
  validateText(unit, "Satuan", 100);

  if (barcode.length > 100) {
    throw new Error("Barcode terlalu panjang");
  }

  if (description.length > 1000) {
    throw new Error("Deskripsi maksimal 1000 karakter");
  }

  if (
    !Number.isInteger(stock) ||
    !Number.isInteger(minimumStock) ||
    stock > 2147483647 ||
    minimumStock > 2147483647
  ) {
    throw new Error("Stok harus berupa bilangan bulat yang valid");
  }

  if (
    [costPrice, sellingPrice, shopeePrice].some(
      (price) => price > 1000000000000
    )
  ) {
    throw new Error("Harga melebihi batas maksimal");
  }

  return {
    sku,
    barcode: barcode || null,
    name,
    category,
    unit,
    stock,
    minimumStock,
    costPrice,
    sellingPrice,
    shopeePrice,
    description: description || null,
  };
}

export async function POST(request: Request) {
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
        { message: "Hanya admin yang dapat import barang" },
        { status: 403 }
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { message: "File Excel wajib dipilih" },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      return NextResponse.json(
        { message: "File harus berformat .xlsx" },
        { status: 400 }
      );
    }

    if (file.size > 3 * 1024 * 1024) {
      return NextResponse.json(
        { message: "Ukuran file maksimal 3 MB" },
        { status: 400 }
      );
    }

    const workbook = new ExcelJS.Workbook();

    try {
      await workbook.xlsx.load(await file.arrayBuffer());
    } catch {
      return NextResponse.json(
        { message: "File Excel tidak valid atau rusak" },
        { status: 400 }
      );
    }

    const sheet = workbook.getWorksheet("Data Barang");

    if (!sheet) {
      return NextResponse.json(
        { message: 'Sheet "Data Barang" tidak ditemukan' },
        { status: 400 }
      );
    }

    if (sheet.rowCount > 501) {
      return NextResponse.json(
        { message: "Maksimal 500 baris barang per import" },
        { status: 400 }
      );
    }

    const validHeaders = headers.every(
      (header, index) =>
        readText(sheet.getRow(1).getCell(index + 1)) === header
    );

    if (!validHeaders) {
      return NextResponse.json(
        { message: "Format kolom tidak sesuai. Gunakan template StockStore." },
        { status: 400 }
      );
    }

    const results: ImportResult[] = [];

    const parsed: {
      row: number;
      product: ImportProduct;
    }[] = [];

    const seenSku = new Set<string>();
    const seenBarcode = new Set<string>();

    // VALIDASI SEMUA BARIS

    for (
      let rowNumber = 2;
      rowNumber <= sheet.rowCount;
      rowNumber++
    ) {
      const row = sheet.getRow(rowNumber);

      const empty = headers.every(
        (_, index) =>
          readText(row.getCell(index + 1)) === ""
      );

      if (empty) continue;

      try {
        const product = parseRow(row);

        if (seenSku.has(product.sku)) {
          throw new Error("SKU duplikat dalam file Excel");
        }

        if (
          product.barcode &&
          seenBarcode.has(product.barcode)
        ) {
          throw new Error("Barcode duplikat dalam file Excel");
        }

        seenSku.add(product.sku);

        if (product.barcode) {
          seenBarcode.add(product.barcode);
        }

        parsed.push({
          row: rowNumber,
          product,
        });

      } catch (error) {
        results.push({
          row: rowNumber,
          sku: readText(row.getCell(1)),
          name: readText(row.getCell(3)),
          status: "ERROR",
          message:
            error instanceof Error
              ? error.message
              : "Data tidak valid",
        });
      }
    }

    if (parsed.length === 0 && results.length === 0) {
      return NextResponse.json(
        { message: "File Excel tidak berisi data barang" },
        { status: 400 }
      );
    }

    const reference = `IMP-${randomUUID()}`;

    // PROSES IMPORT

    for (const entry of parsed) {
      const product = entry.product;

      try {
        const outcome = await prisma.$transaction(
          async (tx) => {
            const existing = await tx.product.findUnique({
              where: {
                sku: product.sku,
              },
            });

            if (existing) {
              return {
                status: "SKIPPED" as const,
                message: "SKU sudah terdaftar",
              };
            }

            if (product.barcode) {
              const [baseBarcode, unitBarcode] =
                await Promise.all([
                  tx.product.findUnique({
                    where: {
                      barcode: product.barcode,
                    },
                  }),

                  tx.productUnit.findUnique({
                    where: {
                      barcode: product.barcode,
                    },
                  }),
                ]);

              if (baseBarcode || unitBarcode) {
                return {
                  status: "ERROR" as const,
                  message: "Barcode sudah digunakan",
                };
              }
            }

            const category = await tx.category.upsert({
              where: {
                name: product.category,
              },
              update: {},
              create: {
                name: product.category,
              },
            });

            const unit = await tx.unit.upsert({
              where: {
                name: product.unit,
              },
              update: {},
              create: {
                name: product.unit,
              },
            });

            const created = await tx.product.create({
              data: {
                sku: product.sku,
                barcode: product.barcode,
                name: product.name,
                description: product.description,
                categoryId: category.id,
                baseUnitId: unit.id,
                stock: product.stock,
                minimumStock: product.minimumStock,
                costPrice: new Prisma.Decimal(
                  product.costPrice
                ).toDecimalPlaces(2),
                sellingPrice: new Prisma.Decimal(
                  product.sellingPrice
                ).toDecimalPlaces(2),
                shopeePrice: new Prisma.Decimal(
                  product.shopeePrice
                ).toDecimalPlaces(2),
                isActive: true,
              },
            });

            if (product.stock > 0) {
              await tx.stockMovement.create({
                data: {
                  productId: created.id,
                  userId: session.id,
                  type: "IN",
                  quantity: product.stock,
                  stockBefore: 0,
                  stockAfter: product.stock,
                  reference,
                  notes: "Stok awal dari import Excel",
                },
              });
            }

            return {
              status: "SUCCESS" as const,
              message: "Barang berhasil ditambahkan",
            };
          },
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,
            timeout: 10000,
          }
        );

        results.push({
          row: entry.row,
          sku: product.sku,
          name: product.name,
          ...outcome,
        });

      } catch (error) {
        console.error("Import row error:", error);

        results.push({
          row: entry.row,
          sku: product.sku,
          name: product.name,
          status: "ERROR",
          message:
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
              ? "SKU, barcode, atau data unik sudah digunakan"
              : "Gagal menyimpan barang ke database",
        });
      }
    }

    results.sort((a, b) => a.row - b.row);

    const success = results.filter(
      (item) => item.status === "SUCCESS"
    ).length;

    const skipped = results.filter(
      (item) => item.status === "SKIPPED"
    ).length;

    const failed = results.filter(
      (item) => item.status === "ERROR"
    ).length;

    return NextResponse.json({
      message: "Proses import selesai",
      reference,
      summary: {
        total: results.length,
        success,
        skipped,
        failed,
      },
      results,
    });

  } catch (error) {
    console.error("Import products error:", error);

    return NextResponse.json(
      { message: "Gagal memproses import Excel" },
      { status: 500 }
    );
  }
}
