
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { supplierSchema } from "@/lib/supplier-validation";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const suppliers = await prisma.supplier.findMany({
      orderBy: {
        name: "asc",
      },

      include: {
        _count: {
          select: {
            purchases: true,
          },
        },
      },
    });

    return NextResponse.json(suppliers);

  } catch (error) {
    console.error("GET SUPPLIERS:", error);

    return NextResponse.json(
      { message: "Gagal mengambil data supplier" },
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

    const supplier = await prisma.supplier.create({
      data: {
        name: data.name,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
      },
    });

    return NextResponse.json(
      {
        message: "Supplier berhasil ditambahkan",
        data: supplier,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("POST SUPPLIER:", error);

    return NextResponse.json(
      { message: "Gagal menambahkan supplier" },
      { status: 500 }
    );
  }
}
