
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { purchaseSchema } from "@/lib/purchase-validation";

class PurchaseError extends Error {}

// RIWAYAT PEMBELIAN

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const purchases = await prisma.purchase.findMany({
      orderBy: {
        createdAt: "desc",
      },

      include: {
        supplier: true,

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

    return NextResponse.json(purchases);

  } catch (error) {
    console.error("GET PURCHASES:", error);

    return NextResponse.json(
      { message: "Gagal mengambil data pembelian" },
      { status: 500 }
    );
  }
}

// SIMPAN PEMBELIAN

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
    const parsed = purchaseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            parsed.error.issues[0]?.message ||
            "Data pembelian tidak valid",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // NOMOR NOTA OTOMATIS

    const date = new Date()
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "");

    const invoiceNumber =
      `PB-${date}-${randomUUID()}`;

    // DATABASE TRANSACTION

    const result = await prisma.$transaction(
      async (tx) => {

        // CEK SUPPLIER

        const supplier = await tx.supplier.findUnique({
          where: {
            id: data.supplierId,
          },
        });

        if (!supplier) {
          throw new PurchaseError(
            "Supplier tidak ditemukan"
          );
        }

        // BUAT NOTA PEMBELIAN

        const purchase = await tx.purchase.create({
          data: {
            invoiceNumber,
            supplierId: data.supplierId,
            userId: session.id,
            totalAmount: 0,
            notes: data.notes || null,
          },
        });

        let totalAmount = new Prisma.Decimal(0);

        // URUTKAN BARANG UNTUK MENGURANGI KONFLIK TRANSAKSI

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
            throw new PurchaseError(
              "Barang tidak ditemukan atau tidak aktif"
            );
          }

          // KONVERSI SATUAN

          let conversion = 1;
          let unitName = product.baseUnit.name;

          if (item.unitId !== product.baseUnitId) {
            const productUnit = product.units.find(
              (unit) => unit.unitId === item.unitId
            );

            if (!productUnit) {
              throw new PurchaseError(
                `Satuan ${product.name} tidak valid`
              );
            }

            conversion = productUnit.conversion;
            unitName = productUnit.unit.name;
          }

          // HITUNG STOK DAN HARGA

          const baseQuantity =
            item.quantity * conversion;

          const price = new Prisma.Decimal(
            item.price
          ).toDecimalPlaces(2);

          const subtotal = price.mul(item.quantity);

          const stockBefore = product.stock;

          const stockAfter =
            stockBefore + baseQuantity;

          if (
            !Number.isSafeInteger(stockAfter) ||
            stockAfter > 2147483647 ||
            stockBefore < 0 ||
            conversion < 1
          ) {
            throw new PurchaseError(
              `Jumlah stok ${product.name} tidak valid`
            );
          }

          // WEIGHTED AVERAGE COST

          const oldInventoryValue =
            product.costPrice.mul(stockBefore);

          const newCostPrice = oldInventoryValue
            .add(subtotal)
            .div(stockAfter)
            .toDecimalPlaces(2);

          // SIMPAN DETAIL PEMBELIAN

          await tx.purchaseItem.create({
            data: {
              purchaseId: purchase.id,
              productId: product.id,
              unitName,
              quantity: item.quantity,
              conversion,
              baseQuantity,
              price,
              subtotal,
            },
          });

          // UPDATE STOK DAN HARGA MODAL

          await tx.product.update({
            where: {
              id: product.id,
            },

            data: {
              stock: stockAfter,
              costPrice: newCostPrice,
            },
          });

          // SIMPAN MUTASI STOK

          await tx.stockMovement.create({
            data: {
              productId: product.id,
              userId: session.id,
              type: "IN",
              quantity: baseQuantity,
              stockBefore,
              stockAfter,
              reference: invoiceNumber,

              notes:
                `Pembelian ${item.quantity} ${unitName}` +
                ` dari ${supplier.name}`,
            },
          });

          totalAmount = totalAmount.add(subtotal);
        }

        // UPDATE TOTAL NOTA

        return await tx.purchase.update({
          where: {
            id: purchase.id,
          },

          data: {
            totalAmount,
          },

          include: {
            supplier: true,
            items: true,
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
        message: "Pembelian berhasil. Stok telah ditambahkan.",
        data: result,
      },
      { status: 201 }
    );

  } catch (error) {

    if (error instanceof PurchaseError) {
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

    console.error("POST PURCHASE:", error);

    return NextResponse.json(
      { message: "Gagal menyimpan pembelian" },
      { status: 500 }
    );
  }
}
