
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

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
  CircleDollarSign,
  Boxes,
  Percent,
  ArrowDownToLine,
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
// TYPE DATA
// =====================================

type Period =
  | "today"
  | "month"
  | "year"
  | "custom";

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

type ChartItem = {
  date: string;
  transactions: number;
  revenue: number;
  totalCost: number;
  totalFees: number;
  netProfit: number;
};

type FinanceData = {
  period: Period;
  startDate: string;
  endDate: string;

  summary: FinanceTotals;

  channels: {
    offline: FinanceTotals;
    shopee: FinanceTotals;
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

function formatNumber(value: number) {
  return new Intl.NumberFormat(
    "id-ID"
  ).format(value);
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
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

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

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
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

// =====================================
// COMPONENT STAT CARD
// =====================================

type StatCardProps = {
  title: string;
  value: string;
  description?: string;
  icon: ReactNode;
  iconColor: string;
  valueColor?: string;
};

function StatCard({
  title,
  value,
  description,
  icon,
  iconColor,
  valueColor = "text-slate-900",
}: StatCardProps) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">

      <div
        className={`mb-4 inline-flex rounded-xl p-3 ${iconColor}`}
      >
        {icon}
      </div>

      <p className="text-sm font-medium text-slate-500">
        {title}
      </p>

      <p
        className={`mt-2 break-words text-xl font-bold md:text-2xl ${valueColor}`}
      >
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
// COMPONENT FINANCE ROW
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
    <div
      className={`flex items-start justify-between gap-4 py-2 text-sm ${
        bold ? "font-bold" : ""
      }`}
    >
      <span className="text-slate-600">
        {label}
      </span>

      <span
        className={`break-all text-right ${
          deduction || amount < 0
            ? "text-red-600"
            : "text-slate-900"
        }`}
      >
        {deduction && amount > 0 ? "- " : ""}
        {rupiah(amount)}
      </span>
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

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [filterError, setFilterError] =
    useState("");

  const [forbidden, setForbidden] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  // =====================================
  // LOAD DATA KEUANGAN
  // =====================================

  const loadFinance = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError("");
      setData(null);

      try {
        const params =
          new URLSearchParams({
            period: filter.period,
          });

        if (filter.period === "custom") {
          params.set(
            "startDate",
            filter.startDate
          );

          params.set(
            "endDate",
            filter.endDate
          );
        }

        const response = await fetch(
          `/api/finance?${params.toString()}`,
          {
            cache: "no-store",
            signal,
          }
        );

        const result =
          await response.json();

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
          !result.channels ||
          !result.inventory ||
          !result.purchases ||
          !Array.isArray(result.chart)
        ) {
          throw new Error(
            "Format data keuangan tidak sesuai"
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

  // =====================================
  // LOAD OTOMATIS
  // =====================================

  useEffect(() => {
    const controller =
      new AbortController();

    const timer = setTimeout(() => {
      void loadFinance(
        controller.signal
      );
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

    if (period === "custom") {
      return;
    }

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

    setFilter({
      period: "custom",
      startDate,
      endDate,
    });
  }

  const periods: {
    label: string;
    value: Period;
  }[] = [
    {
      label: "Hari Ini",
      value: "today",
    },
    {
      label: "Bulan Ini",
      value: "month",
    },
    {
      label: "Tahun Ini",
      value: "year",
    },
    {
      label: "Tanggal Khusus",
      value: "custom",
    },
  ];

  // =====================================
  // DATA GRAFIK
  // =====================================

  const offlineRevenue = Number(
    data?.channels.offline.revenue || 0
  );

  const shopeeRevenue = Number(
    data?.channels.shopee.revenue || 0
  );

  const totalRevenue =
    offlineRevenue + shopeeRevenue;

  const offlinePercent =
    totalRevenue > 0
      ? offlineRevenue / totalRevenue * 100
      : 0;

  const shopeePercent =
    totalRevenue > 0
      ? shopeeRevenue / totalRevenue * 100
      : 0;

  const pieData = [
    {
      name: "Penjualan Toko",
      value: offlineRevenue,
      color: "#2563eb",
    },
    {
      name: "Shopee",
      value: shopeeRevenue,
      color: "#f97316",
    },
  ].filter((item) => item.value > 0);

  // =====================================
  // AKSES ADMIN
  // =====================================

  if (forbidden) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-10 text-center">

        <AlertTriangle
          size={48}
          className="mx-auto text-red-500"
        />

        <h1 className="mt-4 text-xl font-bold">
          Akses Ditolak
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Hanya akun ADMIN yang dapat
          mengakses laporan keuangan.
        </p>

      </div>
    );
  }

  // =====================================
  // TAMPILAN UTAMA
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
              Pantau omzet, modal, dan keuntungan toko.
            </p>

          </div>

        </div>

        <button
          disabled={loading}
          onClick={() =>
            setRefreshKey((previous) => previous + 1)
          }
          className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >

          <RefreshCw
            size={18}
            className={loading ? "animate-spin" : ""}
          />

          Refresh

        </button>

      </div>

      {/* FILTER TANGGAL */}

      <div className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm">

        <div className="flex items-center gap-2">

          <CalendarDays
            size={20}
            className="text-blue-600"
          />

          <h2 className="font-semibold">
            Periode Laporan
          </h2>

        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">

          {periods.map((period) => (

            <button
              key={period.value}
              onClick={() =>
                changePeriod(period.value)
              }
              className={`rounded-xl px-3 py-3 text-sm font-semibold transition ${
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

              <label
                htmlFor="startDate"
                className="mb-2 block text-sm font-medium"
              >
                Tanggal Awal
              </label>

              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) =>
                  setStartDate(e.target.value)
                }
                className="w-full rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
              />

            </div>

            <div>

              <label
                htmlFor="endDate"
                className="mb-2 block text-sm font-medium"
              >
                Tanggal Akhir
              </label>

              <input
                id="endDate"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) =>
                  setEndDate(e.target.value)
                }
                className="w-full rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
              />

            </div>

            <button
              onClick={applyCustomFilter}
              className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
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

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <p className="flex-1">
            {error}
          </p>

          <button
            onClick={() =>
              setRefreshKey((previous) => previous + 1)
            }
            className="font-semibold underline"
          >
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

      {/* DATA KEUANGAN */}

      {!loading && data && (

        <>

          {/* =====================================
              STATISTIK UTAMA
          ===================================== */}

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

            <StatCard
              title="Total Omzet"
              value={rupiah(data.summary.revenue)}
              description={`${formatNumber(data.summary.transactions)} transaksi selesai`}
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
              icon={<Receipt size={24} />}
              iconColor="bg-orange-100 text-orange-600"
            />

            <StatCard
              title="Laba Penjualan"
              value={rupiah(data.summary.netProfit)}
              description={`Margin ${formatPercent(data.summary.margin)}`}
              icon={<TrendingUp size={24} />}
              iconColor="bg-green-100 text-green-600"
              valueColor={profitColor(
                data.summary.netProfit
              )}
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
              title="Pendapatan Setelah Biaya"
              value={rupiah(data.summary.netRevenue)}
              icon={<CircleDollarSign size={22} />}
              iconColor="bg-cyan-100 text-cyan-600"
            />

            <StatCard
              title="Laba Kotor"
              value={rupiah(data.summary.grossProfit)}
              icon={<TrendingUp size={22} />}
              iconColor="bg-emerald-100 text-emerald-600"
              valueColor={profitColor(
                data.summary.grossProfit
              )}
            />

            <StatCard
              title="Total Pembelian"
              value={rupiah(data.purchases.totalAmount)}
              description={`${data.purchases.transactions} transaksi pembelian`}
              icon={<ArrowDownToLine size={22} />}
              iconColor="bg-indigo-100 text-indigo-600"
            />

          </div>

          {/* =====================================
              GRAFIK OMZET DAN LABA
          ===================================== */}

          <div className="rounded-2xl border bg-white p-4 shadow-sm md:p-6">

            <div className="mb-6 flex items-center gap-3">

              <div className="rounded-xl bg-blue-100 p-3 text-blue-600">

                <BarChart3 size={24} />

              </div>

              <div>

                <h2 className="font-bold text-slate-900">
                  Grafik Omzet dan Laba
                </h2>

                <p className="mt-1 text-xs text-slate-500">

                  {data.chartMode === "monthly"
                    ? "Grafik berdasarkan bulan"
                    : "Grafik berdasarkan hari"}

                </p>

              </div>

            </div>

            <div className="h-[320px] w-full min-w-0 md:h-[380px]">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <BarChart
                  data={data.chart}
                  margin={{
                    top: 10,
                    right: 10,
                    left: 0,
                    bottom: 5,
                  }}
                >

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={formatChartDate}
                    tick={{
                      fontSize: 11,
                    }}
                    minTickGap={15}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    tickFormatter={formatCompact}
                    tick={{
                      fontSize: 11,
                    }}
                    width={55}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    formatter={(value) =>
                      rupiah(Number(value ?? 0))
                    }
                    labelFormatter={(label) =>
                      formatChartDate(String(label))
                    }
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                    }}
                  />

                  <Legend />

                  <ReferenceLine
                    y={0}
                    stroke="#94a3b8"
                  />

                  <Bar
                    dataKey="revenue"
                    name="Omzet"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={35}
                  />

                  <Bar
                    dataKey="netProfit"
                    name="Laba Penjualan"
                    fill="#16a34a"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={35}
                  >

                    {data.chart.map((item) => (

                      <Cell
                        key={item.date}
                        fill={
                          item.netProfit < 0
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

          {/* =====================================
              PERBANDINGAN CHANNEL
          ===================================== */}

          <div className="grid gap-6 xl:grid-cols-2">

            {/* DIAGRAM PENJUALAN */}

            <div className="min-w-0 rounded-2xl border bg-white p-5 shadow-sm">

              <h2 className="font-bold">
                Kontribusi Penjualan
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Perbandingan omzet toko dan Shopee.
              </p>

              {totalRevenue > 0 ? (

                <div className="h-[260px] w-full min-w-0">

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <PieChart>

                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={65}
                        outerRadius={95}
                        paddingAngle={3}
                      >

                        {pieData.map((item) => (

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

                <div className="flex h-[260px] flex-col items-center justify-center text-slate-400">

                  <BarChart3 size={45} />

                  <p className="mt-3 text-sm">
                    Belum ada omzet penjualan
                  </p>

                </div>

              )}

              <div className="space-y-5">

                <div>

                  <div className="mb-2 flex justify-between gap-3 text-sm">

                    <span className="font-medium">
                      Penjualan Toko
                    </span>

                    <span className="font-bold text-blue-600">
                      {formatPercent(offlinePercent)}
                    </span>

                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{
                        width: `${offlinePercent}%`,
                      }}
                    />

                  </div>

                  <p className="mt-2 text-sm font-bold">
                    {rupiah(offlineRevenue)}
                  </p>

                </div>

                <div>

                  <div className="mb-2 flex justify-between gap-3 text-sm">

                    <span className="font-medium">
                      Shopee
                    </span>

                    <span className="font-bold text-orange-600">
                      {formatPercent(shopeePercent)}
                    </span>

                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                    <div
                      className="h-full rounded-full bg-orange-500"
                      style={{
                        width: `${shopeePercent}%`,
                      }}
                    />

                  </div>

                  <p className="mt-2 text-sm font-bold">
                    {rupiah(shopeeRevenue)}
                  </p>

                </div>

              </div>

            </div>

            {/* DETAIL CHANNEL */}

            <div className="space-y-4">

              {/* PENJUALAN OFFLINE */}

              <div className="rounded-2xl border bg-white p-5 shadow-sm">

                <div className="mb-4 flex items-center gap-3">

                  <div className="rounded-xl bg-blue-100 p-3 text-blue-600">

                    <ShoppingCart size={25} />

                  </div>

                  <div>

                    <h2 className="font-bold">
                      Penjualan Toko
                    </h2>

                    <p className="text-xs text-slate-500">

                      {data.channels.offline.transactions}
                      {" transaksi"}

                    </p>

                  </div>

                </div>

                <FinanceRow
                  label="Omzet"
                  value={data.channels.offline.revenue}
                />

                <FinanceRow
                  label="Harga Pokok Penjualan"
                  value={data.channels.offline.totalCost}
                  deduction
                />

                <FinanceRow
                  label="Biaya Transaksi"
                  value={data.channels.offline.totalFees}
                  deduction
                />

                <div className="mt-3 border-t pt-3">

                  <p className="text-sm text-slate-500">
                    Laba Penjualan Toko
                  </p>

                  <p
                    className={`mt-1 text-2xl font-bold ${profitColor(
                      data.channels.offline.netProfit
                    )}`}
                  >

                    {rupiah(
                      data.channels.offline.netProfit
                    )}

                  </p>

                  <p className="mt-1 text-xs text-slate-500">

                    Margin:{" "}

                    {formatPercent(
                      data.channels.offline.margin
                    )}

                  </p>

                </div>

              </div>

              {/* PENJUALAN SHOPEE */}

              <div className="rounded-2xl border bg-white p-5 shadow-sm">

                <div className="mb-4 flex items-center gap-3">

                  <div className="rounded-xl bg-orange-100 p-3 text-orange-600">

                    <ShoppingBag size={25} />

                  </div>

                  <div>

                    <h2 className="font-bold">
                      Penjualan Shopee
                    </h2>

                    <p className="text-xs text-slate-500">

                      {data.channels.shopee.transactions}
                      {" transaksi"}

                    </p>

                  </div>

                </div>

                <FinanceRow
                  label="Omzet"
                  value={data.channels.shopee.revenue}
                />

                <FinanceRow
                  label="Harga Pokok Penjualan"
                  value={data.channels.shopee.totalCost}
                  deduction
                />

                <FinanceRow
                  label="Biaya Admin"
                  value={data.channels.shopee.adminFee}
                  deduction
                />

                <FinanceRow
                  label="Biaya Layanan"
                  value={data.channels.shopee.serviceFee}
                  deduction
                />

                <FinanceRow
                  label="Biaya Lainnya"
                  value={data.channels.shopee.otherFee}
                  deduction
                />

                <div className="mt-3 border-t pt-3">

                  <p className="text-sm text-slate-500">
                    Laba Penjualan Shopee
                  </p>

                  <p
                    className={`mt-1 text-2xl font-bold ${profitColor(
                      data.channels.shopee.netProfit
                    )}`}
                  >

                    {rupiah(
                      data.channels.shopee.netProfit
                    )}

                  </p>

                  <p className="mt-1 text-xs text-slate-500">

                    Margin:{" "}

                    {formatPercent(
                      data.channels.shopee.margin
                    )}

                  </p>

                </div>

              </div>

            </div>

          </div>

          {/* =====================================
              LAPORAN LABA RUGI PENJUALAN
          ===================================== */}

          <div className="rounded-2xl border bg-white p-5 shadow-sm md:p-6">

            <div className="mb-5 flex items-center gap-3">

              <div className="rounded-xl bg-green-100 p-3 text-green-600">

                <Receipt size={25} />

              </div>

              <div>

                <h2 className="font-bold">
                  Ringkasan Laba Rugi Penjualan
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
              label="Biaya Lainnya"
              value={data.summary.otherFee}
              deduction
            />

            <div className="my-4 border-t" />

            <div
              className={`rounded-xl p-5 ${
                Number(data.summary.netProfit) < 0
                  ? "bg-red-50"
                  : "bg-green-50"
              }`}
            >

              <p className="text-sm font-medium text-slate-600">
                Total Laba Penjualan
              </p>

              <p
                className={`mt-2 break-words text-3xl font-bold ${profitColor(
                  data.summary.netProfit
                )}`}
              >

                {rupiah(data.summary.netProfit)}

              </p>

              <p className="mt-2 text-sm text-slate-600">

                Margin keuntungan:{" "}

                <span className="font-bold">

                  {formatPercent(data.summary.margin)}

                </span>

              </p>

            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-700">

              <AlertTriangle
                size={18}
                className="shrink-0"
              />

              <p>
                Laba penjualan belum dikurangi
                biaya operasional, listrik, gaji,
                sewa, pajak, dan penyesuaian nilai
                persediaan dari Stock Opname.
              </p>

            </div>

          </div>

          {/* =====================================
              NILAI PERSEDIAAN
          ===================================== */}

          <div className="space-y-4">

            <div className="flex items-center gap-3">

              <div className="rounded-xl bg-purple-100 p-3 text-purple-600">

                <Boxes size={25} />

              </div>

              <div>

                <h2 className="text-xl font-bold">
                  Nilai Persediaan
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Berdasarkan stok saat ini, bukan periode laporan.
                </p>

              </div>

            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

              <StatCard
                title="Modal Persediaan"
                value={rupiah(
                  data.inventory.totalCostValue
                )}
                description="Stok × harga modal"
                icon={<Wallet size={24} />}
                iconColor="bg-blue-100 text-blue-600"
              />

              <StatCard
                title="Estimasi Nilai Jual Toko"
                value={rupiah(
                  data.inventory.totalSellingValue
                )}
                description="Stok × harga jual normal"
                icon={<ShoppingCart size={24} />}
                iconColor="bg-green-100 text-green-600"
              />

              <StatCard
                title="Estimasi Nilai Jual Shopee"
                value={rupiah(
                  data.inventory.totalShopeeValue
                )}
                description="Belum dipotong biaya marketplace"
                icon={<ShoppingBag size={24} />}
                iconColor="bg-orange-100 text-orange-600"
              />

              <StatCard
                title="Potensi Laba Kotor Toko"
                value={rupiah(
                  data.inventory.potentialGrossProfit
                )}
                description="Jika seluruh stok terjual dengan harga normal"
                icon={<TrendingUp size={24} />}
                iconColor="bg-purple-100 text-purple-600"
                valueColor={profitColor(
                  data.inventory.potentialGrossProfit
                )}
              />

            </div>

            {/* KONDISI STOK */}

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

              <div className="rounded-xl border bg-white p-4">

                <p className="text-xs text-slate-500">
                  Total Jenis Barang
                </p>

                <p className="mt-2 text-2xl font-bold">

                  {formatNumber(
                    data.inventory.totalProducts
                  )}

                </p>

              </div>

              <div className="rounded-xl border bg-white p-4">

                <p className="text-xs text-slate-500">
                  Barang Aktif
                </p>

                <p className="mt-2 text-2xl font-bold text-green-600">

                  {formatNumber(
                    data.inventory.activeProducts
                  )}

                </p>

              </div>

              <div className="rounded-xl border bg-white p-4">

                <p className="text-xs text-slate-500">
                  Stok Menipis
                </p>

                <p className="mt-2 text-2xl font-bold text-amber-600">

                  {formatNumber(
                    data.inventory.lowStockProducts
                  )}

                </p>

              </div>

              <div className="rounded-xl border bg-white p-4">

                <p className="text-xs text-slate-500">
                  Stok Habis
                </p>

                <p className="mt-2 text-2xl font-bold text-red-600">

                  {formatNumber(
                    data.inventory.outOfStockProducts
                  )}

                </p>

              </div>

            </div>

            <p className="text-xs text-slate-500">
              Nilai persediaan mencakup seluruh barang,
              termasuk barang nonaktif yang masih memiliki stok.
              Estimasi nilai jual toko dan Shopee merupakan
              dua skenario alternatif untuk persediaan yang sama.
            </p>

          </div>

          {/* =====================================
              TABEL RINCIAN PERIODE
          ===================================== */}

          <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

            <div className="border-b p-5">

              <h2 className="font-bold">
                Rincian Keuangan
              </h2>

              <p className="mt-1 text-xs text-slate-500">

                {data.chartMode === "monthly"
                  ? "Rincian setiap bulan"
                  : "Rincian setiap hari"}

              </p>

            </div>

            <div className="overflow-x-auto">

              <table className="w-full min-w-[750px] text-left text-sm">

                <thead className="bg-slate-50 text-xs text-slate-600">

                  <tr>

                    <th className="p-4">
                      Periode
                    </th>

                    <th className="p-4 text-center">
                      Transaksi
                    </th>

                    <th className="p-4 text-right">
                      Omzet
                    </th>

                    <th className="p-4 text-right">
                      HPP
                    </th>

                    <th className="p-4 text-right">
                      Biaya
                    </th>

                    <th className="p-4 text-right">
                      Laba
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {[...data.chart]
                    .reverse()
                    .map((item) => (

                    <tr
                      key={item.date}
                      className="border-t hover:bg-slate-50"
                    >

                      <td className="whitespace-nowrap p-4 font-medium">

                        {formatChartDate(item.date)}

                      </td>

                      <td className="p-4 text-center">

                        {formatNumber(
                          item.transactions
                        )}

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

                      <td
                        className={`whitespace-nowrap p-4 text-right font-bold ${profitColor(
                          item.netProfit
                        )}`}
                      >

                        {rupiah(item.netProfit)}

                      </td>

                    </tr>

                  ))}

                </tbody>

                <tfoot className="border-t bg-slate-100 font-bold">

                  <tr>

                    <td className="p-4">
                      TOTAL
                    </td>

                    <td className="p-4 text-center">

                      {formatNumber(
                        data.summary.transactions
                      )}

                    </td>

                    <td className="whitespace-nowrap p-4 text-right">

                      {rupiah(
                        data.summary.revenue
                      )}

                    </td>

                    <td className="whitespace-nowrap p-4 text-right">

                      {rupiah(
                        data.summary.totalCost
                      )}

                    </td>

                    <td className="whitespace-nowrap p-4 text-right">

                      {rupiah(
                        data.summary.totalFees
                      )}

                    </td>

                    <td
                      className={`whitespace-nowrap p-4 text-right ${profitColor(
                        data.summary.netProfit
                      )}`}
                    >

                      {rupiah(
                        data.summary.netProfit
                      )}

                    </td>

                  </tr>

                </tfoot>

              </table>

            </div>

          </div>

          {/* WAKTU UPDATE */}

          <p className="pb-4 text-center text-xs text-slate-400">

            Data diperbarui:{" "}

            {formatDateTime(data.generatedAt)}

            {" WIB"}

          </p>

        </>

      )}

    </div>
  );
}
