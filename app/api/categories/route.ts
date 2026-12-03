
import { createMasterAPI } from "@/lib/master-api";

const api = createMasterAPI("category");

export const GET = api.GET;
export const POST = api.POST;
