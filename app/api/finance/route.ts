
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";

// =====================================
// HELPER DECIMAL
// =====================================

function decimal(
  value: Prisma.Decimal | number | string | null
) {
  return new Prisma.Decimal(value ?? 0);
}

function money(value: Prisma.Decimal) {
  return value.toFixed(2);
}

// =====================================
// HELPER TANGGAL WIB
// =====================================

function getJakartaDate(date: Date) {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function isValidDate(value: string) {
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

function getDateRange(
  period: string,
  customStart: string,
  customEnd: string
) {
  const today = getJakartaDate(new Date());

  let startDate = today;
  let endDate = today;

  switch (period) {
    case "today":
      break;

    case "month":
      startDate =
        `${today.slice(0, 7)}-01`;
      break;

    case "year":
      startDate =
        `${today.slice(0, 4)}-01-01`;
      break;

    case "custom":
      startDate = customStart;
      endDate = customEnd;
      break;

    default:
      return null;
  }

  if (
    !isValidDate(startDate) ||
    !isValidDate(endDate) ||
    startDate > endDate
  ) {
    return null;
  }

  const start = new Date(
    `${startDate}T00:00:00+07:00`
  );

  const end = new Date(
    `${endDate}T00:00:00+07:00`
  );

  end.setUTCDate(
    end.getUTCDate() + 1
  );

  const totalDays = Math.round(
    (end.getTime() - start.getTime()) /
      86400000
  );

  if (totalDays > 3660) {
    return null;
  }

  return {
    startDate,
    endDate,
    start,
    end,
    totalDays,
  };
}

// =====================================
// DATA KEUANGAN
// =====================================

type FinanceTotals = {
  transactions: number;

  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  revenue: Prisma.Decimal;

  cost: Prisma.Decimal;

  adminFee: Prisma.Decimal;
  serviceFee: Prisma.Decimal;
  otherFee: Prisma.Decimal;
};

function createTotals(): FinanceTotals {
  return {
    transactions: 0,

    subtotal: decimal(0),
    discount: decimal(0),
    revenue: decimal(0),

    cost: decimal(0),

    adminFee: decimal(0),
    serviceFee: decimal(0),
    otherFee: decimal(0),
  };
}

type FinanceSale = {
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  adminFee: Prisma.Decimal;
  serviceFee: Prisma.Decimal;
  otherFee: Prisma.Decimal;
};

function addSale(
  totals: FinanceTotals,
  sale: FinanceSale
) {
  totals.transactions += 1;

  totals.subtotal =
    totals.subtotal.plus(sale.subtotal);

  totals.discount =
    totals.discount.plus(sale.discount);

  totals.revenue =
    totals.revenue.plus(sale.totalAmount);

  totals.cost =
    totals.cost.plus(sale.totalCost);

  totals.adminFee =
    totals.adminFee.plus(sale.adminFee);

  totals.serviceFee =
    totals.serviceFee.plus(sale.serviceFee);

  totals.otherFee =
    totals.otherFee.plus(sale.otherFee);
}

function formatTotals(
  totals: FinanceTotals
) {
  const totalFees =
    totals.adminFee
      .plus(totals.serviceFee)
      .plus(totals.otherFee);

  const netRevenue =
    totals.revenue.minus(totalFees);

  const grossProfit =
    totals.revenue.minus(totals.cost);

  const netProfit =
    netRevenue.minus(totals.cost);

  const margin =
    totals.revenue.gt(0)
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

    totalCost: money(totals.cost),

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
// GET LAPORAN KEUANGAN
// =====================================

export async function GET(request: Request) {
  try {
    const session = await getSession();

    // =====================================
    // VALIDASI LOGIN
    // =====================================

    if (!session) {
      return NextResponse.json(
        {
          message: "Unauthorized",
        },
        {
          status: 401,
        }
      );
    }

    // =====================================
    // HANYA ADMIN
    // =====================================

    if (session.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Hanya admin yang dapat mengakses laporan keuangan",
        },
        {
          status: 403,
        }
      );
    }

    // =====================================
    // FILTER PERIODE
    // =====================================

    const { searchParams } = new URL(
      request.url
    );

    const period =
      searchParams.get("period") || "month";

    const customStart =
      searchParams.get("startDate") || "";

    const customEnd =
      searchParams.get("endDate") || "";

    const range = getDateRange(
      period,
      customStart,
      customEnd
    );

    if (!range) {
      return NextResponse.json(
        {
          message:
            "Periode atau rentang tanggal tidak valid. Maksimal 3660 hari.",
        },
        {
          status: 400,
        }
      );
    }

    const dateFilter = {
      gte: range.start,
      lt: range.end,
    };

    // =====================================
    // AMBIL DATA DATABASE
    // =====================================

    const [
      sales,
      purchases,
      products,
    ] = await prisma.$transaction(
      [
        // PENJUALAN SELESAI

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

        // TOTAL PEMBELIAN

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

        // PERSEDIAAN SAAT INI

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
      ],

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel
            .RepeatableRead,
      }
    );

    // =====================================
    // TOTAL KEUANGAN
    // =====================================

    const allTotals = createTotals();

    const offlineTotals = createTotals();

    const shopeeTotals = createTotals();

    // =====================================
    // DATA GRAFIK
    // =====================================

    const chartMode =
      range.totalDays > 92
        ? "monthly"
        : "daily";

    const chartMap =
      new Map<string, FinanceTotals>();

    // ISI PERIODE KOSONG DENGAN NOL

    const cursor = new Date(
      range.start.getTime()
    );

    while (cursor < range.end) {
      const date =
        getJakartaDate(cursor);

      const key =
        chartMode === "monthly"
          ? date.slice(0, 7)
          : date;

      if (!chartMap.has(key)) {
        chartMap.set(
          key,
          createTotals()
        );
      }

      cursor.setUTCDate(
        cursor.getUTCDate() + 1
      );
    }

    // =====================================
    // HITUNG SEMUA PENJUALAN
    // =====================================

    for (const sale of sales) {
      addSale(allTotals, sale);

      if (sale.channel === "OFFLINE") {
        addSale(offlineTotals, sale);
      }

      if (sale.channel === "SHOPEE") {
        addSale(shopeeTotals, sale);
      }

      // DATA GRAFIK BERDASARKAN TANGGAL

      const date = getJakartaDate(
        sale.createdAt
      );

      const key =
        chartMode === "monthly"
          ? date.slice(0, 7)
          : date;

      const chartTotals =
        chartMap.get(key) ||
        createTotals();

      addSale(chartTotals, sale);

      chartMap.set(key, chartTotals);
    }

    // =====================================
    // HITUNG NILAI PERSEDIAAN
    // =====================================

    let inventoryCost = decimal(0);

    let inventorySellingValue =
      decimal(0);

    let inventoryShopeeValue =
      decimal(0);

    let activeProducts = 0;

    let inactiveProducts = 0;

    let lowStockProducts = 0;

    let outOfStockProducts = 0;

    let productsWithStock = 0;

    for (const product of products) {

      // NILAI MODAL PERSEDIAAN

      inventoryCost =
        inventoryCost.plus(
          decimal(product.costPrice)
            .mul(product.stock)
        );

      // ESTIMASI NILAI JUAL NORMAL

      inventorySellingValue =
        inventorySellingValue.plus(
          decimal(product.sellingPrice)
            .mul(product.stock)
        );

      // ESTIMASI NILAI JUAL SHOPEE

      inventoryShopeeValue =
        inventoryShopeeValue.plus(
          decimal(product.shopeePrice)
            .mul(product.stock)
        );

      if (product.stock > 0) {
        productsWithStock += 1;
      }

      // STATUS BARANG

      if (product.isActive) {
        activeProducts += 1;

        if (product.stock <= 0) {
          outOfStockProducts += 1;

        } else if (
          product.stock <=
          product.minimumStock
        ) {
          lowStockProducts += 1;
        }

      } else {
        inactiveProducts += 1;
      }
    }

    // =====================================
    // FORMAT GRAFIK
    // =====================================

    const chart = Array.from(
      chartMap.entries()
    )
      .sort(([a], [b]) =>
        a.localeCompare(b)
      )
      .map(([date, totals]) => {
        const result =
          formatTotals(totals);

        return {
          date,

          transactions:
            result.transactions,

          revenue:
            Number(result.revenue),

          totalCost:
            Number(result.totalCost),

          totalFees:
            Number(result.totalFees),

          netProfit:
            Number(result.netProfit),
        };
      });

    // =====================================
    // FORMAT RESPONSE
    // =====================================

    return NextResponse.json({
      period,

      startDate: range.startDate,

      endDate: range.endDate,

      summary: formatTotals(allTotals),

      channels: {
        offline:
          formatTotals(offlineTotals),

        shopee:
          formatTotals(shopeeTotals),
      },

      purchases: {
        transactions:
          purchases._count.id,

        totalAmount: money(
          decimal(
            purchases._sum.totalAmount
          )
        ),
      },

      inventory: {
        totalProducts:
          products.length,

        activeProducts,

        inactiveProducts,

        productsWithStock,

        lowStockProducts,

        outOfStockProducts,

        totalCostValue:
          money(inventoryCost),

        totalSellingValue:
          money(inventorySellingValue),

        totalShopeeValue:
          money(inventoryShopeeValue),

        potentialGrossProfit: money(
          inventorySellingValue.minus(
            inventoryCost
          )
        ),

        potentialShopeeGrossProfit: money(
          inventoryShopeeValue.minus(
            inventoryCost
          )
        ),
      },

      chartMode,

      chart,

      generatedAt:
        new Date().toISOString(),
    });

  } catch (error) {
    console.error(
      "Finance API error:",
      error
    );

    return NextResponse.json(
      {
        message:
          "Gagal mengambil laporan keuangan",
      },
      {
        status: 500,
      }
    );
  }
}
