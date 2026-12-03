import { z } from "zod";

const moneySchema = z.number()
  .finite()
  .nonnegative()
  .max(1000000000000);

export const shopeeSchema = z.object({

  orderNumber: z.string()
    .trim()
    .min(1, "Nomor pesanan wajib diisi")
    .max(100),

  customerName: z.string()
    .trim()
    .max(150)
    .optional(),

  discount: moneySchema.default(0),

  adminFee: moneySchema.default(0),

  serviceFee: moneySchema.default(0),

  otherFee: moneySchema.default(0),

  notes: z.string()
    .trim()
    .max(1000)
    .optional(),

  items: z.array(
    z.object({

      productId: z.number()
        .int()
        .positive(),

      unitId: z.number()
        .int()
        .positive(),

      quantity: z.number()
        .int()
        .positive()
        .max(1000000),

      specialPrice: moneySchema
        .refine(
          (value) => value > 0,
          "Harga jual harus lebih dari Rp0"
        )
        .optional(),

    })
  )
    .min(1, "Minimal satu barang")
    .max(100),

});