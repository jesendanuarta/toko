
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { shopeeSchema } from "@/lib/shopee-validation";

class ShopeeError extends Error {}

// ==============================
// GET RIWAYAT SHOPEE
// ==============================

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
        channel: "SHOPEE",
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
      {
        message:
          "Gagal mengambil penjualan Shopee",
      },
      { status: 500 }
    );

  }
}

// ==============================
// POST PENJUALAN SHOPEE
// ==============================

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

    const validation =
      shopeeSchema.safeParse(body);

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

    const orderNumber =
      data.orderNumber.toUpperCase();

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
      `SP-${date}-${randomUUID()}`;

    // ==============================
    // DATABASE TRANSACTION
    // ==============================

    const result = await prisma.$transaction(

      async (tx) => {

        // CEK NOMOR PESANAN GANDA

        const existingOrder =
          await tx.sale.findUnique({

            where: {
              orderNumber,
            },

          });

        if (existingOrder) {
          throw new ShopeeError(
            "Nomor pesanan Shopee sudah terdaftar"
          );
        }

        let subtotal =
          new Prisma.Decimal(0);

        let totalCost =
          new Prisma.Decimal(0);

        // ==============================
        // BUAT TRANSAKSI
        // ==============================

        const sale = await tx.sale.create({

          data: {

            invoiceNumber,

            orderNumber,

            channel: "SHOPEE",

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

        const sortedItems =
          [...data.items].sort(
            (a, b) =>
              a.productId - b.productId
          );

        // ==============================
        // PROSES BARANG
        // ==============================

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
            throw new ShopeeError(
              "Barang tidak ditemukan atau tidak aktif"
            );
          }

          let unitName =
            product.baseUnit.name;

          let conversion = 1;

          // HARGA DEFAULT SHOPEE

          let sellingPrice =
            new Prisma.Decimal(
              product.shopeePrice
            );

          // ==============================
          // KONVERSI SATUAN
          // ==============================

          if (
            item.unitId !== product.baseUnitId
          ) {

            const productUnit =
              product.units.find(
                (unit) =>
                  unit.unitId === item.unitId
              );

            if (!productUnit) {
              throw new ShopeeError(
                `Satuan ${product.name} tidak ditemukan`
              );
            }

            unitName =
              productUnit.unit.name;

            conversion =
              productUnit.conversion;

            sellingPrice =
              new Prisma.Decimal(
                productUnit.shopeePrice
              );

          }

          // HARGA TRANSAKSI OPSIONAL

          if (
            item.specialPrice !== undefined
          ) {

            sellingPrice =
              new Prisma.Decimal(
                item.specialPrice
              );

          }

          sellingPrice =
            sellingPrice.toDecimalPlaces(2);

          // VALIDASI HARGA

          if (sellingPrice.lte(0)) {
            throw new ShopeeError(
              `Harga Shopee ${product.name} belum diatur`
            );
          }

          if (
            !Number.isInteger(conversion) ||
            conversion < 1
          ) {
            throw new ShopeeError(
              "Konversi satuan tidak valid"
            );
          }

          // ==============================
          // HITUNG STOK
          // ==============================

          const baseQuantity =
            item.quantity * conversion;

          if (
            !Number.isSafeInteger(baseQuantity) ||
            baseQuantity <= 0 ||
            baseQuantity > 2147483647
          ) {
            throw new ShopeeError(
              "Jumlah barang tidak valid"
            );
          }

          if (product.stock < baseQuantity) {
            throw new ShopeeError(
              `Stok ${product.name} tidak mencukupi`
            );
          }

          // ==============================
          // HITUNG MODAL DAN PENJUALAN
          // ==============================

          const costPerUnit =
            new Prisma.Decimal(
              product.costPrice
            )
              .mul(conversion)
              .toDecimalPlaces(2);

          const itemSubtotal =
            sellingPrice
              .mul(item.quantity)
              .toDecimalPlaces(2);

          const itemCost =
            costPerUnit
              .mul(item.quantity)
              .toDecimalPlaces(2);

          // SIMPAN DETAIL BARANG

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

          // ==============================
          // KURANGI STOK
          // ==============================

          const stockBefore =
            product.stock;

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
            throw new ShopeeError(
              `Stok ${product.name} berubah. Silakan ulangi.`
            );
          }

          // ==============================
          // SIMPAN MUTASI STOK
          // ==============================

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
                `Penjualan Shopee ${orderNumber}`,

            },

          });

          subtotal =
            subtotal.add(itemSubtotal);

          totalCost =
            totalCost.add(itemCost);

        }

        // ==============================
        // HITUNG POTONGAN SHOPEE
        // ==============================

        const discount =
          new Prisma.Decimal(data.discount)
            .toDecimalPlaces(2);

        const adminFee =
          new Prisma.Decimal(data.adminFee)
            .toDecimalPlaces(2);

        const serviceFee =
          new Prisma.Decimal(data.serviceFee)
            .toDecimalPlaces(2);

        const otherFee =
          new Prisma.Decimal(data.otherFee)
            .toDecimalPlaces(2);

        if (discount.gt(subtotal)) {
          throw new ShopeeError(
            "Diskon melebihi subtotal"
          );
        }

        const totalFees = adminFee
          .add(serviceFee)
          .add(otherFee);

        // TOTAL PENJUALAN SETELAH DISKON

        const totalAmount =
          subtotal.sub(discount);

        // ESTIMASI DANA BERSIH

        const netRevenue =
          totalAmount.sub(totalFees);

        // LABA SETELAH POTONGAN SHOPEE

        const netProfit =
          netRevenue.sub(totalCost);

        // ==============================
        // UPDATE TRANSAKSI
        // ==============================

        const updatedSale =
          await tx.sale.update({

            where: {
              id: sale.id,
            },

            data: {

              subtotal,

              discount,

              adminFee,

              serviceFee,

              otherFee,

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

        return {

          ...updatedSale,

          totalFees,

          netRevenue,

        };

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
          "Penjualan Shopee berhasil disimpan. Stok telah dikurangi.",

        data: result,

      },

      { status: 201 }

    );

  } catch (error) {

    console.error(error);

    if (error instanceof ShopeeError) {

      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );

    }

    if (
      error instanceof
        Prisma.PrismaClientKnownRequestError
    ) {

      if (error.code === "P2002") {

        return NextResponse.json(

          {
            message:
              "Nomor pesanan atau invoice sudah terdaftar",
          },

          { status: 409 }

        );

      }

      if (error.code === "P2034") {

        return NextResponse.json(

          {
            message:
              "Terjadi perubahan stok. Silakan coba kembali.",
          },

          { status: 409 }

        );

      }

    }

    return NextResponse.json(

      {
        message:
          "Gagal menyimpan penjualan Shopee",
      },

      { status: 500 }

    );

  }

}
