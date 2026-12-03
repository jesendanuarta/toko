
import { z } from "zod";

export const purchaseSchema = z.object({
  supplierId: z.number().int().positive(),

  notes: z.string().trim().max(1000).optional(),

  items: z.array(
    z.object({
      productId: z.number().int().positive(),

      unitId: z.number().int().positive(),

      quantity: z.number().int().positive().max(1000000),

      price: z.number().finite().nonnegative().max(1000000000000),
    })
  ).min(1, "Minimal satu barang").max(100),
});
