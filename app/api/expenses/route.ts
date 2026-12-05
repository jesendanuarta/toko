
import { NextResponse } from "next/server";

import {
  Prisma,
  ExpenseCategory,
} from "@prisma/client";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

import {
  expenseSchema,
  expenseCategories,
  isValidExpenseDate,
} from "@/lib/expense-validation";

// =====================================
// GET RIWAYAT PENGELUARAN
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
            "Hanya admin yang dapat mengakses pengeluaran",
        },
        { status: 403 }
      );
    }

    // =====================================
    // FILTER
    // =====================================

    const { searchParams } = new URL(
      request.url
    );

    const search =
      searchParams.get("search")?.trim() ||
      "";

    const category =
      searchParams.get("category") ||
      "ALL";

    const startDate =
      searchParams.get("startDate") ||
      "";

    const endDate =
      searchParams.get("endDate") ||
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
        { status: 400 }
      );
    }

    if (search.length > 150) {
      return NextResponse.json(
        {
          message: "Pencarian terlalu panjang",
        },
        { status: 400 }
      );
    }

    const where: Prisma.ExpenseWhereInput =
      {};

    // =====================================
    // FILTER KATEGORI
    // =====================================

    if (category !== "ALL") {
      if (
        !expenseCategories.includes(
          category as ExpenseCategory
        )
      ) {
        return NextResponse.json(
          {
            message: "Kategori tidak valid",
          },
          { status: 400 }
        );
      }

      where.category =
        category as ExpenseCategory;
    }

    // =====================================
    // FILTER PENCARIAN
    // =====================================

    if (search) {
      where.OR = [
        {
          title: {
            contains: search,
            mode: "insensitive",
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
    // FILTER TANGGAL
    // =====================================

    if (
      (startDate &&
        !isValidExpenseDate(startDate)) ||
      (endDate &&
        !isValidExpenseDate(endDate))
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

    if (startDate || endDate) {
      const dateFilter: Prisma.DateTimeFilter =
        {};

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

      where.expenseDate = dateFilter;
    }

    // =====================================
    // AMBIL DATA DATABASE
    // =====================================

    const [
      expenses,
      total,
      summary,
    ] = await prisma.$transaction(
      [
        prisma.expense.findMany({
          where,

          skip: (page - 1) * limit,

          take: limit,

          orderBy: [
            {
              expenseDate: "desc",
            },
            {
              id: "desc",
            },
          ],

          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        }),

        prisma.expense.count({
          where,
        }),

        prisma.expense.aggregate({
          where,

          _sum: {
            amount: true,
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
    // RESPONSE
    // =====================================

    return NextResponse.json({
      data: expenses,

      summary: {
        totalExpenses:
          summary._sum.amount?.toFixed(2) ||
          "0.00",

        transactions: total,
      },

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
      "Get expenses error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal mengambil data pengeluaran",
      },
      { status: 500 }
    );
  }
}

// =====================================
// POST TAMBAH PENGELUARAN
// =====================================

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
        {
          message:
            "Hanya admin yang dapat menambahkan pengeluaran",
        },
        { status: 403 }
      );
    }

    // =====================================
    // VALIDASI REQUEST
    // =====================================

    const body = await request
      .json()
      .catch(() => null);

    const validation =
      expenseSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message:
            validation.error.issues[0]
              ?.message ||
            "Data tidak valid",
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    const amount = new Prisma.Decimal(
      data.amount
    ).toDecimalPlaces(2);

    // =====================================
    // SIMPAN PENGELUARAN
    // =====================================

    const expense =
      await prisma.expense.create({
        data: {
          title: data.title,

          category: data.category,

          amount,

          paymentMethod:
            data.paymentMethod,

          expenseDate: new Date(
            `${data.expenseDate}T00:00:00+07:00`
          ),

          reference:
            data.reference || null,

          notes:
            data.notes || null,

          userId: session.id,
        },

        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

    return NextResponse.json(
      {
        message:
          "Pengeluaran berhasil ditambahkan",

        data: expense,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error(
      "Create expense error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal menambahkan pengeluaran",
      },
      { status: 500 }
    );
  }
}
