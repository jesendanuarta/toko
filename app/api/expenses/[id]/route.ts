
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

import {
  expenseSchema,
} from "@/lib/expense-validation";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

// =====================================
// VALIDASI ID
// =====================================

function isValidId(id: number) {
  return (
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
  );
}

// =====================================
// GET DETAIL PENGELUARAN
// =====================================

export async function GET(
  _request: Request,
  { params }: Context
) {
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

    const { id } = await params;

    const expenseId = Number(id);

    if (!isValidId(expenseId)) {
      return NextResponse.json(
        {
          message: "ID tidak valid",
        },
        { status: 400 }
      );
    }

    const expense =
      await prisma.expense.findUnique({
        where: {
          id: expenseId,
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

    if (!expense) {
      return NextResponse.json(
        {
          message:
            "Pengeluaran tidak ditemukan",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(expense);

  } catch (error) {
    console.error(
      "Get expense detail error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal mengambil detail pengeluaran",
      },
      { status: 500 }
    );
  }
}

// =====================================
// PUT EDIT PENGELUARAN
// =====================================

export async function PUT(
  request: Request,
  { params }: Context
) {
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

    const { id } = await params;

    const expenseId = Number(id);

    if (!isValidId(expenseId)) {
      return NextResponse.json(
        {
          message: "ID tidak valid",
        },
        { status: 400 }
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

    // =====================================
    // UPDATE DATABASE
    // =====================================

    const expense =
      await prisma.expense.update({
        where: {
          id: expenseId,
        },

        data: {
          title: data.title,

          category: data.category,

          amount: new Prisma.Decimal(
            data.amount
          ).toDecimalPlaces(2),

          paymentMethod:
            data.paymentMethod,

          expenseDate: new Date(
            `${data.expenseDate}T00:00:00+07:00`
          ),

          reference:
            data.reference || null,

          notes:
            data.notes || null,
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

    return NextResponse.json({
      message:
        "Pengeluaran berhasil diperbarui",

      data: expense,
    });

  } catch (error) {
    if (
      error instanceof
      Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        {
          message:
            "Pengeluaran tidak ditemukan",
        },
        { status: 404 }
      );
    }

    console.error(
      "Update expense error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal memperbarui pengeluaran",
      },
      { status: 500 }
    );
  }
}

// =====================================
// DELETE PENGELUARAN
// =====================================

export async function DELETE(
  _request: Request,
  { params }: Context
) {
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

    const { id } = await params;

    const expenseId = Number(id);

    if (!isValidId(expenseId)) {
      return NextResponse.json(
        {
          message: "ID tidak valid",
        },
        { status: 400 }
      );
    }

    await prisma.expense.delete({
      where: {
        id: expenseId,
      },
    });

    return NextResponse.json({
      message:
        "Pengeluaran berhasil dihapus",
    });

  } catch (error) {
    if (
      error instanceof
      Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        {
          message:
            "Pengeluaran tidak ditemukan",
        },
        { status: 404 }
      );
    }

    console.error(
      "Delete expense error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal menghapus pengeluaran",
      },
      { status: 500 }
    );
  }
}
