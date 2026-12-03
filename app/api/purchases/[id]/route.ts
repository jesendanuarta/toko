
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

type Context = {
  params: Promise<{ id: string }>;
};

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

    const { id } = await params;
    const purchaseId = Number(id);

    if (
      !Number.isInteger(purchaseId) ||
      purchaseId <= 0
    ) {
      return NextResponse.json(
        { message: "ID pembelian tidak valid" },
        { status: 400 }
      );
    }

    const purchase = await prisma.purchase.findUnique({
      where: {
        id: purchaseId,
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
                baseUnit: true,
              },
            },
          },
        },
      },
    });

    if (!purchase) {
      return NextResponse.json(
        { message: "Pembelian tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json(purchase);

  } catch (error) {
    console.error("GET PURCHASE DETAIL:", error);

    return NextResponse.json(
      { message: "Gagal mengambil detail pembelian" },
      { status: 500 }
    );
  }
}
