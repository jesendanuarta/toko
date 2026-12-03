
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { saleSchema } from "@/lib/sale-validation";

class SaleError extends Error {}

// GET RIWAYAT PENJUALAN OFFLINE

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
    console.error(error);

    return NextResponse.json(
      { message: "Gagal mengambil penjualan" },
      { status: 500 }
    );
  }
}

// POST TRANSAKSI PENJUALAN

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

    const validation = saleSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message:
            validation.error.issues[0].message,
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    const date = new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    )
      .format(new Date())
      .replaceAll("-", "");

    const invoiceNumber =
      `PJ-${date}-${randomUUID()}`;

    const result = await prisma.$transaction(
      async (tx) => {

        let subtotal = new Prisma.Decimal(0);
        let totalCost = new Prisma.Decimal(0);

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

        const sortedItems = [...data.items].sort(
          (a, b) => a.productId - b.productId
        );

        for (const item of sortedItems) {

          const product =
            await tx.product.findUnique({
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

          let unitName = product.baseUnit.name;

          let conversion = 1;

          let sellingPrice =
            new Prisma.Decimal(
              product.sellingPrice
            );

          // KONVERSI SATUAN

          if (item.unitId !== product.baseUnitId) {

            const productUnit = product.units.find(
              (unit) => unit.unitId === item.unitId
            );

            if (!productUnit) {
              throw new SaleError(
                `Satuan ${product.name} tidak ditemukan`
              );
            }

            unitName = productUnit.unit.name;

            conversion = productUnit.conversion;

            sellingPrice = new Prisma.Decimal(
              productUnit.sellingPrice
            );
          }

          // HARGA KHUSUS OPSIONAL

          if (item.specialPrice !== undefined) {
            sellingPrice = new Prisma.Decimal(
              item.specialPrice
            );
          }

          sellingPrice =
            sellingPrice.toDecimalPlaces(2);

          // VALIDASI HARGA DAN KONVERSI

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
              `Harga jual ${product.name} tidak valid`
            );
          }

          const baseQuantity =
            item.quantity * conversion;

          if (
            !Number.isSafeInteger(baseQuantity) ||
            baseQuantity <= 0 ||
            baseQuantity > 2147483647
          ) {
            throw new SaleError(
              "Jumlah barang tidak valid"
            );
          }

          if (product.stock < baseQuantity) {
            throw new SaleError(
              `Stok ${product.name} tidak mencukupi`
            );
          }

          // HITUNG MODAL

          const costPerUnit =
            new Prisma.Decimal(product.costPrice)
              .mul(conversion)
              .toDecimalPlaces(2);

          const itemSubtotal = sellingPrice
            .mul(item.quantity)
            .toDecimalPlaces(2);

          const itemCost = costPerUnit
            .mul(item.quantity)
            .toDecimalPlaces(2);

          // SIMPAN DETAIL TRANSAKSI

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

          const stockBefore = product.stock;

          const stockAfter =
            stockBefore - baseQuantity;

          const updated =
            await tx.product.updateMany({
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
              `Stok ${product.name} berubah. Silakan ulangi.`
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
              notes: "Penjualan Offline",
            },
          });

          subtotal = subtotal.add(itemSubtotal);

          totalCost = totalCost.add(itemCost);
        }

        // HITUNG DISKON

        const discount =
          new Prisma.Decimal(data.discount)
            .toDecimalPlaces(2);

        if (discount.gt(subtotal)) {
          throw new SaleError(
            "Diskon melebihi subtotal"
          );
        }

        const totalAmount =
          subtotal.sub(discount);

        const netProfit =
          totalAmount.sub(totalCost);

        // CEK PERUBAHAN HARGA

        if (data.expectedTotal !== undefined) {

          const expectedTotal =
            new Prisma.Decimal(data.expectedTotal)
              .toDecimalPlaces(2);

          if (!expectedTotal.equals(totalAmount)) {
            throw new SaleError(
              "Harga barang berubah. Muat ulang data kasir."
            );
          }
        }

        // VALIDASI PEMBAYARAN

        if (data.amountReceived !== undefined) {

          const amountReceived =
            new Prisma.Decimal(data.amountReceived)
              .toDecimalPlaces(2);

          if (amountReceived.lt(totalAmount)) {
            throw new SaleError(
              "Uang pembayaran tidak mencukupi"
            );
          }
        }

        // UPDATE TOTAL TRANSAKSI

        return tx.sale.update({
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

    console.error(error);

    if (error instanceof SaleError) {
      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );
    }

    if (
      error instanceof
        Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        {
          message:
            "Terjadi perubahan stok. Silakan coba kembali.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        message: "Gagal menyimpan penjualan",
      },
      { status: 500 }
    );
  }
}
