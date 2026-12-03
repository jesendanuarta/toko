
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { z } from "zod";

type Context = {
  params: Promise<{ id: string }>;
};

const unitSchema = z.object({
  unitId: z.number().int().positive(),
  conversion: z.number().int().positive(),
  sellingPrice: z.number().finite().nonnegative(),
  shopeePrice: z.number().finite().nonnegative(),
  barcode: z.string().trim().optional(),
});

export async function GET(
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

    const units = await prisma.productUnit.findMany({
      where: { productId },
      include: {
        unit: true,
      },
      orderBy: {
        conversion: "asc",
      },
    });

    return NextResponse.json(units);

  } catch (error) {
    console.error("GET PRODUCT UNITS:", error);

    return NextResponse.json(
      { message: "Gagal mengambil satuan barang" },
      { status: 500 }
    );
  }
}

export async function POST(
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
    const parsed = unitSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Data satuan tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const product = await prisma.product.findUnique({
      where: {
        id: productId,
      },
    });

    if (!product) {
      return NextResponse.json(
        { message: "Barang tidak ditemukan" },
        { status: 404 }
      );
    }

    if (data.unitId === product.baseUnitId) {
      return NextResponse.json(
        { message: "Satuan dasar sudah tersedia" },
        { status: 400 }
      );
    }

    const unit = await prisma.unit.findUnique({
      where: {
        id: data.unitId,
      },
    });

    if (!unit) {
      return NextResponse.json(
        { message: "Satuan tidak ditemukan" },
        { status: 404 }
      );
    }

    const result = await prisma.productUnit.upsert({
      where: {
        productId_unitId: {
          productId,
          unitId: data.unitId,
        },
      },

      update: {
        conversion: data.conversion,
        sellingPrice: data.sellingPrice,
        shopeePrice: data.shopeePrice,
        barcode: data.barcode || null,
      },

      create: {
        productId,
        unitId: data.unitId,
        conversion: data.conversion,
        sellingPrice: data.sellingPrice,
        shopeePrice: data.shopeePrice,
        barcode: data.barcode || null,
      },

      include: {
        unit: true,
      },
    });

    return NextResponse.json({
      message: "Satuan berhasil disimpan",
      data: result,
    });

  } catch (error) {
    console.error("POST PRODUCT UNITS:", error);

    return NextResponse.json(
      { message: "Gagal menyimpan satuan barang" },
      { status: 500 }
    );
  }
}
