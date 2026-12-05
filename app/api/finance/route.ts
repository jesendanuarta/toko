
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

type Period = "today" | "month" | "year" | "custom";

const Decimal = Prisma.Decimal;

// =====================================
// HELPER TANGGAL
// =====================================

function getJakartaDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function nextDay(value: string) {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
}

function nextMonth(value: string) {
  const date = new Date(`${value}-01T00:00:00Z`);

  date.setUTCMonth(date.getUTCMonth() + 1);

  return date.toISOString().slice(0, 7);
}

function money(value: Prisma.Decimal) {
  return value.toFixed(2);
}

// =====================================
// PERHITUNGAN PENJUALAN
// =====================================

function createTotals() {
  return {
    transactions: 0,
    subtotal: new Decimal(0),
    discount: new Decimal(0),
    revenue: new Decimal(0),
    totalCost: new Decimal(0),
    adminFee: new Decimal(0),
    serviceFee: new Decimal(0),
    otherFee: new Decimal(0),
  };
}

type Totals = ReturnType<typeof createTotals>;

type SaleData = {
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  adminFee: Prisma.Decimal;
  serviceFee: Prisma.Decimal;
  otherFee: Prisma.Decimal;
};

function addSale(totals: Totals, sale: SaleData) {
  totals.transactions += 1;

  totals.subtotal = totals.subtotal.plus(sale.subtotal);
  totals.discount = totals.discount.plus(sale.discount);
  totals.revenue = totals.revenue.plus(sale.totalAmount);
  totals.totalCost = totals.totalCost.plus(sale.totalCost);

  totals.adminFee = totals.adminFee.plus(sale.adminFee);
  totals.serviceFee = totals.serviceFee.plus(sale.serviceFee);
  totals.otherFee = totals.otherFee.plus(sale.otherFee);
}

function formatTotals(totals: Totals) {
  const totalFees = totals.adminFee
    .plus(totals.serviceFee)
    .plus(totals.otherFee);

  const netRevenue = totals.revenue.minus(totalFees);

  const grossProfit = totals.revenue.minus(
    totals.totalCost
  );

  const netProfit = netRevenue.minus(
    totals.totalCost
  );

  const margin = totals.revenue.gt(0)
    ? netProfit
        .div(totals.revenue)
        .mul(100)
        .toDecimalPlaces(2)
        .toNumber()
    : 0;

  return {
    transactions: totals.transactions,

    subtotal: money(totals.subtotal),
    discount: money(totals.discount),
    revenue: money(totals.revenue),
    totalCost: money(totals.totalCost),

    adminFee: money(totals.adminFee),
    serviceFee: money(totals.serviceFee),
    otherFee: money(totals.otherFee),

    totalFees: money(totalFees),
    netRevenue: money(netRevenue),
    grossProfit: money(grossProfit),
    netProfit: money(netProfit),

    margin,
  };
}

// =====================================
// KATEGORI PENGELUARAN
// =====================================

const expenseLabels: Record<string, string> = {
  UTILITIES: "Listrik dan Air",
  SALARY: "Gaji Karyawan",
  RENT: "Sewa Toko",
  TRANSPORT: "Transportasi",
  PACKAGING: "Packing",
  INTERNET: "Internet",
  MAINTENANCE: "Perawatan",
  TAX: "Pajak",
  OTHER: "Lainnya",
};

// =====================================
// GET LAPORAN KEUANGAN
// =====================================

export async function GET(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        { message: "Hanya admin yang dapat mengakses keuangan" },
        { status: 403 }
      );
    }

    // =====================================
    // FILTER PERIODE
    // =====================================

    const { searchParams } = new URL(request.url);

    const period = (
      searchParams.get("period") || "month"
    ) as Period;

    if (
      !["today", "month", "year", "custom"].includes(period)
    ) {
      return NextResponse.json(
        { message: "Periode tidak valid" },
        { status: 400 }
      );
    }

    const today = getJakartaDate();

    let startDate = today;
    let endDate = today;

    switch (period) {
      case "today":
        startDate = today;
        break;

      case "month":
        startDate = `${today.slice(0, 7)}-01`;
        break;

      case "year":
        startDate = `${today.slice(0, 4)}-01-01`;
        break;

      case "custom":
        startDate = searchParams.get("startDate") || "";
        endDate = searchParams.get("endDate") || "";
        break;
    }

    if (
      !isValidDate(startDate) ||
      !isValidDate(endDate) ||
      startDate > endDate
    ) {
      return NextResponse.json(
        { message: "Rentang tanggal tidak valid" },
        { status: 400 }
      );
    }

    const start = new Date(
      `${startDate}T00:00:00+07:00`
    );

    const end = new Date(
      `${nextDay(endDate)}T00:00:00+07:00`
    );

    const totalDays =
      (end.getTime() - start.getTime()) / 86400000;

    if (totalDays > 3660) {
      return NextResponse.json(
        { message: "Rentang tanggal maksimal 3660 hari" },
        { status: 400 }
      );
    }

    const dateFilter = {
      gte: start,
      lt: end,
    };

    // =====================================
    // AMBIL DATA DATABASE
    // =====================================

    const [
      sales,
      purchases,
      products,
      expenses,
    ] = await prisma.$transaction(
      [
        prisma.sale.findMany({
          where: {
            status: "COMPLETED",
            createdAt: dateFilter,
          },

          select: {
            id: true,
            channel: true,
            subtotal: true,
            discount: true,
            totalAmount: true,
            totalCost: true,
            adminFee: true,
            serviceFee: true,
            otherFee: true,
            createdAt: true,
          },

          orderBy: {
            createdAt: "asc",
          },
        }),

        prisma.purchase.aggregate({
          where: {
            createdAt: dateFilter,
          },

          _sum: {
            totalAmount: true,
          },

          _count: {
            id: true,
          },
        }),

        prisma.product.findMany({
          select: {
            id: true,
            name: true,
            sku: true,
            stock: true,
            minimumStock: true,
            costPrice: true,
            sellingPrice: true,
            shopeePrice: true,
            isActive: true,
          },
        }),

        prisma.expense.findMany({
          where: {
            expenseDate: dateFilter,
          },

          select: {
            id: true,
            title: true,
            category: true,
            amount: true,
            expenseDate: true,
          },

          orderBy: {
            expenseDate: "asc",
          },
        }),
      ],

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.RepeatableRead,
      }
    );

    // =====================================
    // HITUNG PENJUALAN
    // =====================================

    const allTotals = createTotals();
    const offlineTotals = createTotals();
    const shopeeTotals = createTotals();

    for (const sale of sales) {
      addSale(allTotals, sale);

      if (sale.channel === "OFFLINE") {
        addSale(offlineTotals, sale);
      }

      if (sale.channel === "SHOPEE") {
        addSale(shopeeTotals, sale);
      }
    }

    const summary = formatTotals(allTotals);
    const offline = formatTotals(offlineTotals);
    const shopee = formatTotals(shopeeTotals);

    // =====================================
    // HITUNG BIAYA OPERASIONAL
    // =====================================

    let totalExpenses = new Decimal(0);

    const expenseMap = new Map<
      string,
      {
        amount: Prisma.Decimal;
        transactions: number;
      }
    >();

    for (const expense of expenses) {
      totalExpenses = totalExpenses.plus(
        expense.amount
      );

      const current = expenseMap.get(
        expense.category
      ) || {
        amount: new Decimal(0),
        transactions: 0,
      };

      current.amount = current.amount.plus(
        expense.amount
      );

      current.transactions += 1;

      expenseMap.set(expense.category, current);
    }

    const expenseCategories = Array.from(
      expenseMap.entries()
    )
      .map(([category, item]) => ({
        category,

        label: expenseLabels[category] || category,

        amount: money(item.amount),

        transactions: item.transactions,

        percentage: totalExpenses.gt(0)
          ? item.amount
              .div(totalExpenses)
              .mul(100)
              .toDecimalPlaces(2)
              .toNumber()
          : 0,
      }))
      .sort(
        (a, b) => Number(b.amount) - Number(a.amount)
      );

    // =====================================
    // LABA SETELAH OPERASIONAL
    // =====================================

    const salesProfit = new Decimal(
      summary.netProfit
    );

    const finalProfit = salesProfit.minus(
      totalExpenses
    );

    const finalMargin = allTotals.revenue.gt(0)
      ? finalProfit
          .div(allTotals.revenue)
          .mul(100)
          .toDecimalPlaces(2)
          .toNumber()
      : 0;

    // =====================================
    // HITUNG NILAI PERSEDIAAN
    // =====================================

    let totalCostValue = new Decimal(0);
    let totalSellingValue = new Decimal(0);
    let totalShopeeValue = new Decimal(0);

    let activeProducts = 0;
    let inactiveProducts = 0;
    let productsWithStock = 0;
    let lowStockProducts = 0;
    let outOfStockProducts = 0;

    for (const product of products) {
      const stock = new Decimal(product.stock);

      totalCostValue = totalCostValue.plus(
        product.costPrice.mul(stock)
      );

      totalSellingValue = totalSellingValue.plus(
        product.sellingPrice.mul(stock)
      );

      totalShopeeValue = totalShopeeValue.plus(
        product.shopeePrice.mul(stock)
      );

      if (product.stock > 0) {
        productsWithStock += 1;
      }

      if (product.isActive) {
        activeProducts += 1;

        if (product.stock <= 0) {
          outOfStockProducts += 1;
        } else if (
          product.stock <= product.minimumStock
        ) {
          lowStockProducts += 1;
        }
      } else {
        inactiveProducts += 1;
      }
    }

    // =====================================
    // GRAFIK PENJUALAN DAN PENGELUARAN
    // =====================================

    const chartMode =
      totalDays > 92 ? "monthly" : "daily";

    type ChartTotals = {
      transactions: number;
      revenue: Prisma.Decimal;
      totalCost: Prisma.Decimal;
      totalFees: Prisma.Decimal;
      netProfit: Prisma.Decimal;
      operatingExpenses: Prisma.Decimal;
    };

    function createChartTotals(): ChartTotals {
      return {
        transactions: 0,
        revenue: new Decimal(0),
        totalCost: new Decimal(0),
        totalFees: new Decimal(0),
        netProfit: new Decimal(0),
        operatingExpenses: new Decimal(0),
      };
    }

    const chartMap = new Map<string, ChartTotals>();

    // Isi periode kosong agar grafik tetap lengkap.

    if (chartMode === "daily") {
      let cursor = startDate;

      while (cursor <= endDate) {
        chartMap.set(cursor, createChartTotals());
        cursor = nextDay(cursor);
      }
    } else {
      let cursor = startDate.slice(0, 7);
      const lastMonth = endDate.slice(0, 7);

      while (cursor <= lastMonth) {
        chartMap.set(cursor, createChartTotals());
        cursor = nextMonth(cursor);
      }
    }

    function getChartKey(date: Date) {
      const day = getJakartaDate(date);

      return chartMode === "monthly"
        ? day.slice(0, 7)
        : day;
    }

    // Masukkan transaksi penjualan ke grafik.

    for (const sale of sales) {
      const key = getChartKey(sale.createdAt);

      const item =
        chartMap.get(key) || createChartTotals();

      const fees = sale.adminFee
        .plus(sale.serviceFee)
        .plus(sale.otherFee);

      const profit = sale.totalAmount
        .minus(sale.totalCost)
        .minus(fees);

      item.transactions += 1;

      item.revenue = item.revenue.plus(
        sale.totalAmount
      );

      item.totalCost = item.totalCost.plus(
        sale.totalCost
      );

      item.totalFees = item.totalFees.plus(fees);

      item.netProfit = item.netProfit.plus(profit);

      chartMap.set(key, item);
    }

    // Masukkan biaya operasional ke grafik.

    for (const expense of expenses) {
      const key = getChartKey(expense.expenseDate);

      const item =
        chartMap.get(key) || createChartTotals();

      item.operatingExpenses =
        item.operatingExpenses.plus(expense.amount);

      chartMap.set(key, item);
    }

    const chart = Array.from(chartMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, item]) => ({
        date,

        transactions: item.transactions,

        revenue: item.revenue.toNumber(),

        totalCost: item.totalCost.toNumber(),

        totalFees: item.totalFees.toNumber(),

        netProfit: item.netProfit.toNumber(),

        operatingExpenses:
          item.operatingExpenses.toNumber(),

        finalProfit: item.netProfit
          .minus(item.operatingExpenses)
          .toNumber(),
      }));

    // =====================================
    // RESPONSE
    // =====================================

    return NextResponse.json({
      period,
      startDate,
      endDate,

      summary: {
        ...summary,

        operatingExpenses: money(totalExpenses),

        finalProfit: money(finalProfit),

        finalMargin,
      },

      channels: {
        offline,
        shopee,
      },

      expenses: {
        transactions: expenses.length,

        totalAmount: money(totalExpenses),

        categories: expenseCategories,
      },

      purchases: {
        transactions: purchases._count.id,

        totalAmount: money(
          purchases._sum.totalAmount ||
          new Decimal(0)
        ),
      },

      inventory: {
        totalProducts: products.length,

        activeProducts,
        inactiveProducts,
        productsWithStock,
        lowStockProducts,
        outOfStockProducts,

        totalCostValue: money(totalCostValue),

        totalSellingValue: money(totalSellingValue),

        totalShopeeValue: money(totalShopeeValue),

        potentialGrossProfit: money(
          totalSellingValue.minus(totalCostValue)
        ),

        potentialShopeeGrossProfit: money(
          totalShopeeValue.minus(totalCostValue)
        ),
      },

      chartMode,
      chart,

      generatedAt: new Date().toISOString(),
    });

  } catch (error) {
    console.error("Finance API error:", error);

    return NextResponse.json(
      {
        message: "Gagal mengambil laporan keuangan",
      },
      { status: 500 }
    );
  }
}
