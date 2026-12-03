
import { z } from "zod";

export const productSchema = z.object({
  name: z.string().trim().min(1, "Nama barang wajib diisi"),
  sku: z.string().trim().min(1, "SKU wajib diisi"),
  barcode: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),

  categoryId: z.number().int().positive(),
  baseUnitId: z.number().int().positive(),

  stock: z.number().int().min(0).max(2147483647),
  minimumStock: z.number().int().min(0).max(2147483647),

  costPrice: z.number().finite().min(0).max(999999999999),
  sellingPrice: z.number().finite().min(0).max(999999999999),
  shopeePrice: z.number().finite().min(0).max(999999999999),
});

export const updateProductSchema = productSchema.omit({
  stock: true,
});
