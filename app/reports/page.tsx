
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

import {
  FileText,
  FileSpreadsheet,
  Download,
  Wallet,
  Package,
  ShoppingCart,
  ShoppingBag,
  TrendingUp,
  Receipt,
  CalendarDays,
  RefreshCw,
  LoaderCircle,
  AlertTriangle,
  Search,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Trophy,
  BarChart3,
  Boxes,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ReferenceLine,
} from "recharts";

// =====================================
// TYPES
// =====================================

type Period =
  | "today"
  | "month"
  | "year"
  | "custom";

type Channel =
  | "ALL"
  | "OFFLINE"
  | "SHOPEE";

type Tab =
  | "transactions"
  | "products"
  | "profit";

type ProductReport = {
  productId: number;
  name: string;
  sku: string;
  baseUnit: string;
  quantity: number;
  transactions: number;
  revenue: string;
  totalCost: string;
  grossProfit: string;
  margin: number;
};

type SaleItem = {
  productId: number;
  name: string;
  sku: string;
  unitName: string;
  quantity: number;
  conversion: number;
  baseQuantity: number;
  costPrice: string;
  sellingPrice: string;
  subtotal: string;
  totalCost: string;
  grossProfit: string;
};

type Transaction = {
  id: number;
  invoiceNumber: string;
  orderNumber: string | null;
  channel: "OFFLINE" | "SHOPEE";
  customerName: string | null;
  user: string;
  createdAt: string;
  subtotal: string;
  discount: string;
  revenue: string;
  totalCost: string;
  adminFee: string;
  serviceFee: string;
  otherFee: string;
  totalFees: string;
  netProfit: string;
  items: SaleItem[];
};

type ReportData = {
  period: Period;
  channel: Channel;
  startDate: string;
  endDate: string;

  summary: {
    transactions: number;
    totalProducts: number;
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

  channels: {
    offline: {
      transactions: number;
      revenue: string;
    };

    shopee: {
      transactions: number;
      revenue: string;
    };
  };

  products: ProductReport[];
  topProducts: ProductReport[];
  mostProfitableProducts: ProductReport[];
  transactions: Transaction[];
  generatedAt: string;
};

type ReportFilter = {
  period: Period;
  channel: Channel;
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
  return value.toLocaleString("id-ID");
}

function formatPercent(value: number) {
  return (
    new Intl.NumberFormat("id-ID", {
      maximumFractionDigits: 2,
    }).format(value) + "%"
  );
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(
    new Date(`${value}T00:00:00+07:00`)
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function channelLabel(channel: Channel) {
  if (channel === "OFFLINE") {
    return "Penjualan Toko";
  }

  if (channel === "SHOPEE") {
    return "Shopee";
  }

  return "Semua Penjualan";
}

function profitColor(value: string | number) {
  return Number(value) < 0
    ? "text-red-600"
    : "text-green-600";
}

function createQuery(filter: ReportFilter) {
  const params = new URLSearchParams({
    period: filter.period,
    channel: filter.channel,
  });

  if (filter.period === "custom") {
    params.set("startDate", filter.startDate);
    params.set("endDate", filter.endDate);
  }

  return params.toString();
}

// =====================================
// STAT CARD
// =====================================

function StatCard({
  title,
  value,
  description,
  icon,
  color,
  valueColor = "text-slate-900",
}: {
  title: string;
  value: string;
  description?: string;
  icon: ReactNode;
  color: string;
  valueColor?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5">

      <div className={`mb-4 inline-flex rounded-xl p-3 ${color}`}>
        {icon}
      </div>

      <p className="text-sm text-slate-500">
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
// CHANNEL BADGE
// =====================================

function ChannelBadge({
  channel,
}: {
  channel: "OFFLINE" | "SHOPEE";
}) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold ${
      channel === "SHOPEE"
        ? "bg-orange-100 text-orange-700"
        : "bg-blue-100 text-blue-700"
    }`}>

      {channel === "SHOPEE"
        ? <ShoppingBag size={13} />
        : <ShoppingCart size={13} />
      }

      {channel === "SHOPEE"
        ? "Shopee"
        : "Toko"
      }

    </span>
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
  return (
    <div className={`flex justify-between gap-4 py-2 text-sm ${
      bold ? "font-bold" : ""
    }`}>

      <span className="text-slate-600">
        {label}
      </span>

      <span className={`text-right ${
        deduction || Number(value) < 0
          ? "text-red-600"
          : "text-slate-900"
      }`}>

        {deduction && Number(value) > 0
          ? "- "
          : ""
        }

        {rupiah(value)}

      </span>

    </div>
  );
}

// =====================================
// HALAMAN LAPORAN
// =====================================

export default function ReportsPage() {
  const [data, setData] =
    useState<ReportData | null>(null);

  const [filter, setFilter] =
    useState<ReportFilter>({
      period: "month",
      channel: "ALL",
      startDate: "",
      endDate: "",
    });

  const [selectedPeriod, setSelectedPeriod] =
    useState<Period>("month");

  const [startDate, setStartDate] =
    useState(() => `${getToday().slice(0, 7)}-01`);

  const [endDate, setEndDate] =
    useState(() => getToday());

  const [tab, setTab] =
    useState<Tab>("transactions");

  const [search, setSearch] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [loading, setLoading] =
    useState(true);

  const [exporting, setExporting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [exportError, setExportError] =
    useState("");

  const [filterError, setFilterError] =
    useState("");

  const [forbidden, setForbidden] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [detail, setDetail] =
    useState<Transaction | null>(null);

  const pageSize = 15;

  // =====================================
  // LOAD DATA
  // =====================================

  const loadReport = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError("");
      setData(null);

      try {
        const query = createQuery(filter);

        const response = await fetch(
          `/api/reports?${query}`,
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
            "Gagal mengambil laporan"
          );
        }

        if (
          !result.summary ||
          !result.channels ||
          !Array.isArray(result.transactions) ||
          !Array.isArray(result.products) ||
          !Array.isArray(result.topProducts) ||
          !Array.isArray(
            result.mostProfitableProducts
          )
        ) {
          throw new Error(
            "Format API laporan tidak sesuai"
          );
        }

        setForbidden(false);
        setData(result as ReportData);
        setPage(1);

      } catch (err) {
        if (signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil laporan"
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
    const controller =
      new AbortController();

    const timer = setTimeout(() => {
      void loadReport(controller.signal);
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadReport, refreshKey]);

  // =====================================
  // FILTER
  // =====================================

  function changePeriod(period: Period) {
    setSelectedPeriod(period);
    setFilterError("");
    setExportError("");

    if (period === "custom") return;

    setLoading(true);
    setData(null);
    setPage(1);

    setFilter((previous) => ({
      ...previous,
      period,
      startDate: "",
      endDate: "",
    }));
  }

  function changeChannel(channel: Channel) {
    setLoading(true);
    setData(null);
    setPage(1);
    setExportError("");

    setFilter((previous) => ({
      ...previous,
      channel,
    }));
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
    setPage(1);
    setExportError("");

    setFilter((previous) => ({
      ...previous,
      period: "custom",
      startDate,
      endDate,
    }));
  }

  function refresh() {
    setLoading(true);

    setRefreshKey(
      (previous) => previous + 1
    );
  }

  function changeTab(value: Tab) {
    setTab(value);
    setSearch("");
    setPage(1);
  }

  // =====================================
  // EXPORT EXCEL
  // =====================================

  async function handleExport() {
    if (!data || exporting || loading) {
      return;
    }

    setExporting(true);
    setExportError("");

    let objectUrl: string | null = null;

    try {
      // Gunakan tanggal yang sedang ditampilkan
      // agar periode export sesuai laporan.

      const query = createQuery({
        period: "custom",
        channel: data.channel,
        startDate: data.startDate,
        endDate: data.endDate,
      });

      const response = await fetch(
        `/api/reports/export?${query}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        const result =
          await response.json().catch(() => null);

        throw new Error(
          result?.message ||
          "Gagal mengunduh laporan Excel"
        );
      }

      const contentType =
        response.headers.get("content-type") || "";

      if (
        !contentType.includes(
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
      ) {
        throw new Error(
          "File Excel tidak valid"
        );
      }

      const blob = await response.blob();

      objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = objectUrl;

      link.download =
        `Laporan_Penjualan_${data.channel}_${data.startDate}_${data.endDate}.xlsx`;

      document.body.appendChild(link);

      link.click();

      link.remove();

    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : "Gagal export laporan"
      );

    } finally {
      if (objectUrl) {
        const url = objectUrl;

        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
      }

      setExporting(false);
    }
  }

  // =====================================
  // PENCARIAN
  // =====================================

  const keyword = search.trim().toLowerCase();

  const filteredTransactions = (
    data?.transactions || []
  ).filter((sale) => {
    if (!keyword) return true;

    return (
      sale.invoiceNumber
        .toLowerCase()
        .includes(keyword) ||

      (sale.orderNumber || "")
        .toLowerCase()
        .includes(keyword) ||

      (sale.customerName || "")
        .toLowerCase()
        .includes(keyword) ||

      sale.user
        .toLowerCase()
        .includes(keyword) ||

      sale.items.some((item) =>
        item.name
          .toLowerCase()
          .includes(keyword) ||

        item.sku
          .toLowerCase()
          .includes(keyword)
      )
    );
  });

  const rankedProducts = tab === "profit"
    ? [...(data?.products || [])].sort(
        (a, b) =>
          Number(b.grossProfit) -
          Number(a.grossProfit)
      )
    : data?.products || [];

  const filteredProducts = rankedProducts
    .map((product, index) => ({
      ...product,
      rank: index + 1,
    }))
    .filter((product) => {
      if (!keyword) return true;

      return (
        product.name
          .toLowerCase()
          .includes(keyword) ||

        product.sku
          .toLowerCase()
          .includes(keyword)
      );
    });

  const totalRows =
    tab === "transactions"
      ? filteredTransactions.length
      : filteredProducts.length;

  const totalPages = Math.max(
    1,
    Math.ceil(totalRows / pageSize)
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const offset =
    (currentPage - 1) * pageSize;

  const visibleTransactions =
    filteredTransactions.slice(
      offset,
      offset + pageSize
    );

  const visibleProducts =
    filteredProducts.slice(
      offset,
      offset + pageSize
    );

  // =====================================
  // GRAFIK
  // =====================================

  const topProductsChart = (
    data?.topProducts || []
  ).map((product) => ({
    name: product.name,
    quantity: product.quantity,
    unit: product.baseUnit,
  }));

  const profitChart = (
    data?.mostProfitableProducts || []
  ).map((product) => ({
    name: product.name,
    profit: Number(product.grossProfit),
  }));

  const periods: {
    value: Period;
    label: string;
  }[] = [
    {
      value: "today",
      label: "Hari Ini",
    },
    {
      value: "month",
      label: "Bulan Ini",
    },
    {
      value: "year",
      label: "Tahun Ini",
    },
    {
      value: "custom",
      label: "Tanggal Khusus",
    },
  ];

  const channels: {
    value: Channel;
    label: string;
  }[] = [
    {
      value: "ALL",
      label: "Semua",
    },
    {
      value: "OFFLINE",
      label: "Penjualan Toko",
    },
    {
      value: "SHOPEE",
      label: "Shopee",
    },
  ];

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
          Hanya ADMIN yang dapat mengakses
          laporan penjualan.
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
            <FileText size={30} />
          </div>

          <div>

            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Laporan Penjualan
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Analisis transaksi dan performa barang.
            </p>

          </div>

        </div>

        <div className="flex w-full gap-2 sm:w-auto">

          <button
            onClick={refresh}
            disabled={loading || exporting}
            className="rounded-xl border bg-white p-3 hover:bg-slate-50 disabled:opacity-50"
            aria-label="Refresh laporan"
          >
            <RefreshCw
              size={20}
              className={
                loading ? "animate-spin" : ""
              }
            />
          </button>

          <button
            onClick={() => void handleExport()}
            disabled={
              loading ||
              exporting ||
              !data
            }
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
          >

            {exporting
              ? (
                <LoaderCircle
                  size={20}
                  className="animate-spin"
                />
              )
              : <Download size={20} />
            }

            {exporting
              ? "Menyiapkan Excel..."
              : "Download Excel"
            }

          </button>

        </div>

      </div>

      {/* FILTER */}

      <div className="space-y-5 rounded-2xl border bg-white p-4 shadow-sm md:p-5">

        <div className="flex items-center gap-2">

          <CalendarDays
            size={21}
            className="text-blue-600"
          />

          <h2 className="font-bold">
            Filter Laporan
          </h2>

        </div>

        {/* FILTER PERIODE */}

        <div>

          <p className="mb-2 text-sm font-medium text-slate-600">
            Periode
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">

            {periods.map((period) => (

              <button
                key={period.value}
                disabled={exporting}
                onClick={() =>
                  changePeriod(period.value)
                }
                className={`rounded-xl px-3 py-3 text-sm font-semibold disabled:opacity-50 ${
                  selectedPeriod === period.value
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >

                {period.label}

              </button>

            ))}

          </div>

        </div>

        {/* TANGGAL KHUSUS */}

        {selectedPeriod === "custom" && (

          <div className="grid items-end gap-3 sm:grid-cols-3">

            <div>

              <label
                htmlFor="report-start"
                className="mb-2 block text-sm font-medium"
              >
                Tanggal Awal
              </label>

              <input
                id="report-start"
                type="date"
                value={startDate}
                onChange={(event) =>
                  setStartDate(event.target.value)
                }
                className="w-full rounded-xl border p-3 text-sm"
              />

            </div>

            <div>

              <label
                htmlFor="report-end"
                className="mb-2 block text-sm font-medium"
              >
                Tanggal Akhir
              </label>

              <input
                id="report-end"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(event) =>
                  setEndDate(event.target.value)
                }
                className="w-full rounded-xl border p-3 text-sm"
              />

            </div>

            <button
              disabled={exporting}
              onClick={applyCustomFilter}
              className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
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

        {/* FILTER CHANNEL */}

        <div>

          <p className="mb-2 text-sm font-medium text-slate-600">
            Channel Penjualan
          </p>

          <div className="grid grid-cols-3 gap-2">

            {channels.map((channel) => (

              <button
                key={channel.value}
                disabled={exporting}
                onClick={() =>
                  changeChannel(channel.value)
                }
                className={`rounded-xl px-2 py-3 text-xs font-semibold disabled:opacity-50 sm:text-sm ${
                  filter.channel === channel.value
                    ? channel.value === "SHOPEE"
                      ? "bg-orange-500 text-white"
                      : "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >

                {channel.label}

              </button>

            ))}

          </div>

        </div>

        {data && !loading && (

          <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">

            <p>
              Periode:{" "}
              <strong>
                {formatDate(data.startDate)}
                {" — "}
                {formatDate(data.endDate)}
              </strong>
              {" (WIB)"}
            </p>

            <p className="mt-1">
              Channel:{" "}
              <strong>
                {channelLabel(data.channel)}
              </strong>
            </p>

          </div>

        )}

      </div>

      {/* ERROR */}

      {(error || exportError) && (

        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <p className="flex-1">
            {error || exportError}
          </p>

          <button
            onClick={() => {
              if (error) {
                refresh();
              } else {
                setExportError("");
              }
            }}
            className="font-semibold underline"
          >

            {error ? "Coba Lagi" : "Tutup"}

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

          Memuat laporan penjualan...

        </div>

      )}

      {!loading && data && (

        <>

          {/* STATISTIK UTAMA */}

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">

            <StatCard
              title="Total Omzet"
              value={rupiah(data.summary.revenue)}
              description="Setelah diskon penjualan"
              icon={<Wallet size={24} />}
              color="bg-blue-100 text-blue-600"
            />

            <StatCard
              title="Total HPP"
              value={rupiah(data.summary.totalCost)}
              description="Modal barang terjual"
              icon={<Package size={24} />}
              color="bg-amber-100 text-amber-600"
            />

            <StatCard
              title="Biaya Marketplace"
              value={rupiah(data.summary.totalFees)}
              icon={<ShoppingBag size={24} />}
              color="bg-orange-100 text-orange-600"
              valueColor="text-orange-600"
            />

            <StatCard
              title="Laba Penjualan"
              value={rupiah(data.summary.netProfit)}
              description={`Margin ${formatPercent(
                data.summary.margin
              )}`}
              icon={<TrendingUp size={24} />}
              color="bg-green-100 text-green-600"
              valueColor={profitColor(
                data.summary.netProfit
              )}
            />

            <StatCard
              title="Total Transaksi"
              value={formatNumber(
                data.summary.transactions
              )}
              description="Transaksi selesai"
              icon={<Receipt size={24} />}
              color="bg-purple-100 text-purple-600"
            />

            <StatCard
              title="Jenis Barang Terjual"
              value={formatNumber(
                data.summary.totalProducts
              )}
              description="Jumlah produk berbeda"
              icon={<Boxes size={24} />}
              color="bg-cyan-100 text-cyan-600"
            />

          </div>

          {/* RINGKASAN CHANNEL */}

          <div className="grid gap-4 md:grid-cols-2">

            <div className="rounded-2xl border bg-white p-5 shadow-sm">

              <div className="flex items-center gap-3">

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

              <p className="mt-5 break-words text-2xl font-bold text-blue-600">
                {rupiah(
                  data.channels.offline.revenue
                )}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Omzet sesuai filter aktif
              </p>

            </div>

            <div className="rounded-2xl border bg-white p-5 shadow-sm">

              <div className="flex items-center gap-3">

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

              <p className="mt-5 break-words text-2xl font-bold text-orange-600">
                {rupiah(
                  data.channels.shopee.revenue
                )}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Omzet sebelum biaya marketplace
              </p>

            </div>

          </div>

          {/* GRAFIK */}

          <div className="grid gap-4 xl:grid-cols-2">

            {/* BARANG TERLARIS */}

            <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5">

              <div className="mb-5 flex items-center gap-3">

                <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                  <Trophy size={23} />
                </div>

                <div>

                  <h2 className="font-bold">
                    10 Barang Terlaris
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Berdasarkan jumlah satuan dasar
                  </p>

                </div>

              </div>

              {topProductsChart.length > 0 ? (

                <div
                  className="w-full min-w-0"
                  style={{
                    height: Math.max(
                      220,
                      topProductsChart.length * 40
                    ),
                  }}
                >

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <BarChart
                      data={topProductsChart}
                      layout="vertical"
                      margin={{
                        top: 5,
                        right: 10,
                        bottom: 5,
                        left: 0,
                      }}
                    >

                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="#e2e8f0"
                      />

                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11 }}
                      />

                      <YAxis
                        type="category"
                        dataKey="name"
                        width={110}
                        tick={{ fontSize: 11 }}
                        tickFormatter={(value) =>
                          String(value).length > 18
                            ? `${String(value).slice(0, 18)}...`
                            : String(value)
                        }
                      />

                      <Tooltip
                        formatter={(value) =>
                          formatNumber(
                            Number(value ?? 0)
                          )
                        }
                      />

                      <Bar
                        dataKey="quantity"
                        name="Jumlah Terjual"
                        fill="#2563eb"
                        radius={[0, 5, 5, 0]}
                        maxBarSize={25}
                      />

                    </BarChart>

                  </ResponsiveContainer>

                </div>

              ) : (

                <div className="flex h-56 items-center justify-center text-sm text-slate-400">
                  Belum ada barang terjual
                </div>

              )}

            </div>

            {/* BARANG PALING MENGUNTUNGKAN */}

            <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5">

              <div className="mb-5 flex items-center gap-3">

                <div className="rounded-xl bg-green-100 p-3 text-green-600">
                  <TrendingUp size={23} />
                </div>

                <div>

                  <h2 className="font-bold">
                    10 Barang Laba Tertinggi
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Sebelum diskon dan fee transaksi
                  </p>

                </div>

              </div>

              {profitChart.length > 0 ? (

                <div
                  className="w-full min-w-0"
                  style={{
                    height: Math.max(
                      220,
                      profitChart.length * 40
                    ),
                  }}
                >

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <BarChart
                      data={profitChart}
                      layout="vertical"
                      margin={{
                        top: 5,
                        right: 10,
                        bottom: 5,
                        left: 0,
                      }}
                    >

                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="#e2e8f0"
                      />

                      <XAxis
                        type="number"
                        tickFormatter={formatCompact}
                        tick={{ fontSize: 11 }}
                      />

                      <YAxis
                        type="category"
                        dataKey="name"
                        width={110}
                        tick={{ fontSize: 11 }}
                        tickFormatter={(value) =>
                          String(value).length > 18
                            ? `${String(value).slice(0, 18)}...`
                            : String(value)
                        }
                      />

                      <Tooltip
                        formatter={(value) =>
                          rupiah(
                            Number(value ?? 0)
                          )
                        }
                      />

                      <ReferenceLine
                        x={0}
                        stroke="#94a3b8"
                      />

                      <Bar
                        dataKey="profit"
                        name="Laba Kotor"
                        fill="#16a34a"
                        maxBarSize={25}
                      >

                        {profitChart.map(
                          (product, index) => (

                            <Cell
                              key={index}
                              fill={
                                product.profit < 0
                                  ? "#dc2626"
                                  : "#16a34a"
                              }
                            />

                          )
                        )}

                      </Bar>

                    </BarChart>

                  </ResponsiveContainer>

                </div>

              ) : (

                <div className="flex h-56 items-center justify-center text-sm text-slate-400">
                  Belum ada data keuntungan
                </div>

              )}

            </div>

          </div>

          {/* RINCIAN LAPORAN */}

          <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

            <div className="space-y-4 border-b p-4 md:p-5">

              <div className="flex items-center gap-3">

                <BarChart3
                  size={23}
                  className="text-blue-600"
                />

                <div>

                  <h2 className="font-bold">
                    Rincian Laporan
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Transaksi dan performa produk
                  </p>

                </div>

              </div>

              {/* TAB */}

              <div className="grid grid-cols-3 gap-2">

                {([
                  {
                    value: "transactions",
                    label: "Transaksi",
                  },
                  {
                    value: "products",
                    label: "Barang Terlaris",
                  },
                  {
                    value: "profit",
                    label: "Laba Tertinggi",
                  },
                ] as const).map((item) => (

                  <button
                    key={item.value}
                    onClick={() =>
                      changeTab(item.value)
                    }
                    className={`rounded-xl px-2 py-3 text-xs font-semibold sm:text-sm ${
                      tab === item.value
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >

                    {item.label}

                  </button>

                ))}

              </div>

              {/* SEARCH */}

              <div className="relative">

                <Search
                  size={19}
                  className="absolute left-3 top-3 text-slate-400"
                />

                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder={
                    tab === "transactions"
                      ? "Cari invoice, pelanggan, barang..."
                      : "Cari nama barang atau SKU..."
                  }
                  className="w-full rounded-xl border py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
                />

              </div>

            </div>

            {/* EMPTY STATE */}

            {totalRows === 0 ? (

              <div className="p-12 text-center">

                <FileText
                  size={48}
                  className="mx-auto text-slate-300"
                />

                <h3 className="mt-4 font-semibold">
                  Tidak Ada Data
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Ubah periode, channel, atau pencarian.
                </p>

              </div>

            ) : tab === "transactions" ? (

              <>

                {/* TABEL TRANSAKSI DESKTOP */}

                <div className="hidden overflow-x-auto md:block">

                  <table className="w-full min-w-[1050px] text-left text-sm">

                    <thead className="bg-slate-50 text-xs text-slate-600">

                      <tr>

                        <th className="p-4">
                          Tanggal
                        </th>

                        <th className="p-4">
                          Invoice
                        </th>

                        <th className="p-4">
                          Channel
                        </th>

                        <th className="p-4">
                          Pelanggan
                        </th>

                        <th className="p-4 text-right">
                          Omzet
                        </th>

                        <th className="p-4 text-right">
                          HPP
                        </th>

                        <th className="p-4 text-right">
                          Fee
                        </th>

                        <th className="p-4 text-right">
                          Laba
                        </th>

                        <th className="p-4 text-center">
                          Detail
                        </th>

                      </tr>

                    </thead>

                    <tbody>

                      {visibleTransactions.map(
                        (sale) => (

                          <tr
                            key={sale.id}
                            className="border-t hover:bg-slate-50"
                          >

                            <td className="whitespace-nowrap p-4 text-xs">

                              {formatDateTime(
                                sale.createdAt
                              )}

                            </td>

                            <td className="p-4">

                              <p
                                title={sale.invoiceNumber}
                                className="max-w-48 truncate font-semibold"
                              >

                                {sale.invoiceNumber}

                              </p>

                              {sale.orderNumber && (

                                <p className="mt-1 text-xs text-slate-400">

                                  {sale.orderNumber}

                                </p>

                              )}

                            </td>

                            <td className="p-4">

                              <ChannelBadge
                                channel={sale.channel}
                              />

                            </td>

                            <td className="p-4">

                              {sale.customerName || "-"}

                            </td>

                            <td className="whitespace-nowrap p-4 text-right font-medium">

                              {rupiah(sale.revenue)}

                            </td>

                            <td className="whitespace-nowrap p-4 text-right">

                              {rupiah(sale.totalCost)}

                            </td>

                            <td className="whitespace-nowrap p-4 text-right text-orange-600">

                              {rupiah(sale.totalFees)}

                            </td>

                            <td className={`whitespace-nowrap p-4 text-right font-bold ${profitColor(
                              sale.netProfit
                            )}`}>

                              {rupiah(sale.netProfit)}

                            </td>

                            <td className="p-4 text-center">

                              <button
                                onClick={() =>
                                  setDetail(sale)
                                }
                                className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                                aria-label="Lihat detail transaksi"
                              >

                                <Eye size={18} />

                              </button>

                            </td>

                          </tr>

                        )
                      )}

                    </tbody>

                  </table>

                </div>

                {/* TRANSAKSI MOBILE */}

                <div className="space-y-3 p-3 md:hidden">

                  {visibleTransactions.map(
                    (sale) => (

                      <div
                        key={sale.id}
                        className="rounded-xl border p-4"
                      >

                        <div className="flex items-start justify-between gap-3">

                          <div className="min-w-0">

                            <p className="break-all text-xs font-semibold">

                              {sale.invoiceNumber}

                            </p>

                            <p className="mt-1 text-xs text-slate-500">

                              {formatDateTime(
                                sale.createdAt
                              )}

                            </p>

                          </div>

                          <ChannelBadge
                            channel={sale.channel}
                          />

                        </div>

                        <p className="mt-3 text-sm font-medium">

                          {sale.customerName ||
                            "Pelanggan Umum"}

                        </p>

                        <div className="mt-4 grid grid-cols-2 gap-3">

                          <div>

                            <p className="text-xs text-slate-500">
                              Omzet
                            </p>

                            <p className="mt-1 break-words font-bold">

                              {rupiah(sale.revenue)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Laba Penjualan
                            </p>

                            <p className={`mt-1 break-words font-bold ${profitColor(
                              sale.netProfit
                            )}`}>

                              {rupiah(sale.netProfit)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              HPP
                            </p>

                            <p className="mt-1 text-sm">

                              {rupiah(sale.totalCost)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Fee
                            </p>

                            <p className="mt-1 text-sm text-orange-600">

                              {rupiah(sale.totalFees)}

                            </p>

                          </div>

                        </div>

                        <button
                          onClick={() =>
                            setDetail(sale)
                          }
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-50 py-3 text-sm font-semibold text-blue-600"
                        >

                          <Eye size={17} />

                          Detail Transaksi

                        </button>

                      </div>

                    )
                  )}

                </div>

              </>

            ) : (

              <>

                {/* TABEL RANKING DESKTOP */}

                <div className="hidden overflow-x-auto md:block">

                  <table className="w-full min-w-[1050px] text-left text-sm">

                    <thead className="bg-slate-50 text-xs text-slate-600">

                      <tr>

                        <th className="p-4">
                          Ranking
                        </th>

                        <th className="p-4">
                          Barang
                        </th>

                        <th className="p-4 text-center">
                          Terjual
                        </th>

                        <th className="p-4 text-center">
                          Transaksi
                        </th>

                        <th className="p-4 text-right">
                          Penjualan
                        </th>

                        <th className="p-4 text-right">
                          HPP
                        </th>

                        <th className="p-4 text-right">
                          Laba Kotor
                        </th>

                        <th className="p-4 text-right">
                          Margin
                        </th>

                      </tr>

                    </thead>

                    <tbody>

                      {visibleProducts.map(
                        (product) => (

                          <tr
                            key={product.productId}
                            className="border-t hover:bg-slate-50"
                          >

                            <td className="p-4">

                              <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl font-bold ${
                                product.rank === 1
                                  ? "bg-yellow-100 text-yellow-700"
                                  : product.rank === 2
                                    ? "bg-slate-200 text-slate-700"
                                    : product.rank === 3
                                      ? "bg-orange-100 text-orange-700"
                                      : "bg-slate-50 text-slate-500"
                              }`}>

                                {product.rank}

                              </span>

                            </td>

                            <td className="p-4">

                              <p className="font-semibold">

                                {product.name}

                              </p>

                              <p className="mt-1 text-xs text-slate-400">

                                {product.sku}

                              </p>

                            </td>

                            <td className="whitespace-nowrap p-4 text-center font-semibold">

                              {formatNumber(
                                product.quantity
                              )}
                              {" "}
                              {product.baseUnit}

                            </td>

                            <td className="p-4 text-center">

                              {product.transactions}

                            </td>

                            <td className="whitespace-nowrap p-4 text-right">

                              {rupiah(product.revenue)}

                            </td>

                            <td className="whitespace-nowrap p-4 text-right">

                              {rupiah(product.totalCost)}

                            </td>

                            <td className={`whitespace-nowrap p-4 text-right font-bold ${profitColor(
                              product.grossProfit
                            )}`}>

                              {rupiah(
                                product.grossProfit
                              )}

                            </td>

                            <td className={`p-4 text-right font-medium ${profitColor(
                              product.margin
                            )}`}>

                              {formatPercent(
                                product.margin
                              )}

                            </td>

                          </tr>

                        )
                      )}

                    </tbody>

                  </table>

                </div>

                {/* RANKING MOBILE */}

                <div className="space-y-3 p-3 md:hidden">

                  {visibleProducts.map(
                    (product) => (

                      <div
                        key={product.productId}
                        className="rounded-xl border p-4"
                      >

                        <div className="flex items-center gap-3">

                          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-bold ${
                            product.rank === 1
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-slate-100 text-slate-600"
                          }`}>

                            #{product.rank}

                          </div>

                          <div className="min-w-0 flex-1">

                            <p className="break-words font-bold">

                              {product.name}

                            </p>

                            <p className="mt-1 text-xs text-slate-400">

                              {product.sku}

                            </p>

                          </div>

                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3">

                          <div>

                            <p className="text-xs text-slate-500">
                              Jumlah Terjual
                            </p>

                            <p className="mt-1 font-bold text-blue-600">

                              {formatNumber(
                                product.quantity
                              )}
                              {" "}
                              {product.baseUnit}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Laba Kotor
                            </p>

                            <p className={`mt-1 break-words font-bold ${profitColor(
                              product.grossProfit
                            )}`}>

                              {rupiah(
                                product.grossProfit
                              )}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Penjualan
                            </p>

                            <p className="mt-1 text-sm">

                              {rupiah(product.revenue)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              HPP
                            </p>

                            <p className="mt-1 text-sm">

                              {rupiah(product.totalCost)}

                            </p>

                          </div>

                        </div>

                        <div className="mt-4 flex justify-between gap-3 border-t pt-3 text-xs">

                          <span className="text-slate-500">

                            {product.transactions}
                            {" transaksi"}

                          </span>

                          <span className={`font-bold ${profitColor(
                            product.margin
                          )}`}>

                            Margin:{" "}
                            {formatPercent(
                              product.margin
                            )}

                          </span>

                        </div>

                      </div>

                    )
                  )}

                </div>

              </>

            )}

            {/* PAGINATION */}

            {totalRows > 0 && (

              <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">

                <p className="text-xs text-slate-500">

                  Menampilkan {offset + 1}
                  {" - "}
                  {Math.min(
                    offset + pageSize,
                    totalRows
                  )}
                  {" dari "}
                  {totalRows}
                  {" data"}

                </p>

                <div className="flex items-center gap-2">

                  <button
                    disabled={currentPage <= 1}
                    onClick={() =>
                      setPage(currentPage - 1)
                    }
                    className="rounded-lg border p-2 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Halaman sebelumnya"
                  >

                    <ChevronLeft size={18} />

                  </button>

                  <span className="px-2 text-sm font-semibold">

                    {currentPage}
                    {" / "}
                    {totalPages}

                  </span>

                  <button
                    disabled={
                      currentPage >= totalPages
                    }
                    onClick={() =>
                      setPage(currentPage + 1)
                    }
                    className="rounded-lg border p-2 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Halaman berikutnya"
                  >

                    <ChevronRight size={18} />

                  </button>

                </div>

              </div>

            )}

          </div>

          {/* RINGKASAN LABA */}

          <div className="rounded-2xl border bg-white p-5 shadow-sm">

            <h2 className="mb-4 font-bold">
              Ringkasan Laba Penjualan
            </h2>

            <FinanceRow
              label="Penjualan Sebelum Diskon"
              value={data.summary.subtotal}
            />

            <FinanceRow
              label="Diskon Penjualan"
              value={data.summary.discount}
              deduction
            />

            <div className="my-2 border-t" />

            <FinanceRow
              label="Omzet"
              value={data.summary.revenue}
              bold
            />

            <FinanceRow
              label="Harga Pokok Penjualan"
              value={data.summary.totalCost}
              deduction
            />

            <FinanceRow
              label="Laba Kotor"
              value={data.summary.grossProfit}
              bold
            />

            <div className="my-2 border-t" />

            <FinanceRow
              label="Biaya Admin"
              value={data.summary.adminFee}
              deduction
            />

            <FinanceRow
              label="Biaya Layanan"
              value={data.summary.serviceFee}
              deduction
            />

            <FinanceRow
              label="Biaya Lainnya"
              value={data.summary.otherFee}
              deduction
            />

            <div className="mt-4 rounded-xl bg-slate-50 p-4">

              <p className="text-sm text-slate-500">
                Total Laba Penjualan
              </p>

              <p className={`mt-2 break-words text-3xl font-bold ${profitColor(
                data.summary.netProfit
              )}`}>

                {rupiah(data.summary.netProfit)}

              </p>

              <p className="mt-2 text-xs text-slate-500">

                Margin:{" "}
                {formatPercent(data.summary.margin)}

              </p>

            </div>

          </div>

          {/* INFORMASI EXPORT */}

          <div className="rounded-2xl border bg-white p-5 shadow-sm">

            <div className="flex items-center gap-3">

              <div className="rounded-xl bg-green-100 p-3 text-green-600">

                <FileSpreadsheet size={27} />

              </div>

              <div>

                <h2 className="font-bold">
                  Export Laporan Excel
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Format Microsoft Excel (.xlsx)
                </p>

              </div>

            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">

              {[
                "Ringkasan",
                "Transaksi",
                "Detail Barang",
                "Barang Terlaris",
              ].map((sheet) => (

                <div
                  key={sheet}
                  className="flex items-center gap-2 rounded-xl border bg-slate-50 p-3 text-sm"
                >

                  <FileSpreadsheet
                    size={18}
                    className="shrink-0 text-green-600"
                  />

                  {sheet}

                </div>

              ))}

            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              File Excel mencakup semua transaksi sesuai
              periode dan channel aktif, bukan hanya
              hasil pencarian atau halaman tabel saat ini.
            </p>

            <button
              disabled={exporting || loading}
              onClick={() => void handleExport()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
            >

              {exporting
                ? (
                  <LoaderCircle
                    size={19}
                    className="animate-spin"
                  />
                )
                : <Download size={19} />
              }

              {exporting
                ? "Menyiapkan Excel..."
                : "Download Laporan Excel"
              }

            </button>

          </div>

          {/* CATATAN */}

          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-700">

            <AlertTriangle
              size={20}
              className="shrink-0"
            />

            <p>
              Laporan hanya mencakup transaksi berstatus
              COMPLETED. Laba per barang dihitung sebelum
              diskon dan biaya marketplace. Laba penjualan
              belum dikurangi biaya operasional toko.
              Ranking kuantitas menggunakan satuan dasar
              masing-masing produk.
            </p>

          </div>

          <p className="pb-4 text-center text-xs text-slate-400">

            Data diperbarui:{" "}
            {formatDateTime(data.generatedAt)}
            {" WIB"}

          </p>

        </>

      )}

      {/* =====================================
          MODAL DETAIL TRANSAKSI
      ===================================== */}

      {detail && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-detail-title"
            className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">

              <h2
                id="report-detail-title"
                className="text-lg font-bold"
              >
                Detail Transaksi
              </h2>

              <button
                onClick={() => setDetail(null)}
                className="rounded-lg p-2 hover:bg-slate-100"
                aria-label="Tutup detail"
              >

                <X size={22} />

              </button>

            </div>

            <div className="space-y-5 p-4 md:p-6">

              {/* INFORMASI TRANSAKSI */}

              <div className="rounded-xl bg-slate-50 p-4">

                <div className="flex flex-wrap items-center justify-between gap-2">

                  <p className="text-xs font-semibold text-slate-500">
                    NOMOR INVOICE
                  </p>

                  <ChannelBadge
                    channel={detail.channel}
                  />

                </div>

                <p className="mt-2 break-all font-bold">

                  {detail.invoiceNumber}

                </p>

                {detail.orderNumber && (

                  <p className="mt-2 break-all text-sm text-orange-600">

                    Order Shopee:{" "}
                    {detail.orderNumber}

                  </p>

                )}

                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">

                  <div>

                    <p className="text-xs text-slate-500">
                      Tanggal
                    </p>

                    <p className="mt-1 font-medium">

                      {formatDateTime(
                        detail.createdAt
                      )}

                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-slate-500">
                      Pelanggan
                    </p>

                    <p className="mt-1 font-medium">

                      {detail.customerName ||
                        "Pelanggan Umum"}

                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-slate-500">
                      Dicatat Oleh
                    </p>

                    <p className="mt-1 font-medium">

                      {detail.user}

                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-slate-500">
                      Jumlah Baris Barang
                    </p>

                    <p className="mt-1 font-medium">

                      {detail.items.length}

                    </p>

                  </div>

                </div>

              </div>

              {/* DETAIL BARANG */}

              <div>

                <h3 className="mb-3 font-bold">
                  Barang yang Dibeli
                </h3>

                <div className="space-y-3">

                  {detail.items.map(
                    (item, index) => (

                      <div
                        key={`${item.productId}-${index}`}
                        className="rounded-xl border p-4"
                      >

                        <div className="flex items-start justify-between gap-3">

                          <div className="min-w-0">

                            <p className="break-words font-semibold">

                              {item.name}

                            </p>

                            <p className="mt-1 text-xs text-slate-400">

                              SKU: {item.sku}

                            </p>

                          </div>

                          <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-600">

                            {item.quantity}
                            {" "}
                            {item.unitName}

                          </div>

                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">

                          <div>

                            <p className="text-xs text-slate-500">
                              Harga Modal / Satuan Jual
                            </p>

                            <p className="mt-1 text-sm font-medium">

                              {rupiah(item.costPrice)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Harga Jual / Satuan Jual
                            </p>

                            <p className="mt-1 text-sm font-medium">

                              {rupiah(item.sellingPrice)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Subtotal
                            </p>

                            <p className="mt-1 text-sm font-bold">

                              {rupiah(item.subtotal)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Total HPP
                            </p>

                            <p className="mt-1 text-sm font-medium">

                              {rupiah(item.totalCost)}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Stok Keluar (Satuan Dasar)
                            </p>

                            <p className="mt-1 text-sm font-medium">

                              {item.baseQuantity}

                            </p>

                          </div>

                          <div>

                            <p className="text-xs text-slate-500">
                              Laba Kotor Barang
                            </p>

                            <p className={`mt-1 text-sm font-bold ${profitColor(
                              item.grossProfit
                            )}`}>

                              {rupiah(item.grossProfit)}

                            </p>

                          </div>

                        </div>

                      </div>

                    )
                  )}

                </div>

              </div>

              {/* RINCIAN KEUANGAN */}

              <div className="rounded-xl border p-4">

                <h3 className="mb-3 font-bold">
                  Rincian Keuangan
                </h3>

                <FinanceRow
                  label="Subtotal"
                  value={detail.subtotal}
                />

                <FinanceRow
                  label="Diskon"
                  value={detail.discount}
                  deduction
                />

                <FinanceRow
                  label="Total Omzet"
                  value={detail.revenue}
                  bold
                />

                <div className="my-2 border-t" />

                <FinanceRow
                  label="Total HPP"
                  value={detail.totalCost}
                  deduction
                />

                <FinanceRow
                  label="Biaya Admin"
                  value={detail.adminFee}
                  deduction
                />

                <FinanceRow
                  label="Biaya Layanan"
                  value={detail.serviceFee}
                  deduction
                />

                <FinanceRow
                  label="Biaya Lain"
                  value={detail.otherFee}
                  deduction
                />

                <div className="mt-4 rounded-xl bg-slate-50 p-4">

                  <p className="text-sm text-slate-500">
                    Laba Penjualan
                  </p>

                  <p className={`mt-2 text-2xl font-bold ${profitColor(
                    detail.netProfit
                  )}`}>

                    {rupiah(detail.netProfit)}

                  </p>

                </div>

              </div>

              <button
                onClick={() => setDetail(null)}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white"
              >
                Tutup Detail
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
