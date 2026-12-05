
"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  LayoutDashboard,
  Wallet,
  TrendingUp,
  Package,
  ShoppingCart,
  ShoppingBag,
  TriangleAlert,
  RefreshCw,
  Receipt,
  Banknote,
  ArrowDownToLine,
  ArrowRight,
  LoaderCircle,
  Clock,
  ShieldAlert,
  Boxes,
  type LucideIcon,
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
} from "recharts";

// =====================================
// TYPES
// =====================================

type Totals = {
  transactions: number;
  revenue: string;
  totalCost: string;
  totalFees: string;
  netRevenue: string;
  grossProfit: string;
  netProfit: string;
  expenses: string;
  profitAfterExpenses: string;
};

type Channels = {
  offline: Totals;
  shopee: Totals;
};

type PurchaseSummary = {
  transactions: number;
  totalAmount: string;
};

type Inventory = {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  totalStockAlerts: number;
  totalCostValue: string;
  totalSellingValue: string;
  totalShopeeValue: string;
  potentialProfit: string;
  potentialShopeeProfit: string;
};

type ChartData = {
  date: string;
  label: string;
  offline: number;
  shopee: number;
  revenue: number;
  netProfit: number;
  transactions: number;
};

type StockAlert = {
  id: number;
  name: string;
  sku: string;
  stock: number;
  minimumStock: number;
  category: string;
  unit: string;
  status: "EMPTY" | "LOW";
};

type Transaction = {
  id: number;
  invoiceNumber: string;
  orderNumber: string | null;
  customerName: string | null;
  channel: "OFFLINE" | "SHOPEE";
  totalAmount: string;
  totalCost: string;
  totalFees: string;
  netProfit: string;
  totalItems: number;
  user: string;
  createdAt: string;
};

type DashboardData = {
  date: string;
  generatedAt: string;

  today: Totals;
  month: Totals;

  channels: {
    today: Channels;
    month: Channels;
  };

  purchases: {
    today: PurchaseSummary;
    month: PurchaseSummary;
  };

  inventory: Inventory;
  chart: ChartData[];
  stockAlerts: StockAlert[];
  recentTransactions: Transaction[];
};

// =====================================
// FORMAT
// =====================================

function rupiah(value: string | number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function numberFormat(value: number) {
  return value.toLocaleString("id-ID");
}

function compactRupiah(value: number) {
  const absolute = Math.abs(value);

  if (absolute >= 1000000000) {
    return `${(value / 1000000000).toFixed(1)} M`;
  }

  if (absolute >= 1000000) {
    return `${(value / 1000000).toFixed(1)} Jt`;
  }

  if (absolute >= 1000) {
    return `${(value / 1000).toFixed(0)} Rb`;
  }

  return String(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

// =====================================
// STAT CARD
// =====================================

type StatCardProps = {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  color: string;
  valueColor?: string;
  href?: string;
};

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  color,
  valueColor,
  href,
}: StatCardProps) {
  const content = (
    <div className="h-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md md:p-5">

      <div className="flex items-start justify-between gap-2">

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={23} />
        </div>

        {href && (
          <ArrowRight
            size={17}
            className="text-slate-400"
          />
        )}

      </div>

      <p className="mt-4 text-xs font-medium text-slate-500 md:text-sm">
        {title}
      </p>

      <h2
        className={`mt-2 break-words text-lg font-bold md:text-2xl ${
          valueColor || "text-slate-900"
        }`}
      >
        {value}
      </h2>

      <p className="mt-2 text-xs leading-relaxed text-slate-400">
        {description}
      </p>

    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block min-w-0">
        {content}
      </Link>
    );
  }

  return content;
}

// =====================================
// DASHBOARD
// =====================================

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] =
    useState<DashboardData | null>(null);

  const [period, setPeriod] =
    useState<"today" | "month">("today");

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [autoRefresh, setAutoRefresh] =
    useState(true);

  const [error, setError] =
    useState("");

  const [forbidden, setForbidden] =
    useState(false);

  const requestRef =
    useRef<AbortController | null>(null);

  // =====================================
  // LOAD DATA
  // =====================================

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (requestRef.current) return;

      const controller =
        new AbortController();

      requestRef.current = controller;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");
      setForbidden(false);

      try {
        const response = await fetch(
          "/api/dashboard",
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
  router.replace("/login");
  return;
}

        if (response.status === 403) {
          setForbidden(true);
          setData(null);
          return;
        }

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message ||
              "Gagal mengambil data dashboard"
          );
        }

        if (
          !result.today ||
          !result.month ||
          !result.inventory ||
          !result.channels ||
          !result.purchases ||
          !Array.isArray(result.chart) ||
          !Array.isArray(result.stockAlerts) ||
          !Array.isArray(result.recentTransactions)
        ) {
          throw new Error(
            "Format data dashboard tidak sesuai"
          );
        }

        if (!controller.signal.aborted) {
          setData(result as DashboardData);
        }

      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Tidak dapat terhubung ke server"
        );

      } finally {
        if (
          requestRef.current === controller
        ) {
          requestRef.current = null;
          setLoading(false);
          setRefreshing(false);
        }
      }
      },
    [router]
  );

  // =====================================
  // INITIAL LOAD
  // =====================================

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);

    return () => {
      clearTimeout(timer);

      const controller = requestRef.current;

      requestRef.current = null;

      controller?.abort();
    };
  }, [loadDashboard]);

  // =====================================
  // AUTO REFRESH 30 DETIK
  // =====================================

  useEffect(() => {
    if (!autoRefresh || forbidden) return;

    const timer = setInterval(() => {
      if (
        document.visibilityState === "visible"
      ) {
        void loadDashboard(true);
      }
    }, 30000);

    return () => clearInterval(timer);
  }, [
    autoRefresh,
    forbidden,
    loadDashboard,
  ]);

  // =====================================
  // STAFF ACCESS
  // =====================================

  if (forbidden) {
    return (
      <div className="space-y-6">

        <h1 className="text-3xl font-bold">
          Dashboard
        </h1>

        <div className="rounded-2xl border bg-white p-8 text-center">

          <ShieldAlert
            size={55}
            className="mx-auto text-orange-500"
          />

          <h2 className="mt-4 text-xl font-bold">
            Selamat Datang di StockStore
          </h2>

          <p className="mt-3 text-sm text-slate-500">
            Ringkasan keuangan hanya tersedia
            untuk administrator.
          </p>

          <div className="mx-auto mt-6 grid max-w-lg gap-3 sm:grid-cols-2">

            <Link
              href="/sales"
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 p-4 font-semibold text-white"
            >
              <ShoppingCart size={20} />
              Buka Kasir
            </Link>

            <Link
              href="/products"
              className="flex items-center justify-center gap-2 rounded-xl border p-4 font-semibold"
            >
              <Package size={20} />
              Data Barang
            </Link>

          </div>

        </div>

      </div>
    );
  }

  // =====================================
  // LOADING
  // =====================================

  if (loading && !data) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4">

        <LoaderCircle
          size={42}
          className="animate-spin text-blue-600"
        />

        <h2 className="font-semibold text-slate-700">
          Memuat Dashboard
        </h2>

        <p className="text-sm text-slate-400">
          Mengambil data dari database...
        </p>

      </div>
    );
  }

  // =====================================
  // ERROR INITIAL
  // =====================================

  if (!data) {
    return (
      <div className="rounded-2xl border bg-white p-10 text-center">

        <TriangleAlert
          size={48}
          className="mx-auto text-red-500"
        />

        <h2 className="mt-4 text-xl font-bold">
          Dashboard Gagal Dimuat
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          {error || "Data tidak tersedia"}
        </p>

        <button
          onClick={() => void loadDashboard()}
          className="mx-auto mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white"
        >
          <RefreshCw size={18} />
          Coba Lagi
        </button>

      </div>
    );
  }

  // =====================================
  // DATA PERIODE
  // =====================================

  const summary = data[period];

  const channels = data.channels[period];

  const purchases = data.purchases[period];

  const inventory = data.inventory;

  const periodLabel =
    period === "today"
      ? "Hari Ini"
      : "Bulan Ini";

  const offlineRevenue = Number(
    channels.offline.revenue
  );

  const shopeeRevenue = Number(
    channels.shopee.revenue
  );

  const totalRevenue =
    offlineRevenue + shopeeRevenue;

  const offlinePercent =
    totalRevenue > 0
      ? (offlineRevenue / totalRevenue) * 100
      : 0;

  const shopeePercent =
    totalRevenue > 0
      ? (shopeeRevenue / totalRevenue) * 100
      : 0;

  const pieData = [
    {
      name: "Toko Offline",
      value: offlineRevenue,
      color: "#2563eb",
    },
    {
      name: "Shopee",
      value: shopeeRevenue,
      color: "#f97316",
    },
  ];

  const profit = Number(
    summary.profitAfterExpenses
  );

  const profitMargin =
    Number(summary.revenue) > 0
      ? (profit / Number(summary.revenue)) * 100
      : 0;

  // =====================================
  // QUICK ACTIONS
  // =====================================

  const quickActions = [
    {
      name: "Kasir Toko",
      href: "/sales",
      icon: ShoppingCart,
      color: "bg-blue-50 text-blue-600",
    },
    {
      name: "Penjualan Shopee",
      href: "/shopee",
      icon: ShoppingBag,
      color: "bg-orange-50 text-orange-600",
    },
    {
      name: "Barang Masuk",
      href: "/purchases",
      icon: ArrowDownToLine,
      color: "bg-green-50 text-green-600",
    },
    {
      name: "Data Barang",
      href: "/products",
      icon: Package,
      color: "bg-purple-50 text-purple-600",
    },
    {
      name: "Biaya Operasional",
      href: "/expenses",
      icon: Banknote,
      color: "bg-red-50 text-red-600",
    },
    {
      name: "Laporan Penjualan",
      href: "/reports",
      icon: Receipt,
      color: "bg-cyan-50 text-cyan-600",
    },
  ];

  // =====================================
  // MAIN UI
  // =====================================

  return (
    <div className="space-y-6 pb-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">

          <div className="rounded-2xl bg-blue-100 p-3 text-blue-600">
            <LayoutDashboard size={30} />
          </div>

          <div>

            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Dashboard
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Ringkasan performa StockStore
            </p>

          </div>

        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            onClick={() =>
              setAutoRefresh((value) => !value)
            }
            aria-pressed={autoRefresh}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
              autoRefresh
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
          >

            <span
              className={`h-2 w-2 rounded-full ${
                autoRefresh
                  ? "animate-pulse bg-green-500"
                  : "bg-slate-400"
              }`}
            />

            {autoRefresh
              ? "Auto Refresh ON"
              : "Auto Refresh OFF"}

          </button>

          <button
            onClick={() =>
              void loadDashboard(true)
            }
            disabled={refreshing || loading}
            className="flex items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >

            <RefreshCw
              size={17}
              className={
                refreshing ? "animate-spin" : ""
              }
            />

            Refresh

          </button>

        </div>

      </div>

      {/* LAST UPDATE */}

      <div className="flex items-center gap-2 text-xs text-slate-500">

        <Clock size={15} />

        Terakhir diperbarui:{" "}

        {formatTime(data.generatedAt)} WIB

        {refreshing && " · Memperbarui..."}

      </div>

      {/* ERROR REFRESH */}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800">

          <TriangleAlert
            size={20}
            className="shrink-0"
          />

          <p>
            {error}. Data terakhir masih
            ditampilkan.
          </p>

        </div>
      )}

      {/* FILTER PERIODE */}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4">

        <div>

          <h2 className="font-bold">
            Ringkasan Keuangan
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Pilih periode laporan
          </p>

        </div>

        <div className="flex rounded-xl bg-slate-100 p-1">

          {(
            [
              ["today", "Hari Ini"],
              ["month", "Bulan Ini"],
            ] as const
          ).map(([value, label]) => (

            <button
              key={value}
              onClick={() => setPeriod(value)}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                period === value
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500"
              }`}
            >

              {label}

            </button>

          ))}

        </div>

      </div>

      {/* STAT CARDS */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        <StatCard
          title={`Omzet ${periodLabel}`}
          value={rupiah(summary.revenue)}
          description="Penjualan setelah diskon"
          icon={Wallet}
          color="bg-blue-100 text-blue-600"
          href="/finance"
        />

        <StatCard
          title="Laba Setelah Operasional"
          value={rupiah(profit)}
          description={`Margin ${profitMargin.toFixed(1)}%`}
          icon={TrendingUp}
          color="bg-green-100 text-green-600"
          valueColor={
            profit >= 0
              ? "text-green-600"
              : "text-red-600"
          }
          href="/finance"
        />

        <StatCard
          title="Total Transaksi"
          value={numberFormat(
            summary.transactions
          )}
          description="Toko offline dan Shopee"
          icon={Receipt}
          color="bg-cyan-100 text-cyan-600"
          href="/reports"
        />

        <StatCard
          title="Biaya Operasional"
          value={rupiah(summary.expenses)}
          description={periodLabel}
          icon={Banknote}
          color="bg-red-100 text-red-600"
          href="/expenses"
        />

        <StatCard
          title="Modal Persediaan"
          value={rupiah(
            inventory.totalCostValue
          )}
          description="Nilai stok saat ini"
          icon={Package}
          color="bg-purple-100 text-purple-600"
          href="/products"
        />

        <StatCard
          title="Total Produk Aktif"
          value={numberFormat(
            inventory.activeProducts
          )}
          description={`${inventory.inactiveProducts} produk nonaktif`}
          icon={Boxes}
          color="bg-indigo-100 text-indigo-600"
          href="/products"
        />

        <StatCard
          title="Pembelian Barang"
          value={rupiah(
            purchases.totalAmount
          )}
          description={`${purchases.transactions} transaksi pembelian`}
          icon={ArrowDownToLine}
          color="bg-teal-100 text-teal-600"
          href="/purchases"
        />

        <StatCard
          title="Peringatan Stok"
          value={`${inventory.totalStockAlerts} Barang`}
          description={`${inventory.lowStockProducts} menipis, ${inventory.outOfStockProducts} habis`}
          icon={TriangleAlert}
          color="bg-orange-100 text-orange-600"
          href="/products"
        />

      </div>

      {/* QUICK ACTIONS */}

      <div className="rounded-2xl border bg-white p-4 shadow-sm md:p-5">

        <h2 className="font-bold text-slate-900">
          Akses Cepat
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">

          {quickActions.map((action) => {
            const Icon = action.icon;

            return (

              <Link
                key={action.href}
                href={action.href}
                className="flex flex-col items-center justify-center gap-3 rounded-xl border p-4 text-center transition hover:bg-slate-50"
              >

                <div
                  className={`rounded-xl p-3 ${action.color}`}
                >
                  <Icon size={24} />
                </div>

                <span className="text-xs font-semibold text-slate-700">
                  {action.name}
                </span>

              </Link>

            );
          })}

        </div>

      </div>

      {/* CHARTS */}

      <div className="grid gap-5 xl:grid-cols-3">

        {/* BAR CHART */}

        <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5 xl:col-span-2">

          <h2 className="font-bold text-slate-900">
            Grafik Penjualan
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Omzet toko dan Shopee 7 hari terakhir
          </p>

          <div className="mt-5 h-[300px] w-full">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <BarChart
                data={data.chart}
                margin={{
                  top: 10,
                  right: 5,
                  left: 0,
                  bottom: 0,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  tickFormatter={compactRupiah}
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />

                <Tooltip
                  formatter={(value) =>
                    rupiah(Number(value ?? 0))
                  }
                  contentStyle={{
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />

                <Legend
                  wrapperStyle={{
                    fontSize: "12px",
                  }}
                />

                <Bar
                  dataKey="offline"
                  name="Toko Offline"
                  fill="#2563eb"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={35}
                />

                <Bar
                  dataKey="shopee"
                  name="Shopee"
                  fill="#f97316"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={35}
                />

              </BarChart>

            </ResponsiveContainer>

          </div>

        </div>

        {/* PIE CHART */}

        <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5">

          <h2 className="font-bold text-slate-900">
            Distribusi Penjualan
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Berdasarkan omzet {periodLabel.toLowerCase()}
          </p>

          {totalRevenue > 0 ? (

            <div className="relative mt-3 h-[230px]">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <PieChart>

                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={3}
                    stroke="none"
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

                </PieChart>

              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">

                <p className="text-3xl font-bold text-slate-900">
                  {summary.transactions}
                </p>

                <p className="text-xs text-slate-500">
                  Transaksi
                </p>

              </div>

            </div>

          ) : (

            <div className="flex h-[230px] flex-col items-center justify-center text-slate-400">

              <ShoppingCart size={40} />

              <p className="mt-3 text-sm">
                Belum ada penjualan
              </p>

            </div>

          )}

          <div className="space-y-3">

            <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 p-3">

              <div className="flex items-center gap-2">

                <ShoppingCart
                  size={20}
                  className="text-blue-600"
                />

                <div>

                  <p className="text-xs text-blue-600">
                    Toko Offline
                  </p>

                  <p className="text-sm font-bold text-blue-700">
                    {rupiah(offlineRevenue)}
                  </p>

                </div>

              </div>

              <span className="text-sm font-bold text-blue-600">
                {offlinePercent.toFixed(1)}%
              </span>

            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl bg-orange-50 p-3">

              <div className="flex items-center gap-2">

                <ShoppingBag
                  size={20}
                  className="text-orange-600"
                />

                <div>

                  <p className="text-xs text-orange-600">
                    Shopee
                  </p>

                  <p className="text-sm font-bold text-orange-700">
                    {rupiah(shopeeRevenue)}
                  </p>

                </div>

              </div>

              <span className="text-sm font-bold text-orange-600">
                {shopeePercent.toFixed(1)}%
              </span>

            </div>

          </div>

        </div>

      </div>

      {/* FINANCIAL BREAKDOWN */}

      <div className="grid gap-5 xl:grid-cols-2">

        {/* LABA RUGI */}

        <div className="rounded-2xl border bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between gap-2">

            <div>

              <h2 className="font-bold">
                Ringkasan Laba Rugi
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {periodLabel}
              </p>

            </div>

            <Link
              href="/finance"
              className="text-xs font-semibold text-blue-600"
            >
              Detail Keuangan
            </Link>

          </div>

          <div className="mt-5 divide-y">

            {[
              {
                label: "Omzet Penjualan",
                value: Number(summary.revenue),
              },
              {
                label: "Harga Pokok Penjualan",
                value: -Number(summary.totalCost),
              },
              {
                label: "Laba Kotor",
                value: Number(summary.grossProfit),
              },
              {
                label: "Biaya Marketplace",
                value: -Number(summary.totalFees),
              },
              {
                label: "Laba Penjualan",
                value: Number(summary.netProfit),
              },
              {
                label: "Biaya Operasional",
                value: -Number(summary.expenses),
              },
            ].map((item) => (

              <div
                key={item.label}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >

                <span className="text-slate-500">
                  {item.label}
                </span>

                <span
                  className={`text-right font-semibold ${
                    item.value < 0
                      ? "text-red-600"
                      : "text-slate-800"
                  }`}
                >

                  {rupiah(item.value)}

                </span>

              </div>

            ))}

          </div>

          <div
            className={`mt-4 rounded-xl p-4 ${
              profit >= 0
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }`}
          >

            <p className="text-sm font-medium">
              Laba Setelah Operasional
            </p>

            <h3 className="mt-2 break-words text-2xl font-bold">
              {rupiah(profit)}
            </h3>

          </div>

        </div>

        {/* INVENTORY VALUE */}

        <div className="rounded-2xl border bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between gap-2">

            <div>

              <h2 className="font-bold">
                Nilai Persediaan
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Berdasarkan stok saat ini
              </p>

            </div>

            <Package
              size={24}
              className="text-purple-600"
            />

          </div>

          <div className="mt-5 space-y-3">

            {[
              {
                label: "Total Modal Barang",
                value: inventory.totalCostValue,
                color: "bg-purple-50 text-purple-700",
              },
              {
                label: "Nilai Jual Offline",
                value: inventory.totalSellingValue,
                color: "bg-blue-50 text-blue-700",
              },
              {
                label: "Nilai Jual Shopee",
                value: inventory.totalShopeeValue,
                color: "bg-orange-50 text-orange-700",
              },
              {
                label: "Potensi Laba Kotor Offline",
                value: inventory.potentialProfit,
                color: "bg-green-50 text-green-700",
              },
              {
                label: "Potensi Laba Kotor Shopee",
                value: inventory.potentialShopeeProfit,
                color: "bg-amber-50 text-amber-700",
              },
            ].map((item) => (

              <div
                key={item.label}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl p-4 ${item.color}`}
              >

                <p className="text-xs font-medium">
                  {item.label}
                </p>

                <p className="break-all text-sm font-bold">
                  {rupiah(item.value)}
                </p>

              </div>

            ))}

          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            Potensi laba merupakan estimasi
            jika seluruh stok terjual pada
            harga saat ini, sebelum biaya
            marketplace dan operasional.
          </p>

        </div>

      </div>

      {/* STOCK ALERTS */}

      <div className="rounded-2xl border bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-orange-100 p-3 text-orange-600">
              <TriangleAlert size={23} />
            </div>

            <div>

              <h2 className="font-bold">
                Peringatan Stok
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {inventory.totalStockAlerts} barang
                perlu diperiksa
              </p>

            </div>

          </div>

          <Link
            href="/products"
            className="flex items-center gap-1 text-xs font-semibold text-blue-600"
          >
            Lihat Barang
            <ArrowRight size={15} />
          </Link>

        </div>

        {data.stockAlerts.length === 0 ? (

          <div className="p-10 text-center">

            <Package
              size={42}
              className="mx-auto text-green-500"
            />

            <p className="mt-3 font-semibold text-green-600">
              Tidak Ada Peringatan Stok
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Semua produk aktif berada
              di atas minimum stok.
            </p>

          </div>

        ) : (

          <div className="divide-y">

            {data.stockAlerts.map((item) => (

              <div
                key={item.id}
                className="flex items-center gap-3 p-4 md:p-5"
              >

                <div className="rounded-xl bg-slate-100 p-3 text-slate-500">

                  <Package size={21} />

                </div>

                <div className="min-w-0 flex-1">

                  <h3 className="break-words text-sm font-semibold">
                    {item.name}
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    {item.sku} · {item.category}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Minimum: {item.minimumStock}{" "}
                    {item.unit}
                  </p>

                </div>

                <div className="shrink-0 text-right">

                  <span
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                      item.status === "EMPTY"
                        ? "bg-red-100 text-red-600"
                        : "bg-orange-100 text-orange-600"
                    }`}
                  >

                    {item.status === "EMPTY"
                      ? "Habis"
                      : "Menipis"}

                  </span>

                  <p className="mt-2 text-sm font-bold">
                    {item.stock} {item.unit}
                  </p>

                </div>

              </div>

            ))}

          </div>

        )}

      </div>

      {/* RECENT TRANSACTIONS */}

      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
              <Receipt size={23} />
            </div>

            <div>

              <h2 className="font-bold">
                Transaksi Terbaru
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                10 transaksi terakhir semua periode
              </p>

            </div>

          </div>

          <Link
            href="/reports"
            className="flex items-center gap-1 text-xs font-semibold text-blue-600"
          >
            Lihat Laporan
            <ArrowRight size={15} />
          </Link>

        </div>

        {data.recentTransactions.length === 0 ? (

          <div className="p-10 text-center">

            <Receipt
              size={45}
              className="mx-auto text-slate-300"
            />

            <p className="mt-3 text-sm text-slate-500">
              Belum ada transaksi penjualan
            </p>

          </div>

        ) : (

          <>

            {/* DESKTOP */}

            <div className="hidden overflow-x-auto lg:block">

              <table className="w-full whitespace-nowrap text-left text-sm">

                <thead className="bg-slate-50 text-xs text-slate-500">

                  <tr>

                    {[
                      "Invoice",
                      "Channel",
                      "Pelanggan",
                      "Tanggal",
                      "Total",
                      "Laba Penjualan",
                      "Kasir",
                    ].map((heading) => (

                      <th
                        key={heading}
                        className="px-4 py-4 font-semibold"
                      >
                        {heading}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {data.recentTransactions.map(
                    (transaction) => (

                      <tr
                        key={transaction.id}
                        className="border-t hover:bg-slate-50"
                      >

                        <td className="px-4 py-4">

                          <p className="font-semibold">
                            {transaction.invoiceNumber}
                          </p>

                          {transaction.orderNumber && (

                            <p className="mt-1 text-xs text-slate-400">
                              {transaction.orderNumber}
                            </p>

                          )}

                        </td>

                        <td className="px-4 py-4">

                          <span
                            className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                              transaction.channel === "SHOPEE"
                                ? "bg-orange-100 text-orange-600"
                                : "bg-blue-100 text-blue-600"
                            }`}
                          >

                            {transaction.channel === "SHOPEE"
                              ? "Shopee"
                              : "Toko"}

                          </span>

                        </td>

                        <td className="px-4 py-4">
                          {transaction.customerName ||
                            "Pelanggan Umum"}
                        </td>

                        <td className="px-4 py-4 text-xs text-slate-500">
                          {formatDate(
                            transaction.createdAt
                          )}
                        </td>

                        <td className="px-4 py-4 font-semibold">
                          {rupiah(
                            transaction.totalAmount
                          )}
                        </td>

                        <td
                          className={`px-4 py-4 font-semibold ${
                            Number(transaction.netProfit) >= 0
                              ? "text-green-600"
                              : "text-red-600"
                          }`}
                        >
                          {rupiah(
                            transaction.netProfit
                          )}
                        </td>

                        <td className="px-4 py-4">
                          {transaction.user}
                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

            {/* MOBILE */}

            <div className="divide-y lg:hidden">

              {data.recentTransactions.map(
                (transaction) => (

                  <div
                    key={transaction.id}
                    className="p-4"
                  >

                    <div className="flex items-start gap-3">

                      <div
                        className={`rounded-xl p-3 ${
                          transaction.channel === "SHOPEE"
                            ? "bg-orange-100 text-orange-600"
                            : "bg-blue-100 text-blue-600"
                        }`}
                      >

                        {transaction.channel === "SHOPEE" ? (
                          <ShoppingBag size={22} />
                        ) : (
                          <ShoppingCart size={22} />
                        )}

                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="break-all text-sm font-bold">
                          {transaction.invoiceNumber}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {transaction.customerName ||
                            "Pelanggan Umum"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {formatDate(
                            transaction.createdAt
                          )}
                        </p>

                      </div>

                      <span
                        className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                          transaction.channel === "SHOPEE"
                            ? "bg-orange-100 text-orange-600"
                            : "bg-blue-100 text-blue-600"
                        }`}
                      >

                        {transaction.channel === "SHOPEE"
                          ? "Shopee"
                          : "Toko"}

                      </span>

                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3">

                      <div className="rounded-lg bg-slate-50 p-3">

                        <p className="text-xs text-slate-500">
                          Total Penjualan
                        </p>

                        <p className="mt-1 break-words text-sm font-bold">
                          {rupiah(
                            transaction.totalAmount
                          )}
                        </p>

                      </div>

                      <div className="rounded-lg bg-green-50 p-3">

                        <p className="text-xs text-green-700">
                          Laba Penjualan
                        </p>

                        <p
                          className={`mt-1 break-words text-sm font-bold ${
                            Number(transaction.netProfit) >= 0
                              ? "text-green-700"
                              : "text-red-600"
                          }`}
                        >
                          {rupiah(
                            transaction.netProfit
                          )}
                        </p>

                      </div>

                    </div>

                  </div>

                )
              )}

            </div>

          </>

        )}

      </div>

      {/* FOOTER */}

      <div className="py-3 text-center text-xs text-slate-400">

        StockStore · Inventory Management System

        <p className="mt-1">
          {autoRefresh
            ? "Data diperbarui setiap 30 detik saat halaman aktif."
            : "Pembaruan otomatis dinonaktifkan."}
        </p>

      </div>

    </div>
  );
}
