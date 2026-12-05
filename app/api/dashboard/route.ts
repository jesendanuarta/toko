
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// =====================================
// HELPER TANGGAL WIB
// =====================================

const DAY_MS = 24 * 60 * 60 * 1000;

function dateKey(date: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getDateRanges() {
  const now = new Date();

  const todayKey = dateKey(now);

  const today = new Date(
    `${todayKey}T00:00:00+07:00`
  );

  const tomorrow = new Date(
    today.getTime() + DAY_MS
  );

  const monthStart = new Date(
    `${todayKey.slice(0, 7)}-01T00:00:00+07:00`
  );

  const weekStart = new Date(
    today.getTime() - 6 * DAY_MS
  );

  const queryStart = new Date(
    Math.min(
      monthStart.getTime(),
      weekStart.getTime()
    )
  );

  return {
    now,
    today,
    tomorrow,
    monthStart,
    weekStart,
    queryStart,
  };
}

// =====================================
// HELPER KEUANGAN
// =====================================

function decimal(
  value: Prisma.Decimal | number | string = 0
) {
  return new Prisma.Decimal(value);
}

function createTotals() {
  return {
    transactions: 0,
    revenue: decimal(),
    totalCost: decimal(),
    totalFees: decimal(),
    netRevenue: decimal(),
    grossProfit: decimal(),
    netProfit: decimal(),
  };
}

type Totals = ReturnType<typeof createTotals>;

type SaleData = {
  totalAmount: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  adminFee: Prisma.Decimal;
  serviceFee: Prisma.Decimal;
  otherFee: Prisma.Decimal;
};

function addSale(
  totals: Totals,
  sale: SaleData
) {
  const fees = sale.adminFee
    .plus(sale.serviceFee)
    .plus(sale.otherFee);

  const netRevenue =
    sale.totalAmount.minus(fees);

  const grossProfit =
    sale.totalAmount.minus(
      sale.totalCost
    );

  const netProfit =
    netRevenue.minus(sale.totalCost);

  totals.transactions += 1;

  totals.revenue =
    totals.revenue.plus(
      sale.totalAmount
    );

  totals.totalCost =
    totals.totalCost.plus(
      sale.totalCost
    );

  totals.totalFees =
    totals.totalFees.plus(fees);

  totals.netRevenue =
    totals.netRevenue.plus(netRevenue);

  totals.grossProfit =
    totals.grossProfit.plus(
      grossProfit
    );

  totals.netProfit =
    totals.netProfit.plus(netProfit);
}

function formatTotals(
  totals: Totals,
  expenses = decimal()
) {
  return {
    transactions: totals.transactions,

    revenue:
      totals.revenue.toFixed(2),

    totalCost:
      totals.totalCost.toFixed(2),

    totalFees:
      totals.totalFees.toFixed(2),

    netRevenue:
      totals.netRevenue.toFixed(2),

    grossProfit:
      totals.grossProfit.toFixed(2),

    netProfit:
      totals.netProfit.toFixed(2),

    expenses:
      expenses.toFixed(2),

    profitAfterExpenses:
      totals.netProfit
        .minus(expenses)
        .toFixed(2),
  };
}

// =====================================
// GET DASHBOARD
// =====================================

export async function GET() {
  try {
    // =================================
    // AUTHENTICATION
    // =================================

    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          message: "Silakan login terlebih dahulu",
        },
        {
          status: 401,
        }
      );
    }

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Dashboard keuangan hanya dapat diakses oleh admin",
        },
        {
          status: 403,
        }
      );
    }

    // =================================
    // PERIODE
    // =================================

    const {
      now,
      today,
      tomorrow,
      monthStart,
      weekStart,
      queryStart,
    } = getDateRanges();

    // =================================
    // AMBIL DATA DATABASE
    // =================================

    const [
      sales,
      products,
      expensesToday,
      expensesMonth,
      purchasesToday,
      purchasesMonth,
      recentSales,
    ] = await prisma.$transaction(
      [
        // PENJUALAN

        prisma.sale.findMany({
          where: {
            status: "COMPLETED",

            createdAt: {
              gte: queryStart,
              lt: tomorrow,
            },
          },

          select: {
            id: true,
            channel: true,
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

        // DATA BARANG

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

            category: {
              select: {
                id: true,
                name: true,
              },
            },

            baseUnit: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        }),

        // BIAYA OPERASIONAL HARI INI

        prisma.expense.aggregate({
          where: {
            expenseDate: {
              gte: today,
              lt: tomorrow,
            },
          },

          _sum: {
            amount: true,
          },
        }),

        // BIAYA OPERASIONAL BULAN INI

        prisma.expense.aggregate({
          where: {
            expenseDate: {
              gte: monthStart,
              lt: tomorrow,
            },
          },

          _sum: {
            amount: true,
          },
        }),

        // PEMBELIAN HARI INI

        prisma.purchase.aggregate({
          where: {
            createdAt: {
              gte: today,
              lt: tomorrow,
            },
          },

          _sum: {
            totalAmount: true,
          },

          _count: {
            _all: true,
          },
        }),

        // PEMBELIAN BULAN INI

        prisma.purchase.aggregate({
          where: {
            createdAt: {
              gte: monthStart,
              lt: tomorrow,
            },
          },

          _sum: {
            totalAmount: true,
          },

          _count: {
            _all: true,
          },
        }),

        // TRANSAKSI TERBARU

        prisma.sale.findMany({
          where: {
            status: "COMPLETED",
          },

          take: 10,

          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],

          select: {
            id: true,
            invoiceNumber: true,
            orderNumber: true,
            customerName: true,
            channel: true,
            totalAmount: true,
            totalCost: true,
            adminFee: true,
            serviceFee: true,
            otherFee: true,
            createdAt: true,

            user: {
              select: {
                id: true,
                name: true,
              },
            },

            _count: {
              select: {
                items: true,
              },
            },
          },
        }),
      ],

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel
            .RepeatableRead,
      }
    );

    // =================================
    // TOTAL PENJUALAN
    // =================================

    const todayTotals = createTotals();

    const monthTotals = createTotals();

    const offlineToday = createTotals();

    const shopeeToday = createTotals();

    const offlineMonth = createTotals();

    const shopeeMonth = createTotals();

    // =================================
    // GRAFIK 7 HARI TERAKHIR
    // =================================

    type ChartData = {
      date: string;
      label: string;
      offline: Prisma.Decimal;
      shopee: Prisma.Decimal;
      revenue: Prisma.Decimal;
      netProfit: Prisma.Decimal;
      transactions: number;
    };

    const chartMap = new Map<
      string,
      ChartData
    >();

    for (let i = 0; i < 7; i++) {
      const date = new Date(
        weekStart.getTime() +
          i * DAY_MS
      );

      const key = dateKey(date);

      const label =
        new Intl.DateTimeFormat(
          "id-ID",
          {
            timeZone: "Asia/Jakarta",
            weekday: "short",
            day: "numeric",
            month: "short",
          }
        ).format(date);

      chartMap.set(key, {
        date: key,
        label,
        offline: decimal(),
        shopee: decimal(),
        revenue: decimal(),
        netProfit: decimal(),
        transactions: 0,
      });
    }

    // =================================
    // HITUNG PENJUALAN
    // =================================

    for (const sale of sales) {
      const isToday =
        sale.createdAt >= today &&
        sale.createdAt < tomorrow;

      const isMonth =
        sale.createdAt >= monthStart &&
        sale.createdAt < tomorrow;

      const isOffline =
        sale.channel === "OFFLINE";

      if (isToday) {
        addSale(todayTotals, sale);

        if (isOffline) {
          addSale(offlineToday, sale);
        } else {
          addSale(shopeeToday, sale);
        }
      }

      if (isMonth) {
        addSale(monthTotals, sale);

        if (isOffline) {
          addSale(offlineMonth, sale);
        } else {
          addSale(shopeeMonth, sale);
        }
      }

      const key = dateKey(
        sale.createdAt
      );

      const chart = chartMap.get(key);

      if (chart) {
        const fees = sale.adminFee
          .plus(sale.serviceFee)
          .plus(sale.otherFee);

        const profit = sale.totalAmount
          .minus(sale.totalCost)
          .minus(fees);

        chart.transactions += 1;

        chart.revenue =
          chart.revenue.plus(
            sale.totalAmount
          );

        chart.netProfit =
          chart.netProfit.plus(profit);

        if (isOffline) {
          chart.offline =
            chart.offline.plus(
              sale.totalAmount
            );
        } else {
          chart.shopee =
            chart.shopee.plus(
              sale.totalAmount
            );
        }
      }
    }

    // =================================
    // PERSEDIAAN BARANG
    // =================================

    const activeProducts =
      products.filter(
        (product) => product.isActive
      );

    const inactiveProducts =
      products.length -
      activeProducts.length;

    const outOfStockProducts =
      activeProducts.filter(
        (product) => product.stock === 0
      );

    const lowStockProducts =
      activeProducts.filter(
        (product) =>
          product.stock > 0 &&
          product.stock <=
            product.minimumStock
      );

    const stockAlerts = [
      ...outOfStockProducts,
      ...lowStockProducts,
    ]
      .sort(
        (a, b) =>
          a.stock - b.stock ||
          a.name.localeCompare(b.name)
      )
      .slice(0, 10)
      .map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        stock: product.stock,
        minimumStock:
          product.minimumStock,
        category:
          product.category.name,
        unit:
          product.baseUnit.name,
        status:
          product.stock === 0
            ? "EMPTY"
            : "LOW",
      }));

    let totalCostValue = decimal();

    let totalSellingValue = decimal();

    let totalShopeeValue = decimal();

    // Barang nonaktif yang masih memiliki
    // stok tetap dihitung sebagai persediaan.

    for (const product of products) {
      totalCostValue =
        totalCostValue.plus(
          product.costPrice.mul(
            product.stock
          )
        );

      totalSellingValue =
        totalSellingValue.plus(
          product.sellingPrice.mul(
            product.stock
          )
        );

      totalShopeeValue =
        totalShopeeValue.plus(
          product.shopeePrice.mul(
            product.stock
          )
        );
    }

    // =================================
    // FORMAT GRAFIK
    // =================================

    const chart = Array.from(
      chartMap.values()
    ).map((item) => ({
      date: item.date,
      label: item.label,

      offline: Number(
        item.offline.toFixed(2)
      ),

      shopee: Number(
        item.shopee.toFixed(2)
      ),

      revenue: Number(
        item.revenue.toFixed(2)
      ),

      netProfit: Number(
        item.netProfit.toFixed(2)
      ),

      transactions:
        item.transactions,
    }));

    // =================================
    // FORMAT TRANSAKSI TERBARU
    // =================================

    const transactions =
      recentSales.map((sale) => {
        const fees = sale.adminFee
          .plus(sale.serviceFee)
          .plus(sale.otherFee);

        const profit = sale.totalAmount
          .minus(sale.totalCost)
          .minus(fees);

        return {
          id: sale.id,

          invoiceNumber:
            sale.invoiceNumber,

          orderNumber:
            sale.orderNumber,

          customerName:
            sale.customerName,

          channel:
            sale.channel,

          totalAmount:
            sale.totalAmount.toFixed(2),

          totalCost:
            sale.totalCost.toFixed(2),

          totalFees:
            fees.toFixed(2),

          netProfit:
            profit.toFixed(2),

          totalItems:
            sale._count.items,

          user:
            sale.user.name,

          createdAt:
            sale.createdAt.toISOString(),
        };
      });

    // =================================
    // RESPONSE
    // =================================

    return NextResponse.json(
      {
        date: dateKey(now),

        generatedAt:
          new Date().toISOString(),

        today: formatTotals(
          todayTotals,

          expensesToday._sum.amount ??
            decimal()
        ),

        month: formatTotals(
          monthTotals,

          expensesMonth._sum.amount ??
            decimal()
        ),

        channels: {
          today: {
            offline:
              formatTotals(offlineToday),

            shopee:
              formatTotals(shopeeToday),
          },

          month: {
            offline:
              formatTotals(offlineMonth),

            shopee:
              formatTotals(shopeeMonth),
          },
        },

        purchases: {
          today: {
            transactions:
              purchasesToday._count._all,

            totalAmount: (
              purchasesToday._sum
                .totalAmount ??
              decimal()
            ).toFixed(2),
          },

          month: {
            transactions:
              purchasesMonth._count._all,

            totalAmount: (
              purchasesMonth._sum
                .totalAmount ??
              decimal()
            ).toFixed(2),
          },
        },

        inventory: {
          totalProducts:
            products.length,

          activeProducts:
            activeProducts.length,

          inactiveProducts,

          lowStockProducts:
            lowStockProducts.length,

          outOfStockProducts:
            outOfStockProducts.length,

          totalStockAlerts:
            lowStockProducts.length +
            outOfStockProducts.length,

          totalCostValue:
            totalCostValue.toFixed(2),

          totalSellingValue:
            totalSellingValue.toFixed(2),

          totalShopeeValue:
            totalShopeeValue.toFixed(2),

          potentialProfit:
            totalSellingValue
              .minus(totalCostValue)
              .toFixed(2),

          potentialShopeeProfit:
            totalShopeeValue
              .minus(totalCostValue)
              .toFixed(2),
        },

        chart,

        stockAlerts,

        recentTransactions:
          transactions,
      },

      {
        headers: {
          "Cache-Control":
            "private, no-store, max-age=0",
        },
      }
    );

  } catch (error) {
    console.error(
      "Dashboard API Error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal mengambil data dashboard",
      },
      {
        status: 500,
      }
    );
  }
}
