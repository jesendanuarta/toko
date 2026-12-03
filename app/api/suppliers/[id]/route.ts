
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { supplierSchema } from "@/lib/supplier-validation";
import { Prisma } from "@prisma/client";

type Context = {
  params: Promise<{ id: string }>;
};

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

    const { id } = await params;
    const supplierId = Number(id);

    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      return NextResponse.json(
        { message: "ID supplier tidak valid" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = supplierSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            parsed.error.issues[0]?.message ||
            "Data supplier tidak valid",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const supplier = await prisma.supplier.update({
      where: {
        id: supplierId,
      },

      data: {
        name: data.name,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
      },
    });

    return NextResponse.json({
      message: "Supplier berhasil diperbarui",
      data: supplier,
    });

  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { message: "Supplier tidak ditemukan" },
        { status: 404 }
      );
    }

    console.error("PUT SUPPLIER:", error);

    return NextResponse.json(
      { message: "Gagal memperbarui supplier" },
      { status: 500 }
    );
  }
}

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

    const { id } = await params;
    const supplierId = Number(id);

    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      return NextResponse.json(
        { message: "ID supplier tidak valid" },
        { status: 400 }
      );
    }

    const purchaseCount = await prisma.purchase.count({
      where: {
        supplierId,
      },
    });

    if (purchaseCount > 0) {
      return NextResponse.json(
        {
          message:
            "Supplier tidak dapat dihapus karena memiliki riwayat pembelian",
        },
        { status: 409 }
      );
    }

    await prisma.supplier.delete({
      where: {
        id: supplierId,
      },
    });

    return NextResponse.json({
      message: "Supplier berhasil dihapus",
    });

  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2025") {
        return NextResponse.json(
          { message: "Supplier tidak ditemukan" },
          { status: 404 }
        );
      }

      if (error.code === "P2003") {
        return NextResponse.json(
          { message: "Supplier masih digunakan dalam transaksi" },
          { status: 409 }
        );
      }
    }

    console.error("DELETE SUPPLIER:", error);

    return NextResponse.json(
      { message: "Gagal menghapus supplier" },
      { status: 500 }
    );
  }
}
