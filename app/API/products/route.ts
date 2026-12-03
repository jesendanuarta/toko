
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { productSchema } from "@/lib/product-validation";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const products = await prisma.product.findMany({
      where: {
        isActive: true,
      },
      include: {
        category: true,
        baseUnit: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(products);
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { message: "Gagal mengambil data barang" },
      { status: 500 }
    );
  }
}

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
    const parsed = productSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Data barang tidak valid",
          errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const product = await prisma.$transaction(
      async (tx) => {
        const newProduct = await tx.product.create({
          data: {
            name: data.name,
            sku: data.sku.toUpperCase(),
            barcode: data.barcode || null,
            description: data.description || null,
            categoryId: data.categoryId,
            baseUnitId: data.baseUnitId,
            stock: data.stock,
            minimumStock: data.minimumStock,
            costPrice: data.costPrice,
            sellingPrice: data.sellingPrice,
            shopeePrice: data.shopeePrice,
          },
        });

        if (data.stock > 0) {
          await tx.stockMovement.create({
            data: {
              productId: newProduct.id,
              userId: session.id,
              type: "IN",
              quantity: data.stock,
              stockBefore: 0,
              stockAfter: data.stock,
              notes: "Stok awal barang",
            },
          });
        }

        return newProduct;
      }
    );

    return NextResponse.json(
      {
        message: "Barang berhasil ditambahkan",
        product,
      },
      { status: 201 }
    );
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

      if (error.code === "P2003") {
        return NextResponse.json(
          { message: "Kategori atau satuan tidak valid" },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { message: "Gagal menambahkan barang" },
      { status: 500 }
    );
  }
}
