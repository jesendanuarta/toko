
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { z } from "zod";

type MasterType = "category" | "unit";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
});

function handleError(error: unknown) {
  console.error(error);

  if (
    error instanceof Prisma.PrismaClientKnownRequestError
  ) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { message: "Nama sudah digunakan" },
        { status: 409 }
      );
    }

    if (error.code === "P2003") {
      return NextResponse.json(
        { message: "Data masih digunakan oleh barang" },
        { status: 409 }
      );
    }

    if (error.code === "P2025") {
      return NextResponse.json(
        { message: "Data tidak ditemukan" },
        { status: 404 }
      );
    }
  }

  return NextResponse.json(
    { message: "Terjadi kesalahan pada server" },
    { status: 500 }
  );
}

export function createMasterAPI(type: MasterType) {
  return {
    async GET() {
      try {
        if (!(await getSession())) {
          return NextResponse.json(
            { message: "Unauthorized" },
            { status: 401 }
          );
        }

        const data =
          type === "category"
            ? await prisma.category.findMany({
                orderBy: { name: "asc" },
              })
            : await prisma.unit.findMany({
                orderBy: { name: "asc" },
              });

        return NextResponse.json(data);
      } catch (error) {
        return handleError(error);
      }
    },

    async POST(request: Request) {
      try {
        if (!(await getSession())) {
          return NextResponse.json(
            { message: "Unauthorized" },
            { status: 401 }
          );
        }

        const parsed = schema.safeParse(
          await request.json()
        );

        if (!parsed.success) {
          return NextResponse.json(
            { message: "Nama wajib diisi dan maksimal 100 karakter" },
            { status: 400 }
          );
        }

        const data =
          type === "category"
            ? await prisma.category.create({
                data: parsed.data,
              })
            : await prisma.unit.create({
                data: parsed.data,
              });

        return NextResponse.json(
          { message: "Data berhasil ditambahkan", data },
          { status: 201 }
        );
      } catch (error) {
        return handleError(error);
      }
    },

    async PUT(request: Request, id: number) {
      try {
        if (!(await getSession())) {
          return NextResponse.json(
            { message: "Unauthorized" },
            { status: 401 }
          );
        }

        if (!Number.isInteger(id) || id <= 0) {
          return NextResponse.json(
            { message: "ID tidak valid" },
            { status: 400 }
          );
        }

        const parsed = schema.safeParse(
          await request.json()
        );

        if (!parsed.success) {
          return NextResponse.json(
            { message: "Nama tidak valid" },
            { status: 400 }
          );
        }

        const data =
          type === "category"
            ? await prisma.category.update({
                where: { id },
                data: parsed.data,
              })
            : await prisma.unit.update({
                where: { id },
                data: parsed.data,
              });

        return NextResponse.json({
          message: "Data berhasil diperbarui",
          data,
        });
      } catch (error) {
        return handleError(error);
      }
    },

    async DELETE(id: number) {
      try {
        if (!(await getSession())) {
          return NextResponse.json(
            { message: "Unauthorized" },
            { status: 401 }
          );
        }

        if (!Number.isInteger(id) || id <= 0) {
          return NextResponse.json(
            { message: "ID tidak valid" },
            { status: 400 }
          );
        }

        if (type === "category") {
          await prisma.category.delete({
            where: { id },
          });
        } else {
          await prisma.unit.delete({
            where: { id },
          });
        }

        return NextResponse.json({
          message: "Data berhasil dihapus",
        });
      } catch (error) {
        return handleError(error);
      }
    },
  };
}
