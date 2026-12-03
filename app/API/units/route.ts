
import { createMasterAPI } from "@/lib/master-api";

const api = createMasterAPI("unit");

export const GET = api.GET;
export const POST = api.POST;
