
import { createMasterAPI } from "@/lib/master-api";

const api = createMasterAPI("category");

type Context = {
  params: Promise<{ id: string }>;
};

export async function PUT(
  request: Request,
  { params }: Context
) {
  const { id } = await params;

  return api.PUT(request, Number(id));
}

export async function DELETE(
  request: Request,
  { params }: Context
) {
  const { id } = await params;

  return api.DELETE(Number(id));
}
