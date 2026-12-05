
import { z } from "zod";

export const expenseCategories = [
  "UTILITIES",
  "SALARY",
  "RENT",
  "TRANSPORT",
  "PACKAGING",
  "INTERNET",
  "MAINTENANCE",
  "TAX",
  "OTHER",
] as const;

export const expensePaymentMethods = [
  "CASH",
  "TRANSFER",
  "QRIS",
  "OTHER",
] as const;

// =====================================
// VALIDASI TANGGAL
// =====================================

export function isValidExpenseDate(
  value: string
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

// =====================================
// VALIDASI PENGELUARAN
// =====================================

export const expenseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Nama pengeluaran wajib diisi")
    .max(150),

  category: z.enum(expenseCategories),

  amount: z
    .number()
    .finite()
    .min(0.01, "Nominal harus lebih dari Rp0")
    .max(1000000000000),

  paymentMethod: z
    .enum(expensePaymentMethods)
    .default("CASH"),

  expenseDate: z
    .string()
    .refine(
      isValidExpenseDate,
      "Tanggal pengeluaran tidak valid"
    ),

  reference: z
    .string()
    .trim()
    .max(150)
    .optional(),

  notes: z
    .string()
    .trim()
    .max(1000)
    .optional(),
});
