
import { Prisma, SaleChannel } from "@prisma/client";
import prisma from "@/lib/prisma";

const Decimal = Prisma.Decimal;

export class ReportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReportError";
  }
}

// =====================================
// HELPER TANGGAL
// =====================================

function getJakartaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find(
    (p) => p.type === "year"
  )?.value;

  const month = parts.find(
    (p) => p.type === "month"
  )?.value;

  const day = parts.find(
    (p) => p.type === "day"
  )?.value;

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

// =====================================
// FILTER LAPORAN
// =====================================

export function getReportFilters(request: Request) {
  const { searchParams } = new URL(request.url);

  const period =
    searchParams.get("period") || "month";

  const channel =
    searchParams.get("channel") || "ALL";

  if (
    !["today", "month", "year", "custom"].includes(period)
  ) {
    throw new ReportError("Periode tidak valid");
  }

  if (
    channel !== "ALL" &&
    channel !== "OFFLINE" &&
    channel !== "SHOPEE"
  ) {
    throw new ReportError("Channel tidak valid");
  }

  const today = getJakartaDate();

  let startDate = today;
  let endDate = today;

  switch (period) {
    case "month":
      startDate = `${today.slice(0, 7)}-01`;
      break;

    case "year":
      startDate = `${today.slice(0, 4)}-01-01`;
      break;

    case "custom":
      startDate =
        searchParams.get("startDate") || "";

      endDate =
        searchParams.get("endDate") || "";
      break;
  }

  if (
    !isValidDate(startDate) ||
    !isValidDate(endDate) ||
    startDate > endDate
  ) {
    throw new ReportError(
      "Rentang tanggal tidak valid"
    );
  }

  const start = new Date(
    `${startDate}T00:00:00+07:00`
  );

  const end = new Date(
    `${nextDay(endDate)}T00:00:00+07:00`
  );

  const days =
    (end.getTime() - start.getTime()) / 86400000;

  if (days > 3660) {
    throw new ReportError(
      "Rentang laporan maksimal 3660 hari"
    );
  }

  return {
    period,
    channel,
    startDate,
    endDate,
    start,
    end,
  };
}

type ReportFilters = ReturnType<
  typeof getReportFilters
>;

// =====================================
// TIPE LAPORAN BARANG
// =====================================

type ProductReport = {
  productId: number;
  name: string;
  sku: string;
  baseUnit: string;
  quantity: number;
  transactions: Set<number>;
  revenue: Prisma.Decimal;
  totalCost: Prisma.Decimal;
};

// =====================================
// GENERATE LAPORAN
// =====================================

export async function generateSalesReport(
  filters: ReportFilters
) {
  const where: Prisma.SaleWhereInput = {
  status: "COMPLETED",

  createdAt: {
    gte: filters.start,
    lt: filters.end,
  },
};

if (filters.channel === "OFFLINE") {
  where.channel = SaleChannel.OFFLINE;
}

if (filters.channel === "SHOPEE") {
  where.channel = SaleChannel.SHOPEE;
}

  const sales = await prisma.sale.findMany({
    where,

    include: {
      user: {
        select: {
          id: true,
          name: true,
        },
      },

      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,

              baseUnit: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },

    orderBy: [
      { createdAt: "desc" },
      { id: "desc" },
    ],

    take: 20001,
  });

  if (sales.length > 20000) {
    throw new ReportError(
      "Laporan melebihi 20.000 transaksi. Pilih periode lebih pendek."
    );
  }

  // =====================================
  // TOTAL PENJUALAN
  // =====================================

  let subtotal = new Decimal(0);
  let discount = new Decimal(0);
  let revenue = new Decimal(0);
  let totalCost = new Decimal(0);

  let adminFee = new Decimal(0);
  let serviceFee = new Decimal(0);
  let otherFee = new Decimal(0);

  let offlineTransactions = 0;
  let shopeeTransactions = 0;

  let offlineRevenue = new Decimal(0);
  let shopeeRevenue = new Decimal(0);

  const productMap = new Map<
    number,
    ProductReport
  >();

  // =====================================
  // PROSES TRANSAKSI
  // =====================================

  for (const sale of sales) {
    subtotal = subtotal.plus(sale.subtotal);

    discount = discount.plus(sale.discount);

    revenue = revenue.plus(sale.totalAmount);

    totalCost = totalCost.plus(sale.totalCost);

    adminFee = adminFee.plus(sale.adminFee);

    serviceFee = serviceFee.plus(
      sale.serviceFee
    );

    otherFee = otherFee.plus(sale.otherFee);

    if (sale.channel === "OFFLINE") {
      offlineTransactions += 1;

      offlineRevenue = offlineRevenue.plus(
        sale.totalAmount
      );
    }

    if (sale.channel === "SHOPEE") {
      shopeeTransactions += 1;

      shopeeRevenue = shopeeRevenue.plus(
        sale.totalAmount
      );
    }

    // =====================================
    // LAPORAN PER BARANG
    // =====================================

    for (const item of sale.items) {
      const current =
        productMap.get(item.productId) || {
          productId: item.productId,

          name: item.product.name,

          sku: item.product.sku,

          baseUnit: item.product.baseUnit.name,

          quantity: 0,

          transactions: new Set<number>(),

          revenue: new Decimal(0),

          totalCost: new Decimal(0),
        };

      current.quantity += item.baseQuantity;

      current.transactions.add(sale.id);

      current.revenue = current.revenue.plus(
        item.subtotal
      );

      // costPrice SaleItem adalah harga modal
      // untuk satu satuan yang dijual.

      const itemCost = item.costPrice.mul(
        item.quantity
      );

      current.totalCost =
        current.totalCost.plus(itemCost);

      productMap.set(
        item.productId,
        current
      );
    }
  }

  // =====================================
  // HITUNG KEUNTUNGAN
  // =====================================

  const totalFees = adminFee
    .plus(serviceFee)
    .plus(otherFee);

  const netRevenue = revenue.minus(totalFees);

  const grossProfit = revenue.minus(totalCost);

  const netProfit = netRevenue.minus(totalCost);

  const margin = revenue.gt(0)
    ? netProfit
        .div(revenue)
        .mul(100)
        .toDecimalPlaces(2)
        .toNumber()
    : 0;

  // =====================================
  // RANKING BARANG
  // =====================================

  const products = Array.from(
    productMap.values()
  )
    .map((product) => {
      const grossProfit =
        product.revenue.minus(
          product.totalCost
        );

      return {
        productId: product.productId,

        name: product.name,

        sku: product.sku,

        baseUnit: product.baseUnit,

        quantity: product.quantity,

        transactions:
          product.transactions.size,

        revenue:
          product.revenue.toFixed(2),

        totalCost:
          product.totalCost.toFixed(2),

        grossProfit:
          grossProfit.toFixed(2),

        margin: product.revenue.gt(0)
          ? grossProfit
              .div(product.revenue)
              .mul(100)
              .toDecimalPlaces(2)
              .toNumber()
          : 0,
      };
    })
    .sort(
      (a, b) =>
        b.quantity - a.quantity ||
        a.name.localeCompare(b.name)
    );

  const mostProfitableProducts =
    [...products].sort(
      (a, b) =>
        Number(b.grossProfit) -
        Number(a.grossProfit)
    );

  // =====================================
  // FORMAT TRANSAKSI
  // =====================================

  const transactions = sales.map((sale) => {
    const fees = sale.adminFee
      .plus(sale.serviceFee)
      .plus(sale.otherFee);

    const profit = sale.totalAmount
      .minus(sale.totalCost)
      .minus(fees);

    return {
      id: sale.id,

      invoiceNumber: sale.invoiceNumber,

      orderNumber: sale.orderNumber,

      channel: sale.channel,

      customerName: sale.customerName,

      user: sale.user.name,

      createdAt: sale.createdAt.toISOString(),

      subtotal: sale.subtotal.toFixed(2),

      discount: sale.discount.toFixed(2),

      revenue: sale.totalAmount.toFixed(2),

      totalCost: sale.totalCost.toFixed(2),

      adminFee: sale.adminFee.toFixed(2),

      serviceFee: sale.serviceFee.toFixed(2),

      otherFee: sale.otherFee.toFixed(2),

      totalFees: fees.toFixed(2),

      netProfit: profit.toFixed(2),

      items: sale.items.map((item) => ({
        productId: item.productId,

        name: item.product.name,

        sku: item.product.sku,

        unitName: item.unitName,

        quantity: item.quantity,

        conversion: item.conversion,

        baseQuantity: item.baseQuantity,

        costPrice:
          item.costPrice.toFixed(2),

        sellingPrice:
          item.sellingPrice.toFixed(2),

        subtotal:
          item.subtotal.toFixed(2),

        totalCost: item.costPrice
          .mul(item.quantity)
          .toFixed(2),

        grossProfit: item.subtotal
          .minus(
            item.costPrice.mul(item.quantity)
          )
          .toFixed(2),
      })),
    };
  });

  // =====================================
  // RESPONSE LAPORAN
  // =====================================

  return {
    period: filters.period,

    channel: filters.channel,

    startDate: filters.startDate,

    endDate: filters.endDate,

    summary: {
      transactions: sales.length,

      totalProducts: products.length,

      subtotal: subtotal.toFixed(2),

      discount: discount.toFixed(2),

      revenue: revenue.toFixed(2),

      totalCost: totalCost.toFixed(2),

      adminFee: adminFee.toFixed(2),

      serviceFee: serviceFee.toFixed(2),

      otherFee: otherFee.toFixed(2),

      totalFees: totalFees.toFixed(2),

      netRevenue: netRevenue.toFixed(2),

      grossProfit: grossProfit.toFixed(2),

      netProfit: netProfit.toFixed(2),

      margin,
    },

    channels: {
      offline: {
        transactions: offlineTransactions,

        revenue: offlineRevenue.toFixed(2),
      },

      shopee: {
        transactions: shopeeTransactions,

        revenue: shopeeRevenue.toFixed(2),
      },
    },

    products,

    topProducts: products.slice(0, 10),

    mostProfitableProducts:
      mostProfitableProducts.slice(0, 10),

    transactions,

    generatedAt: new Date().toISOString(),
  };
}
