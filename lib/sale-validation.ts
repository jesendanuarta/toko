import { z } from "zod";

export const saleSchema = z.object({
  customerName: z.string().trim().max(150).optional(),

  discount: z.number()
    .finite()
    .nonnegative()
    .max(1000000000000)
    .default(0),

  notes: z.string().trim().max(1000).optional(),

  expectedTotal: z.number()
    .finite()
    .nonnegative()
    .optional(),

  amountReceived: z.number()
    .finite()
    .nonnegative()
    .optional(),

  items: z.array(
    z.object({
      productId: z.number().int().positive(),

      unitId: z.number().int().positive(),

      quantity: z.number()
        .int()
        .positive()
        .max(1000000),

      specialPrice: z.number()
        .finite()
        .positive()
        .max(1000000000000)
        .optional(),
    })
  )
    .min(1, "Minimal satu barang")
    .max(100),
});