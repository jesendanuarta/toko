
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { updateProductSchema } from "@/lib/product-validation";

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
    const productId = Number(id);

    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json(
        { message: "ID barang tidak valid" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Data barang tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const existing = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!existing || !existing.isActive) {
      return NextResponse.json(
        { message: "Barang tidak ditemukan" },
        { status: 404 }
      );
    }

    if (existing.baseUnitId !== data.baseUnitId) {
      return NextResponse.json(
        { message: "Satuan dasar barang tidak boleh diubah" },
        { status: 400 }
      );
    }

    const product = await prisma.product.update({
      where: {
        id: productId,
      },
      data: {
        name: data.name,
        sku: data.sku.toUpperCase(),
        barcode: data.barcode || null,
        description: data.description || null,
        categoryId: data.categoryId,
        minimumStock: data.minimumStock,
        costPrice: data.costPrice,
        sellingPrice: data.sellingPrice,
        shopeePrice: data.shopeePrice,
      },
    });

    return NextResponse.json({
      message: "Barang berhasil diperbarui",
      product,
    });
  } catch (error) {
    console.error(error);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { message: "SKU atau barcode sudah digunakan" },
          { status: 409 }
        );
      }

      if (error.code === "P2025") {
        return NextResponse.json(
          { message: "Barang tidak ditemukan" },
          { status: 404 }
        );
      }

      if (error.code === "P2003") {
        return NextResponse.json(
          { message: "Kategori tidak valid" },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { message: "Gagal memperbarui barang" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const productId = Number(id);

    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json(
        { message: "ID barang tidak valid" },
        { status: 400 }
      );
    }

    const result = await prisma.product.updateMany({
      where: {
        id: productId,
        stock: 0,
        isActive: true,
      },
      data: {
        isActive: false,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        {
          message:
            "Barang tidak ditemukan atau masih memiliki stok",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: "Barang berhasil dinonaktifkan",
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Gagal menonaktifkan barang" },
      { status: 500 }
    );
  }
}
