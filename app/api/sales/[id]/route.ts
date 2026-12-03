
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { saleSchema } from "@/lib/sale-validation";

class SaleError extends Error {}

// RIWAYAT PENJUALAN OFFLINE

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const sales = await prisma.sale.findMany({
      where: {
        channel: "OFFLINE",
      },

      orderBy: {
        createdAt: "desc",
      },

      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },

        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(sales);

  } catch (error) {
    console.error("GET SALES:", error);

    return NextResponse.json(
      { message: "Gagal mengambil data penjualan" },
      { status: 500 }
    );
  }
}

// SIMPAN TRANSAKSI PENJUALAN

export async function POST(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = saleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            parsed.error.issues[0]?.message ||
            "Data penjualan tidak valid",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // NOMOR NOTA OTOMATIS

    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(new Date())
      .replace(/-/g, "");

    const invoiceNumber =
      `PJ-${date}-${randomUUID()}`;

    // DATABASE TRANSACTION

    const result = await prisma.$transaction(
      async (tx) => {

        // BUAT NOTA PENJUALAN

        const sale = await tx.sale.create({
          data: {
            invoiceNumber,
            channel: "OFFLINE",
            status: "COMPLETED",

            customerName:
              data.customerName || null,

            userId: session.id,

            notes: data.notes || null,

            subtotal: 0,
            discount: 0,
            adminFee: 0,
            serviceFee: 0,
            otherFee: 0,
            totalAmount: 0,
            totalCost: 0,
            netProfit: 0,
          },
        });

        let subtotal = new Prisma.Decimal(0);
        let totalCost = new Prisma.Decimal(0);

        // URUTKAN BARANG

        const sortedItems = [...data.items].sort(
          (a, b) => a.productId - b.productId
        );

        for (const item of sortedItems) {

          // AMBIL DATA BARANG

          const product = await tx.product.findUnique({
            where: {
              id: item.productId,
            },

            include: {
              baseUnit: true,

              units: {
                include: {
                  unit: true,
                },
              },
            },
          });

          if (!product || !product.isActive) {
            throw new SaleError(
              "Barang tidak ditemukan atau tidak aktif"
            );
          }

          // SATUAN DASAR

          let conversion = 1;
          let unitName = product.baseUnit.name;
          let sellingPrice = product.sellingPrice;

          // SATUAN KONVERSI

          if (item.unitId !== product.baseUnitId) {

            const productUnit = product.units.find(
              (unit) => unit.unitId === item.unitId
            );

            if (!productUnit) {
              throw new SaleError(
                `Satuan ${product.name} tidak valid`
              );
            }

            conversion = productUnit.conversion;
            unitName = productUnit.unit.name;
            sellingPrice = productUnit.sellingPrice;
          }

          // VALIDASI KONVERSI DAN HARGA

          if (
            !Number.isInteger(conversion) ||
            conversion < 1
          ) {
            throw new SaleError(
              `Konversi ${product.name} tidak valid`
            );
          }

          if (sellingPrice.lte(0)) {
            throw new SaleError(
              `Harga jual ${product.name} belum diatur`
            );
          }

          // HITUNG STOK KELUAR

          const baseQuantity =
            item.quantity * conversion;

          if (
            !Number.isSafeInteger(baseQuantity) ||
            baseQuantity > 2147483647
          ) {
            throw new SaleError(
              `Jumlah ${product.name} tidak valid`
            );
          }

          const stockBefore = product.stock;

          if (stockBefore < baseQuantity) {
            throw new SaleError(
              `Stok ${product.name} tidak cukup. ` +
              `Tersedia ${stockBefore} ` +
              `${product.baseUnit.name}`
            );
          }

          const stockAfter =
            stockBefore - baseQuantity;

          // HITUNG MODAL DAN PENJUALAN

          const itemSubtotal = sellingPrice
            .mul(item.quantity)
            .toDecimalPlaces(2);

          const costPerUnit = product.costPrice
            .mul(conversion)
            .toDecimalPlaces(2);

          const itemCost = costPerUnit
            .mul(item.quantity);

          // SIMPAN DETAIL PENJUALAN

          await tx.saleItem.create({
            data: {
              saleId: sale.id,
              productId: product.id,

              unitName,
              quantity: item.quantity,
              conversion,
              baseQuantity,

              costPrice: costPerUnit,
              sellingPrice,
              subtotal: itemSubtotal,
            },
          });

          // KURANGI STOK

          const updated = await tx.product.updateMany({
            where: {
              id: product.id,

              stock: {
                gte: baseQuantity,
              },
            },

            data: {
              stock: {
                decrement: baseQuantity,
              },
            },
          });

          if (updated.count !== 1) {
            throw new SaleError(
              `Stok ${product.name} tidak mencukupi`
            );
          }

          // SIMPAN MUTASI STOK

          await tx.stockMovement.create({
            data: {
              productId: product.id,
              userId: session.id,
              type: "OUT",

              quantity: baseQuantity,

              stockBefore,
              stockAfter,

              reference: invoiceNumber,

              notes:
                `Penjualan offline ` +
                `${item.quantity} ${unitName}`,
            },
          });

          subtotal = subtotal.add(itemSubtotal);
          totalCost = totalCost.add(itemCost);
        }

        // HITUNG DISKON

        const discount = new Prisma.Decimal(
          data.discount
        ).toDecimalPlaces(2);

        if (discount.gt(subtotal)) {
          throw new SaleError(
            "Diskon tidak boleh melebihi subtotal"
          );
        }

        // TOTAL PEMBAYARAN

        const totalAmount = subtotal.sub(discount);

        // LABA PENJUALAN

        const netProfit = totalAmount.sub(totalCost);

        // UPDATE NOTA PENJUALAN

        return await tx.sale.update({
          where: {
            id: sale.id,
          },

          data: {
            subtotal,
            discount,
            totalAmount,
            totalCost,
            netProfit,
          },

          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },

            items: {
              include: {
                product: {
                  select: {
                    id: true,
                    name: true,
                    sku: true,
                  },
                },
              },
            },
          },
        });
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,

        maxWait: 10000,
        timeout: 30000,
      }
    );

    return NextResponse.json(
      {
        message:
          "Penjualan berhasil. Stok telah dikurangi.",

        data: result,
      },
      { status: 201 }
    );

  } catch (error) {

    if (error instanceof SaleError) {
      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        {
          message:
            "Terjadi konflik transaksi stok. Silakan coba lagi.",
        },
        { status: 409 }
      );
    }

    console.error("POST SALE:", error);

    return NextResponse.json(
      { message: "Gagal menyimpan penjualan" },
      { status: 500 }
    );
  }
}
