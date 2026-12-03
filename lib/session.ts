
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function getSession() {
  const cookieStore = await cookies();

  const token = cookieStore.get(
    "stockstore_token"
  )?.value;

  if (!token) {
    return null;
  }

  const session = await verifyToken(token);

  if (!session || !Number.isInteger(session.id)) {
    return null;
  }

  return prisma.user.findUnique({
    where: {
      id: session.id,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });
}
