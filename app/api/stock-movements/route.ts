
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

// =====================================
// VALIDASI TANGGAL
// =====================================

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

// =====================================
// SUMBER MUTASI STOK
// =====================================

function getMovementSource(
  type: string,
  reference: string | null
) {
  const ref = reference || "";

  if (type === "ADJUSTMENT") {
    return "Stock Opname";
  }

  if (type === "RETURN") {
    return "Retur";
  }

  if (ref.startsWith("PB-")) {
    return "Pembelian";
  }

  if (ref.startsWith("PJ-")) {
    return "Kasir Offline";
  }

  if (ref.startsWith("SP-")) {
    return "Shopee";
  }

  if (type === "IN") {
    return "Barang Masuk";
  }

  if (type === "OUT") {
    return "Barang Keluar";
  }

  return "Lainnya";
}

// =====================================
// GET MUTASI STOK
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

    const { searchParams } = new URL(request.url);

    const search =
      searchParams.get("search")?.trim() || "";

    const type =
      searchParams.get("type") || "ALL";

    const startDate =
      searchParams.get("startDate") || "";

    const endDate =
      searchParams.get("endDate") || "";

    const productId =
      searchParams.get("productId");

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
        { status: 400 }
      );
    }

    const skip = (page - 1) * limit;

    const where: Prisma.StockMovementWhereInput = {};

    // =====================================
    // FILTER JENIS MUTASI
    // =====================================

    if (type !== "ALL") {
      if (
        type !== "IN" &&
        type !== "OUT" &&
        type !== "ADJUSTMENT" &&
        type !== "RETURN"
      ) {
        return NextResponse.json(
          {
            message: "Jenis mutasi tidak valid",
          },
          { status: 400 }
        );
      }

      where.type = type;
    }

    // =====================================
    // FILTER PRODUCT ID
    // =====================================

    if (productId) {
      const id = Number(productId);

      if (
        !Number.isInteger(id) ||
        id <= 0 ||
        id > 2147483647
      ) {
        return NextResponse.json(
          {
            message: "Product ID tidak valid",
          },
          { status: 400 }
        );
      }

      where.productId = id;
    }

    // =====================================
    // FILTER PENCARIAN
    // =====================================

    if (search) {
      if (search.length > 150) {
        return NextResponse.json(
          {
            message: "Pencarian terlalu panjang",
          },
          { status: 400 }
        );
      }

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
    // VALIDASI TANGGAL
    // =====================================

    if (
      (startDate && !isValidDate(startDate)) ||
      (endDate && !isValidDate(endDate))
    ) {
      return NextResponse.json(
        {
          message: "Tanggal tidak valid",
        },
        { status: 400 }
      );
    }

    if (
      startDate &&
      endDate &&
      startDate > endDate
    ) {
      return NextResponse.json(
        {
          message:
            "Tanggal awal tidak boleh melebihi tanggal akhir",
        },
        { status: 400 }
      );
    }

    // =====================================
    // FILTER TANGGAL WIB
    // =====================================

    if (startDate || endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};

      if (startDate) {
        dateFilter.gte = new Date(
          `${startDate}T00:00:00+07:00`
        );
      }

      if (endDate) {
        const nextDay = new Date(
          `${endDate}T00:00:00+07:00`
        );

        nextDay.setUTCDate(
          nextDay.getUTCDate() + 1
        );

        dateFilter.lt = nextDay;
      }

      where.createdAt = dateFilter;
    }

    // =====================================
    // AMBIL DATA DARI DATABASE
    // =====================================

    const [movements, total, grouped] =
      await prisma.$transaction(
        [
          // RIWAYAT MUTASI

          prisma.stockMovement.findMany({
            where,

            skip,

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
                  stock: true,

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

          // TOTAL DATA

          prisma.stockMovement.count({
            where,
          }),

          // STATISTIK MUTASI
          // SUDAH DITAMBAHKAN ORDER BY

          prisma.stockMovement.groupBy({
            by: ["type"],

            where,

            orderBy: {
              type: "asc",
            },

            _count: {
              _all: true,
            },

            _sum: {
              stockBefore: true,
              stockAfter: true,
            },
          }),
        ],

        {
          isolationLevel:
            Prisma.TransactionIsolationLevel
              .RepeatableRead,
        }
      );

    // =====================================
    // DEFAULT STATISTIK
    // =====================================

    const summary = {
      totalMovements: total,

      stockIn: 0,
      stockOut: 0,
      adjustment: 0,
      stockReturn: 0,

      inTransactions: 0,
      outTransactions: 0,
      adjustmentTransactions: 0,
      returnTransactions: 0,
    };

    // =====================================
    // HITUNG STATISTIK MUTASI
    // =====================================

    for (const group of grouped) {
      const stockAfter =
        group._sum?.stockAfter ?? 0;

      const stockBefore =
        group._sum?.stockBefore ?? 0;

      const difference =
        stockAfter - stockBefore;

      const count =
        typeof group._count === "object" &&
        group._count !== null
          ? group._count._all ?? 0
          : 0;

      switch (group.type) {
        case "IN":
          summary.stockIn = difference;
          summary.inTransactions = count;
          break;

        case "OUT":
          summary.stockOut = -difference;
          summary.outTransactions = count;
          break;

        case "ADJUSTMENT":
          summary.adjustment = difference;
          summary.adjustmentTransactions = count;
          break;

        case "RETURN":
          summary.stockReturn = difference;
          summary.returnTransactions = count;
          break;
      }
    }

    // =====================================
    // FORMAT DATA MUTASI
    // =====================================

    const data = movements.map((movement) => ({
      ...movement,

      difference:
        movement.stockAfter -
        movement.stockBefore,

      source: getMovementSource(
        movement.type,
        movement.reference
      ),
    }));

    // =====================================
    // RESPONSE API
    // =====================================

    return NextResponse.json({
      data,

      summary,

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
      "Stock movement error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal mengambil riwayat mutasi stok",
      },
      { status: 500 }
    );
  }
}
