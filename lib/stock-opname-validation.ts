
import { z } from "zod";

export const stockOpnameSchema = z.object({
  productId: z
    .number()
    .int()
    .positive()
    .max(2147483647),

  expectedStock: z
    .number()
    .int()
    .nonnegative()
    .max(2147483647),

  physicalStock: z
    .number()
    .int("Stok fisik harus berupa bilangan bulat")
    .nonnegative("Stok fisik tidak boleh negatif")
    .max(2147483647),

  reason: z.enum([
    "Barang rusak",
    "Barang hilang",
    "Kesalahan pencatatan",
    "Selisih penghitungan",
    "Lainnya",
  ]),

  notes: z
    .string()
    .trim()
    .max(1000)
    .optional(),
}).superRefine((data, ctx) => {
  if (
    data.reason === "Lainnya" &&
    !data.notes?.trim()
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["notes"],
      message:
        "Catatan wajib diisi jika memilih alasan lainnya",
    });
  }
});
