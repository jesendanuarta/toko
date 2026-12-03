
import { z } from "zod";

export const supplierSchema = z.object({
  name: z.string().trim().min(1, "Nama supplier wajib diisi").max(150),

  phone: z.string().trim().max(30).optional(),

  email: z
    .union([
      z.string().trim().email("Email tidak valid"),
      z.literal(""),
    ])
    .optional(),

  address: z.string().trim().max(500).optional(),
});
