
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

import {
  stockOpnameSchema,
} from "@/lib/stock-opname-validation";

// =====================================
// CUSTOM ERROR
// =====================================

class StockOpnameError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message);
    this.name = "StockOpnameError";
  }
}

// =====================================
// GENERATE NOMOR STOCK OPNAME
// =====================================

function generateReference() {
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
    .replace(/-/g, "");

  return `SO-${date}-${randomUUID()}`;
}

// =====================================
// GET RIWAYAT STOCK OPNAME
// =====================================

export async function GET(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          message: "Unauthorized",
        },
        {
          status: 401,
        }
      );
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Hanya admin yang dapat mengakses Stock Opname",
        },
        {
          status: 403,
        }
      );
    }

    const { searchParams } = new URL(
      request.url
    );

    const search =
      searchParams.get("search")?.trim() ||
      "";

    const page = Number(
      searchParams.get("page") || "1"
    );

    const limit = Number(
      searchParams.get("limit") || "20"
    );

    // =====================================
    // VALIDASI PAGINATION
    // =====================================

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json(
        {
          message: "Pagination tidak valid",
        },
        {
          status: 400,
        }
      );
    }

    if (search.length > 150) {
      return NextResponse.json(
        {
          message: "Pencarian terlalu panjang",
        },
        {
          status: 400,
        }
      );
    }

    // =====================================
    // FILTER DATABASE
    // =====================================

    const where: Prisma.StockMovementWhereInput =
      {
        type: "ADJUSTMENT",

        reference: {
          startsWith: "SO-",
        },
      };

    if (search) {
      where.OR = [
        {
          product: {
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
        },

        {
          product: {
            sku: {
              contains: search,
              mode: "insensitive",
            },
          },
        },

        {
          product: {
            barcode: {
              contains: search,
              mode: "insensitive",
            },
          },
        },

        {
          reference: {
            contains: search,
            mode: "insensitive",
          },
        },

        {
          notes: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }

    // =====================================
    // AMBIL RIWAYAT
    // =====================================

    const [movements, total] =
      await prisma.$transaction(
        [
          prisma.stockMovement.findMany({
            where,

            skip: (page - 1) * limit,

            take: limit,

            orderBy: [
              {
                createdAt: "desc",
              },
              {
                id: "desc",
              },
            ],

            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  barcode: true,
                  stock: true,
                  costPrice: true,
                  sellingPrice: true,

                  baseUnit: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },

              user: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          }),

          prisma.stockMovement.count({
            where,
          }),
        ],

        {
          isolationLevel:
            Prisma.TransactionIsolationLevel
              .RepeatableRead,
        }
      );

    // =====================================
    // FORMAT DATA
    // =====================================

    const data = movements.map(
      (movement) => ({
        ...movement,

        difference:
          movement.stockAfter -
          movement.stockBefore,
      })
    );

    return NextResponse.json({
      data,

      pagination: {
        page,
        limit,
        total,

        totalPages: Math.ceil(
          total / limit
        ),

        hasNextPage:
          page * limit < total,

        hasPreviousPage:
          page > 1,
      },
    });

  } catch (error) {
    console.error(
      "Get stock opname error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal mengambil riwayat Stock Opname",
      },
      {
        status: 500,
      }
    );
  }
}

// =====================================
// POST PENYESUAIAN STOK
// =====================================

export async function POST(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          message: "Unauthorized",
        },
        {
          status: 401,
        }
      );
    }

    // =====================================
    // HANYA ADMIN
    // =====================================

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Hanya admin yang dapat menyesuaikan stok",
        },
        {
          status: 403,
        }
      );
    }

    // =====================================
    // VALIDASI REQUEST
    // =====================================

    const body = await request
      .json()
      .catch(() => null);

    const validation =
      stockOpnameSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message:
            validation.error.issues[0]
              ?.message ||
            "Data tidak valid",
        },
        {
          status: 400,
        }
      );
    }

    const data = validation.data;

    const reference =
      generateReference();

    // =====================================
    // TRANSAKSI DATABASE
    // =====================================

    const result = await prisma.$transaction(
      async (tx) => {

        // =====================================
        // CARI PRODUCT
        // =====================================

        const product =
          await tx.product.findUnique({
            where: {
              id: data.productId,
            },

            include: {
              baseUnit: true,
            },
          });

        if (!product) {
          throw new StockOpnameError(
            "Barang tidak ditemukan",
            404
          );
        }

        if (!product.isActive) {
          throw new StockOpnameError(
            "Barang sudah tidak aktif"
          );
        }

        // =====================================
        // CEK STOK TERBARU
        // =====================================

        if (
          product.stock !==
          data.expectedStock
        ) {
          throw new StockOpnameError(
            "Stok sistem sudah berubah. Muat ulang data dan periksa kembali stok fisik.",
            409
          );
        }

        // =====================================
        // HITUNG SELISIH STOK
        // =====================================

        const stockBefore =
          product.stock;

        const stockAfter =
          data.physicalStock;

        const difference =
          stockAfter - stockBefore;

        if (difference === 0) {
          throw new StockOpnameError(
            "Stok fisik sudah sesuai dengan stok sistem. Tidak perlu penyesuaian."
          );
        }

        // =====================================
        // HITUNG NILAI PERSEDIAAN
        // =====================================

        const costPrice =
          new Prisma.Decimal(
            product.costPrice
          );

        const adjustmentValue =
          costPrice
            .mul(difference)
            .toDecimalPlaces(2);

        // =====================================
        // UPDATE STOK PRODUCT
        // =====================================

        const updated =
          await tx.product.updateMany({
            where: {
              id: product.id,

              stock: stockBefore,

              isActive: true,
            },

            data: {
              stock: stockAfter,
            },
          });

        if (updated.count !== 1) {
          throw new StockOpnameError(
            "Stok berubah ketika transaksi diproses. Silakan muat ulang.",
            409
          );
        }

        // =====================================
        // CATAT ALASAN DAN NILAI PENYESUAIAN
        // =====================================

        const movementNotes = [
          `Alasan: ${data.reason}`,

          `Harga modal per satuan: Rp${costPrice.toFixed(2)}`,

          `Selisih nilai persediaan: Rp${adjustmentValue.toFixed(2)}`,

          data.notes
            ? `Catatan: ${data.notes}`
            : "",
        ]
          .filter(Boolean)
          .join("\n");

        // =====================================
        // SIMPAN MUTASI STOK
        // =====================================

        const movement =
          await tx.stockMovement.create({
            data: {
              productId: product.id,

              userId: session.id,

              type: "ADJUSTMENT",

              quantity: Math.abs(
                difference
              ),

              stockBefore,

              stockAfter,

              reference,

              notes: movementNotes,
            },

            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  stock: true,
                  costPrice: true,
                  sellingPrice: true,

                  baseUnit: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },

              user: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          });

        // =====================================
        // HASIL TRANSAKSI
        // =====================================

        return {
          ...movement,

          difference,

          adjustmentValue:
            adjustmentValue.toFixed(2),

          reason: data.reason,
        };
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel
            .Serializable,

        maxWait: 10000,

        timeout: 30000,
      }
    );

    // =====================================
    // RESPONSE BERHASIL
    // =====================================

    return NextResponse.json(
      {
        message:
          "Stock Opname berhasil. Stok barang telah diperbarui.",

        data: result,
      },
      {
        status: 201,
      }
    );

  } catch (error) {

    // =====================================
    // CUSTOM ERROR
    // =====================================

    if (error instanceof StockOpnameError) {
      return NextResponse.json(
        {
          message: error.message,
        },
        {
          status: error.status,
        }
      );
    }

    // =====================================
    // PRISMA ERROR
    // =====================================

    if (
      error instanceof
      Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2034") {
        return NextResponse.json(
          {
            message:
              "Terjadi transaksi stok bersamaan. Muat ulang data sebelum mencoba kembali.",
          },
          {
            status: 409,
          }
        );
      }

      if (error.code === "P2025") {
        return NextResponse.json(
          {
            message:
              "Data barang tidak ditemukan",
          },
          {
            status: 404,
          }
        );
      }
    }

    console.error(
      "Create stock opname error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal menyimpan Stock Opname",
      },
      {
        status: 500,
      }
    );
  }
}
