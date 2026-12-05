
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

import Link from "next/link";

import {
  Wallet,
  TrendingUp,
  Package,
  Receipt,
  ShoppingCart,
  ShoppingBag,
  RefreshCw,
  CalendarDays,
  LoaderCircle,
  AlertTriangle,
  BarChart3,
  Boxes,
  Percent,
  ArrowDownToLine,
  ArrowUpRight,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from "recharts";

// =====================================
// TYPES
// =====================================

type Period = "today" | "month" | "year" | "custom";

type FinanceTotals = {
  transactions: number;
  subtotal: string;
  discount: string;
  revenue: string;
  totalCost: string;
  adminFee: string;
  serviceFee: string;
  otherFee: string;
  totalFees: string;
  netRevenue: string;
  grossProfit: string;
  netProfit: string;
  margin: number;
};

type FinanceSummary = FinanceTotals & {
  operatingExpenses: string;
  finalProfit: string;
  finalMargin: number;
};

type ExpenseCategory = {
  category: string;
  label: string;
  amount: string;
  transactions: number;
  percentage: number;
};

type ChartItem = {
  date: string;
  transactions: number;
  revenue: number;
  totalCost: number;
  totalFees: number;
  netProfit: number;
  operatingExpenses: number;
  finalProfit: number;
};

type FinanceData = {
  period: Period;
  startDate: string;
  endDate: string;

  summary: FinanceSummary;

  channels: {
    offline: FinanceTotals;
    shopee: FinanceTotals;
  };

  expenses: {
    transactions: number;
    totalAmount: string;
    categories: ExpenseCategory[];
  };

  purchases: {
    transactions: number;
    totalAmount: string;
  };

  inventory: {
    totalProducts: number;
    activeProducts: number;
    inactiveProducts: number;
    productsWithStock: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    totalCostValue: string;
    totalSellingValue: string;
    totalShopeeValue: string;
    potentialGrossProfit: string;
    potentialShopeeGrossProfit: string;
  };

  chartMode: "daily" | "monthly";
  chart: ChartItem[];
  generatedAt: string;
};

type DateFilter = {
  period: Period;
  startDate: string;
  endDate: string;
};

// =====================================
// HELPER
// =====================================

function rupiah(value: string | number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(value) + "%";
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(
    new Date(`${value}T00:00:00+07:00`)
  );
}

function formatChartDate(value: string) {
  if (value.length === 7) {
    return new Intl.DateTimeFormat("id-ID", {
      month: "short",
      year: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(
      new Date(`${value}-01T00:00:00+07:00`)
    );
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(
    new Date(`${value}T00:00:00+07:00`)
  );
}

function profitColor(value: string | number) {
  return Number(value) < 0
    ? "text-red-600"
    : "text-green-600";
}

const chartColors = [
  "#2563eb",
  "#dc2626",
  "#f97316",
  "#16a34a",
  "#9333ea",
  "#0891b2",
  "#ca8a04",
  "#4f46e5",
  "#64748b",
];

// =====================================
// STAT CARD
// =====================================

function StatCard({
  title,
  value,
  description,
  icon,
  iconColor,
  valueColor = "text-slate-900",
}: {
  title: string;
  value: string;
  description?: string;
  icon: ReactNode;
  iconColor: string;
  valueColor?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5">
      <div className={`mb-4 inline-flex rounded-xl p-3 ${iconColor}`}>
        {icon}
      </div>

      <p className="text-sm font-medium text-slate-500">
        {title}
      </p>

      <p className={`mt-2 break-words text-xl font-bold md:text-2xl ${valueColor}`}>
        {value}
      </p>

      {description && (
        <p className="mt-2 text-xs text-slate-400">
          {description}
        </p>
      )}
    </div>
  );
}

// =====================================
// FINANCE ROW
// =====================================

function FinanceRow({
  label,
  value,
  deduction = false,
  bold = false,
}: {
  label: string;
  value: string | number;
  deduction?: boolean;
  bold?: boolean;
}) {
  const amount = Number(value);

  return (
    <div className={`flex items-start justify-between gap-4 py-2 text-sm ${bold ? "font-bold" : ""}`}>
      <span className="text-slate-600">
        {label}
      </span>

      <span className={`break-all text-right ${
        deduction || amount < 0
          ? "text-red-600"
          : "text-slate-900"
      }`}>
        {deduction && amount > 0 ? "- " : ""}
        {rupiah(amount)}
      </span>
    </div>
  );
}

// =====================================
// CHANNEL CARD
// =====================================

function ChannelCard({
  title,
  totals,
  shopee = false,
}: {
  title: string;
  totals: FinanceTotals;
  shopee?: boolean;
}) {
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <div className={`rounded-xl p-3 ${
          shopee
            ? "bg-orange-100 text-orange-600"
            : "bg-blue-100 text-blue-600"
        }`}>
          {shopee
            ? <ShoppingBag size={25} />
            : <ShoppingCart size={25} />
          }
        </div>

        <div>
          <h2 className="font-bold">
            {title}
          </h2>

          <p className="text-xs text-slate-500">
            {totals.transactions} transaksi
          </p>
        </div>
      </div>

      <FinanceRow
        label="Omzet"
        value={totals.revenue}
      />

      <FinanceRow
        label="Harga Pokok Penjualan"
        value={totals.totalCost}
        deduction
      />

      {shopee ? (
        <>
          <FinanceRow
            label="Biaya Admin"
            value={totals.adminFee}
            deduction
          />

          <FinanceRow
            label="Biaya Layanan"
            value={totals.serviceFee}
            deduction
          />

          <FinanceRow
            label="Biaya Lainnya"
            value={totals.otherFee}
            deduction
          />
        </>
      ) : (
        <FinanceRow
          label="Biaya Transaksi"
          value={totals.totalFees}
          deduction
        />
      )}

      <div className="mt-4 border-t pt-4">
        <p className="text-sm text-slate-500">
          Laba Penjualan
        </p>

        <p className={`mt-2 text-2xl font-bold ${profitColor(totals.netProfit)}`}>
          {rupiah(totals.netProfit)}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          Margin: {formatPercent(totals.margin)}
        </p>
      </div>
    </div>
  );
}

// =====================================
// HALAMAN KEUANGAN
// =====================================

export default function FinancePage() {
  const [data, setData] =
    useState<FinanceData | null>(null);

  const [filter, setFilter] =
    useState<DateFilter>({
      period: "month",
      startDate: "",
      endDate: "",
    });

  const [selectedPeriod, setSelectedPeriod] =
    useState<Period>("month");

  const [startDate, setStartDate] =
    useState(() => `${getToday().slice(0, 7)}-01`);

  const [endDate, setEndDate] =
    useState(() => getToday());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // =====================================
  // LOAD DATA
  // =====================================

  const loadFinance = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError("");
      setData(null);

      try {
        const params = new URLSearchParams({
          period: filter.period,
        });

        if (filter.period === "custom") {
          params.set("startDate", filter.startDate);
          params.set("endDate", filter.endDate);
        }

        const response = await fetch(
          `/api/finance?${params.toString()}`,
          {
            cache: "no-store",
            signal,
          }
        );

        const result = await response.json();

        if (signal.aborted) return;

        if (response.status === 403) {
          setForbidden(true);
        }

        if (!response.ok) {
          throw new Error(
            result.message ||
            "Gagal mengambil laporan keuangan"
          );
        }

        if (
          !result.summary ||
          !result.expenses ||
          !result.channels ||
          !result.inventory ||
          !result.purchases ||
          !Array.isArray(result.chart) ||
          !Array.isArray(result.expenses.categories) ||
          result.summary.finalProfit === undefined
        ) {
          throw new Error(
            "Format API Keuangan belum sesuai. Pastikan route.ts sudah diperbarui."
          );
        }

        setForbidden(false);
        setData(result as FinanceData);

      } catch (err) {
        if (signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil data keuangan"
        );

      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [filter]
  );

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(() => {
      void loadFinance(controller.signal);
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadFinance, refreshKey]);

  // =====================================
  // FILTER PERIODE
  // =====================================

  function changePeriod(period: Period) {
    setSelectedPeriod(period);
    setFilterError("");

    if (period === "custom") return;

    setLoading(true);
    setData(null);

    setFilter({
      period,
      startDate: "",
      endDate: "",
    });
  }

  function applyCustomFilter() {
    setFilterError("");

    if (!startDate || !endDate) {
      setFilterError(
        "Tanggal awal dan akhir wajib diisi"
      );
      return;
    }

    if (startDate > endDate) {
      setFilterError(
        "Tanggal awal tidak boleh melebihi tanggal akhir"
      );
      return;
    }

    setLoading(true);
    setData(null);

    setFilter({
      period: "custom",
      startDate,
      endDate,
    });
  }

  function refresh() {
    setLoading(true);
    setRefreshKey((previous) => previous + 1);
  }

  const periods: {
    label: string;
    value: Period;
  }[] = [
    { label: "Hari Ini", value: "today" },
    { label: "Bulan Ini", value: "month" },
    { label: "Tahun Ini", value: "year" },
    { label: "Tanggal Khusus", value: "custom" },
  ];

  // =====================================
  // DATA DIAGRAM
  // =====================================

  const expenseChart = (
    data?.expenses.categories || []
  ).map((item, index) => ({
    name: item.label,
    value: Number(item.amount),
    color: chartColors[index % chartColors.length],
  }));

  const channelChart = [
    {
      name: "Penjualan Toko",
      value: Number(data?.channels.offline.revenue || 0),
      color: "#2563eb",
    },
    {
      name: "Shopee",
      value: Number(data?.channels.shopee.revenue || 0),
      color: "#f97316",
    },
  ].filter((item) => item.value > 0);

  // =====================================
  // AKSES ADMIN
  // =====================================

  if (forbidden) {
    return (
      <div className="rounded-2xl border bg-white p-10 text-center">
        <AlertTriangle
          size={48}
          className="mx-auto text-red-500"
        />

        <h1 className="mt-4 text-xl font-bold">
          Akses Ditolak
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Hanya ADMIN yang dapat mengakses laporan keuangan.
        </p>
      </div>
    );
  }

  // =====================================
  // TAMPILAN
  // =====================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-blue-100 p-3 text-blue-600">
            <Wallet size={30} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Keuangan
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Pantau omzet, modal, pengeluaran, dan keuntungan.
            </p>
          </div>
        </div>

        <button
          disabled={loading}
          onClick={refresh}
          className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={loading ? "animate-spin" : ""}
          />

          Refresh
        </button>
      </div>

      {/* FILTER */}

      <div className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <CalendarDays size={20} className="text-blue-600" />

          <h2 className="font-semibold">
            Periode Laporan
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {periods.map((period) => (
            <button
              key={period.value}
              onClick={() => changePeriod(period.value)}
              className={`rounded-xl px-3 py-3 text-sm font-semibold ${
                selectedPeriod === period.value
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>

        {selectedPeriod === "custom" && (
          <div className="grid items-end gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="startDate" className="mb-2 block text-sm font-medium">
                Tanggal Awal
              </label>

              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border p-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="endDate" className="mb-2 block text-sm font-medium">
                Tanggal Akhir
              </label>

              <input
                id="endDate"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border p-3 text-sm"
              />
            </div>

            <button
              onClick={applyCustomFilter}
              className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white"
            >
              Terapkan Filter
            </button>
          </div>
        )}

        {filterError && (
          <p className="text-sm text-red-600">
            {filterError}
          </p>
        )}

        {data && !loading && (
          <p className="text-xs text-slate-500">
            Periode ditampilkan:{" "}
            <span className="font-semibold">
              {formatDate(data.startDate)}
              {" — "}
              {formatDate(data.endDate)}
            </span>
            {" (WIB)"}
          </p>
        )}
      </div>

      {/* ERROR */}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle size={20} className="shrink-0" />

          <p className="flex-1">
            {error}
          </p>

          <button onClick={refresh} className="font-semibold underline">
            Coba Lagi
          </button>
        </div>
      )}

      {/* LOADING */}

      {loading && (
        <div className="flex min-h-80 items-center justify-center gap-3 rounded-2xl border bg-white text-slate-500">
          <LoaderCircle
            size={28}
            className="animate-spin text-blue-600"
          />

          Memuat laporan keuangan...
        </div>
      )}

      {!loading && data && (
        <>

          {/* STATISTIK UTAMA */}

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">

            <StatCard
              title="Total Omzet"
              value={rupiah(data.summary.revenue)}
              description={`${data.summary.transactions} transaksi selesai`}
              icon={<Wallet size={24} />}
              iconColor="bg-blue-100 text-blue-600"
            />

            <StatCard
              title="Modal Barang Terjual"
              value={rupiah(data.summary.totalCost)}
              description="Harga pokok penjualan"
              icon={<Package size={24} />}
              iconColor="bg-amber-100 text-amber-600"
            />

            <StatCard
              title="Biaya Marketplace"
              value={rupiah(data.summary.totalFees)}
              description="Admin, layanan, dan biaya lain"
              icon={<ShoppingBag size={24} />}
              iconColor="bg-orange-100 text-orange-600"
            />

            <StatCard
              title="Laba Penjualan"
              value={rupiah(data.summary.netProfit)}
              description={`Margin ${formatPercent(data.summary.margin)}`}
              icon={<TrendingUp size={24} />}
              iconColor="bg-green-100 text-green-600"
              valueColor={profitColor(data.summary.netProfit)}
            />

            <StatCard
              title="Biaya Operasional"
              value={rupiah(data.summary.operatingExpenses)}
              description={`${data.expenses.transactions} pengeluaran`}
              icon={<Receipt size={24} />}
              iconColor="bg-red-100 text-red-600"
              valueColor="text-red-600"
            />

            <StatCard
              title="Laba Setelah Operasional"
              value={rupiah(data.summary.finalProfit)}
              description={`Margin akhir ${formatPercent(data.summary.finalMargin)}`}
              icon={<TrendingUp size={24} />}
              iconColor="bg-emerald-100 text-emerald-600"
              valueColor={profitColor(data.summary.finalProfit)}
            />

          </div>

          {/* STATISTIK TAMBAHAN */}

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

            <StatCard
              title="Total Diskon"
              value={rupiah(data.summary.discount)}
              icon={<Percent size={22} />}
              iconColor="bg-purple-100 text-purple-600"
            />

            <StatCard
              title="Pendapatan Setelah Fee"
              value={rupiah(data.summary.netRevenue)}
              icon={<Wallet size={22} />}
              iconColor="bg-cyan-100 text-cyan-600"
            />

            <StatCard
              title="Laba Kotor"
              value={rupiah(data.summary.grossProfit)}
              icon={<TrendingUp size={22} />}
              iconColor="bg-green-100 text-green-600"
              valueColor={profitColor(data.summary.grossProfit)}
            />

            <StatCard
              title="Total Pembelian"
              value={rupiah(data.purchases.totalAmount)}
              description={`${data.purchases.transactions} transaksi pembelian`}
              icon={<ArrowDownToLine size={22} />}
              iconColor="bg-indigo-100 text-indigo-600"
            />

          </div>

          {/* GRAFIK OMZET */}

          <div className="rounded-2xl border bg-white p-4 shadow-sm md:p-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                <BarChart3 size={24} />
              </div>

              <div>
                <h2 className="font-bold">
                  Grafik Omzet dan Keuntungan
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  {data.chartMode === "monthly"
                    ? "Berdasarkan bulan"
                    : "Berdasarkan hari"}
                </p>
              </div>
            </div>

            <div className="h-[340px] w-full min-w-0 md:h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.chart}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={formatChartDate}
                    tick={{ fontSize: 11 }}
                    minTickGap={15}
                  />

                  <YAxis
                    tickFormatter={formatCompact}
                    tick={{ fontSize: 11 }}
                    width={60}
                  />

                  <Tooltip
                    formatter={(value) =>
                      rupiah(Number(value ?? 0))
                    }
                    labelFormatter={(label) =>
                      formatChartDate(String(label))
                    }
                    contentStyle={{ borderRadius: "12px" }}
                  />

                  <Legend />

                  <ReferenceLine y={0} stroke="#94a3b8" />

                  <Bar
                    dataKey="revenue"
                    name="Omzet"
                    fill="#2563eb"
                    maxBarSize={35}
                  />

                  <Bar
                    dataKey="netProfit"
                    name="Laba Penjualan"
                    fill="#14b8a6"
                    maxBarSize={35}
                  />

                  <Bar
                    dataKey="finalProfit"
                    name="Laba Setelah Operasional"
                    fill="#16a34a"
                    maxBarSize={35}
                  >
                    {data.chart.map((item) => (
                      <Cell
                        key={item.date}
                        fill={
                          item.finalProfit < 0
                            ? "#dc2626"
                            : "#16a34a"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* GRAFIK PENGELUARAN */}

          <div className="rounded-2xl border bg-white p-4 shadow-sm md:p-6">
            <h2 className="font-bold">
              Grafik Biaya Operasional
            </h2>

            <p className="mb-6 mt-1 text-xs text-slate-500">
              Pengeluaran berdasarkan tanggal transaksi
            </p>

            <div className="h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.chart}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={formatChartDate}
                    tick={{ fontSize: 11 }}
                    minTickGap={15}
                  />

                  <YAxis
                    tickFormatter={formatCompact}
                    tick={{ fontSize: 11 }}
                    width={60}
                  />

                  <Tooltip
                    formatter={(value) =>
                      rupiah(Number(value ?? 0))
                    }
                    labelFormatter={(label) =>
                      formatChartDate(String(label))
                    }
                  />

                  <Bar
                    dataKey="operatingExpenses"
                    name="Biaya Operasional"
                    fill="#dc2626"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* PERBANDINGAN CHANNEL */}

          <div className="grid gap-4 xl:grid-cols-3">

            <div className="min-w-0 rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold">
                Kontribusi Penjualan
              </h2>

              {channelChart.length > 0 ? (
                <div className="h-[280px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={channelChart}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={90}
                      >
                        {channelChart.map((item) => (
                          <Cell
                            key={item.name}
                            fill={item.color}
                          />
                        ))}
                      </Pie>

                      <Tooltip
                        formatter={(value) =>
                          rupiah(Number(value ?? 0))
                        }
                      />

                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  Belum ada penjualan
                </div>
              )}
            </div>

            <ChannelCard
              title="Penjualan Toko"
              totals={data.channels.offline}
            />

            <ChannelCard
              title="Penjualan Shopee"
              totals={data.channels.shopee}
              shopee
            />

          </div>

          {/* RINCIAN BIAYA OPERASIONAL */}

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">
                  Rincian Biaya Operasional
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Pengeluaran berdasarkan kategori
                </p>
              </div>

              <Link
                href="/expenses"
                className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
              >
                Kelola Pengeluaran
                <ArrowUpRight size={17} />
              </Link>
            </div>

            {expenseChart.length > 0 ? (
              <div className="mt-5 grid items-center gap-6 xl:grid-cols-2">

                <div className="h-[300px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseChart}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={65}
                        outerRadius={100}
                        paddingAngle={2}
                      >
                        {expenseChart.map((item) => (
                          <Cell
                            key={item.name}
                            fill={item.color}
                          />
                        ))}
                      </Pie>

                      <Tooltip
                        formatter={(value) =>
                          rupiah(Number(value ?? 0))
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-5">
                  {data.expenses.categories.map((item, index) => (
                    <div key={item.category}>
                      <div className="flex justify-between gap-3 text-sm">
                        <div>
                          <p className="font-semibold">
                            {item.label}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {item.transactions} transaksi
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="font-bold">
                            {rupiah(item.amount)}
                          </p>

                          <p className="text-xs text-slate-500">
                            {formatPercent(item.percentage)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(0, item.percentage))}%`,
                            backgroundColor:
                              chartColors[index % chartColors.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}

                  <div className="flex justify-between gap-3 border-t pt-4 font-bold">
                    <span>Total Pengeluaran</span>

                    <span className="text-red-600">
                      {rupiah(data.expenses.totalAmount)}
                    </span>
                  </div>
                </div>

              </div>
            ) : (
              <div className="py-16 text-center">
                <Receipt
                  size={45}
                  className="mx-auto text-slate-300"
                />

                <p className="mt-3 text-sm text-slate-500">
                  Belum ada pengeluaran pada periode ini.
                </p>
              </div>
            )}
          </div>

          {/* LAPORAN LABA RUGI */}

          <div className="rounded-2xl border bg-white p-5 shadow-sm md:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-green-100 p-3 text-green-600">
                <Receipt size={25} />
              </div>

              <div>
                <h2 className="font-bold">
                  Laporan Laba Rugi
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  {formatDate(data.startDate)}
                  {" — "}
                  {formatDate(data.endDate)}
                </p>
              </div>
            </div>

            <FinanceRow
              label="Penjualan Sebelum Diskon"
              value={data.summary.subtotal}
            />

            <FinanceRow
              label="Diskon Penjualan"
              value={data.summary.discount}
              deduction
            />

            <div className="my-3 border-t" />

            <FinanceRow
              label="Omzet Setelah Diskon"
              value={data.summary.revenue}
              bold
            />

            <FinanceRow
              label="Harga Pokok Penjualan"
              value={data.summary.totalCost}
              deduction
            />

            <div className="my-3 border-t" />

            <FinanceRow
              label="Laba Kotor"
              value={data.summary.grossProfit}
              bold
            />

            <FinanceRow
              label="Biaya Admin Marketplace"
              value={data.summary.adminFee}
              deduction
            />

            <FinanceRow
              label="Biaya Layanan Marketplace"
              value={data.summary.serviceFee}
              deduction
            />

            <FinanceRow
              label="Biaya Marketplace Lainnya"
              value={data.summary.otherFee}
              deduction
            />

            <div className="my-3 border-t" />

            <FinanceRow
              label="Laba Penjualan"
              value={data.summary.netProfit}
              bold
            />

            <div className="my-4 rounded-xl bg-slate-50 p-4">
              <h3 className="mb-3 text-sm font-bold">
                Biaya Operasional
              </h3>

              {data.expenses.categories.map((item) => (
                <FinanceRow
                  key={item.category}
                  label={item.label}
                  value={item.amount}
                  deduction
                />
              ))}

              <div className="my-2 border-t" />

              <FinanceRow
                label="Total Biaya Operasional"
                value={data.summary.operatingExpenses}
                deduction
                bold
              />
            </div>

            <div className={`rounded-2xl p-5 ${
              Number(data.summary.finalProfit) < 0
                ? "bg-red-50"
                : "bg-green-50"
            }`}>
              <p className="text-sm font-semibold text-slate-600">
                Laba Setelah Biaya Operasional
              </p>

              <p className={`mt-2 break-words text-3xl font-bold md:text-4xl ${
                profitColor(data.summary.finalProfit)
              }`}>
                {rupiah(data.summary.finalProfit)}
              </p>

              <p className="mt-3 text-sm text-slate-600">
                Margin akhir:{" "}
                <strong>
                  {formatPercent(data.summary.finalMargin)}
                </strong>
              </p>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-700">
              <AlertTriangle size={18} className="shrink-0" />

              <p>
                Laba dihitung berdasarkan penjualan selesai
                dan pengeluaran yang tercatat. Belum mencakup
                penyusutan, penyesuaian nilai Stock Opname,
                serta kewajiban atau pajak yang belum dicatat.
                Laporan ini bukan laporan arus kas.
              </p>
            </div>
          </div>

          {/* NILAI PERSEDIAAN */}

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-purple-100 p-3 text-purple-600">
                <Boxes size={25} />
              </div>

              <div>
                <h2 className="text-xl font-bold">
                  Nilai Persediaan
                </h2>

                <p className="text-xs text-slate-500">
                  Berdasarkan stok saat ini
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

              <StatCard
                title="Modal Persediaan"
                value={rupiah(data.inventory.totalCostValue)}
                description="Stok × harga modal"
                icon={<Wallet size={24} />}
                iconColor="bg-blue-100 text-blue-600"
              />

              <StatCard
                title="Estimasi Nilai Jual Toko"
                value={rupiah(data.inventory.totalSellingValue)}
                icon={<ShoppingCart size={24} />}
                iconColor="bg-green-100 text-green-600"
              />

              <StatCard
                title="Estimasi Nilai Jual Shopee"
                value={rupiah(data.inventory.totalShopeeValue)}
                description="Sebelum biaya marketplace"
                icon={<ShoppingBag size={24} />}
                iconColor="bg-orange-100 text-orange-600"
              />

              <StatCard
                title="Potensi Laba Kotor Toko"
                value={rupiah(data.inventory.potentialGrossProfit)}
                icon={<TrendingUp size={24} />}
                iconColor="bg-purple-100 text-purple-600"
                valueColor={profitColor(data.inventory.potentialGrossProfit)}
              />

            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                {
                  label: "Total Jenis Barang",
                  value: data.inventory.totalProducts,
                  color: "text-slate-900",
                },
                {
                  label: "Barang Aktif",
                  value: data.inventory.activeProducts,
                  color: "text-green-600",
                },
                {
                  label: "Stok Menipis",
                  value: data.inventory.lowStockProducts,
                  color: "text-amber-600",
                },
                {
                  label: "Stok Habis",
                  value: data.inventory.outOfStockProducts,
                  color: "text-red-600",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border bg-white p-4"
                >
                  <p className="text-xs text-slate-500">
                    {item.label}
                  </p>

                  <p className={`mt-2 text-2xl font-bold ${item.color}`}>
                    {item.value.toLocaleString("id-ID")}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-xs text-slate-500">
              Nilai persediaan mencakup barang aktif dan
              nonaktif. Estimasi penjualan toko dan Shopee
              merupakan dua skenario untuk stok yang sama,
              sehingga tidak dijumlahkan.
            </p>
          </div>

          {/* TABEL RINCIAN */}

          <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
            <div className="border-b p-5">
              <h2 className="font-bold">
                Rincian Keuangan Per Periode
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {data.chartMode === "monthly"
                  ? "Rincian setiap bulan"
                  : "Rincian setiap hari"}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="p-4">Periode</th>
                    <th className="p-4 text-center">Transaksi</th>
                    <th className="p-4 text-right">Omzet</th>
                    <th className="p-4 text-right">HPP</th>
                    <th className="p-4 text-right">Fee</th>
                    <th className="p-4 text-right">Laba Penjualan</th>
                    <th className="p-4 text-right">Operasional</th>
                    <th className="p-4 text-right">Laba Akhir</th>
                  </tr>
                </thead>

                <tbody>
                  {[...data.chart].reverse().map((item) => (
                    <tr
                      key={item.date}
                      className="border-t hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap p-4 font-medium">
                        {formatChartDate(item.date)}
                      </td>

                      <td className="p-4 text-center">
                        {item.transactions}
                      </td>

                      <td className="whitespace-nowrap p-4 text-right">
                        {rupiah(item.revenue)}
                      </td>

                      <td className="whitespace-nowrap p-4 text-right">
                        {rupiah(item.totalCost)}
                      </td>

                      <td className="whitespace-nowrap p-4 text-right text-orange-600">
                        {rupiah(item.totalFees)}
                      </td>

                      <td className={`whitespace-nowrap p-4 text-right ${profitColor(item.netProfit)}`}>
                        {rupiah(item.netProfit)}
                      </td>

                      <td className="whitespace-nowrap p-4 text-right text-red-600">
                        {rupiah(item.operatingExpenses)}
                      </td>

                      <td className={`whitespace-nowrap p-4 text-right font-bold ${profitColor(item.finalProfit)}`}>
                        {rupiah(item.finalProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot className="border-t bg-slate-100 font-bold">
                  <tr>
                    <td className="p-4">TOTAL</td>

                    <td className="p-4 text-center">
                      {data.summary.transactions}
                    </td>

                    <td className="whitespace-nowrap p-4 text-right">
                      {rupiah(data.summary.revenue)}
                    </td>

                    <td className="whitespace-nowrap p-4 text-right">
                      {rupiah(data.summary.totalCost)}
                    </td>

                    <td className="whitespace-nowrap p-4 text-right">
                      {rupiah(data.summary.totalFees)}
                    </td>

                    <td className="whitespace-nowrap p-4 text-right">
                      {rupiah(data.summary.netProfit)}
                    </td>

                    <td className="whitespace-nowrap p-4 text-right text-red-600">
                      {rupiah(data.summary.operatingExpenses)}
                    </td>

                    <td className={`whitespace-nowrap p-4 text-right ${profitColor(data.summary.finalProfit)}`}>
                      {rupiah(data.summary.finalProfit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* UPDATE TIME */}

          <p className="pb-4 text-center text-xs text-slate-400">
            Data diperbarui:{" "}
            {new Intl.DateTimeFormat("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Jakarta",
            }).format(new Date(data.generatedAt))}
            {" WIB"}
          </p>

        </>
      )}
    </div>
  );
}
