
"use client";

import {
  useState,
  useEffect,
  useCallback,
} from "react";

import {
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  ClipboardCheck,
  RotateCcw,
  Search,
  History,
  Package,
  CalendarDays,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Eye,
  X,
} from "lucide-react";

// ==============================
// TYPE DATA
// ==============================

type MovementType =
  | "IN"
  | "OUT"
  | "ADJUSTMENT"
  | "RETURN";

type Movement = {
  id: number;
  productId: number;
  userId: number;
  type: MovementType;

  quantity: number;
  stockBefore: number;
  stockAfter: number;
  difference: number;

  reference: string | null;
  notes: string | null;
  source: string;
  createdAt: string;

  product: {
    id: number;
    name: string;
    sku: string;
    stock: number;

    baseUnit: {
      id: number;
      name: string;
    };
  };

  user: {
    id: number;
    name: string;
  };
};

type Summary = {
  totalMovements: number;

  stockIn: number;
  stockOut: number;
  adjustment: number;
  stockReturn: number;

  inTransactions: number;
  outTransactions: number;
  adjustmentTransactions: number;
  returnTransactions: number;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type ApiResponse = {
  data: Movement[];
  summary: Summary;
  pagination: Pagination;
};

// ==============================
// DEFAULT DATA
// ==============================

const defaultSummary: Summary = {
  totalMovements: 0,

  stockIn: 0,
  stockOut: 0,
  adjustment: 0,
  stockReturn: 0,

  inTransactions: 0,
  outTransactions: 0,
  adjustmentTransactions: 0,
  returnTransactions: 0,
};

const defaultPagination: Pagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

// ==============================
// HELPER
// ==============================

function formatNumber(value: number) {
  return new Intl.NumberFormat(
    "id-ID"
  ).format(value);
}

function formatDifference(value: number) {
  return (
    (value > 0 ? "+" : "") +
    formatNumber(value)
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(
    "id-ID",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }
  ).format(new Date(value));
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

function getMovementInfo(
  type: MovementType
) {
  switch (type) {
    case "IN":
      return {
        label: "Barang Masuk",
        icon: ArrowDownLeft,
        color:
          "bg-green-100 text-green-700",
      };

    case "OUT":
      return {
        label: "Barang Keluar",
        icon: ArrowUpRight,
        color:
          "bg-red-100 text-red-700",
      };

    case "ADJUSTMENT":
      return {
        label: "Penyesuaian",
        icon: ClipboardCheck,
        color:
          "bg-amber-100 text-amber-700",
      };

    case "RETURN":
      return {
        label: "Retur",
        icon: RotateCcw,
        color:
          "bg-purple-100 text-purple-700",
      };
  }
}

function getDifferenceColor(
  difference: number
) {
  if (difference > 0) {
    return "text-green-600";
  }

  if (difference < 0) {
    return "text-red-600";
  }

  return "text-slate-600";
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

// ==============================
// HALAMAN MUTASI STOK
// ==============================

export default function StockMovementsPage() {
  const [movements, setMovements] =
    useState<Movement[]>([]);

  const [summary, setSummary] =
    useState<Summary>(defaultSummary);

  const [pagination, setPagination] =
    useState<Pagination>(
      defaultPagination
    );

  const [search, setSearch] =
    useState("");

  const [type, setType] =
    useState<MovementType | "ALL">(
      "ALL"
    );

  const [startDate, setStartDate] =
    useState("");

  const [endDate, setEndDate] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [limit, setLimit] =
    useState(20);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [selectedMovement, setSelectedMovement] =
    useState<Movement | null>(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  // ==============================
  // AMBIL DATA DARI API
  // ==============================

  const loadData = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError("");

      try {
        const params =
          new URLSearchParams();

        params.set(
          "page",
          String(page)
        );

        params.set(
          "limit",
          String(limit)
        );

        params.set("type", type);

        if (search.trim()) {
          params.set(
            "search",
            search.trim()
          );
        }

        if (startDate) {
          params.set(
            "startDate",
            startDate
          );
        }

        if (endDate) {
          params.set(
            "endDate",
            endDate
          );
        }

        const response = await fetch(
          `/api/stock-movements?${params.toString()}`,
          {
            cache: "no-store",
            signal,
          }
        );

        const result =
          await response.json();

        if (!response.ok) {
          throw new Error(
            result.message ||
            "Gagal mengambil mutasi stok"
          );
        }

        if (signal.aborted) return;

        const data =
          result as ApiResponse;

        if (
          !Array.isArray(data.data) ||
          !data.summary ||
          !data.pagination
        ) {
          throw new Error(
            "Format data API tidak sesuai"
          );
        }

        if (
          page > 1 &&
          page > data.pagination.totalPages
        ) {
          setPage(
            Math.max(
              1,
              data.pagination.totalPages
            )
          );

          return;
        }

        setMovements(data.data);

        setSummary(data.summary);

        setPagination(
          data.pagination
        );

      } catch (err) {
        if (signal.aborted) return;

        setMovements([]);
        setSummary(defaultSummary);
        setPagination(defaultPagination);

        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat data"
        );

      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },

    [
      page,
      limit,
      type,
      search,
      startDate,
      endDate,
    ]
  );

  // ==============================
  // LOAD OTOMATIS
  // ==============================

  useEffect(() => {
    const controller =
      new AbortController();

    const timer = setTimeout(() => {
      void loadData(
        controller.signal
      );
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };

  }, [loadData, refreshKey]);

  // ==============================
  // FILTER
  // ==============================

  function resetFilters() {
    setSearch("");
    setType("ALL");
    setStartDate("");
    setEndDate("");
    setPage(1);
    setRefreshKey(
      (previous) => previous + 1
    );
  }

  function filterToday() {
    const today = getToday();

    setStartDate(today);
    setEndDate(today);
    setPage(1);
  }

  function filterThisMonth() {
    const today = getToday();

    setStartDate(
      `${today.slice(0, 7)}-01`
    );

    setEndDate(today);
    setPage(1);
  }

  // ==============================
  // STATISTIK
  // ==============================

  const stats = [
    {
      label: "Barang Masuk",
      value: summary.inTransactions,
      icon: ArrowDownLeft,
      color:
        "bg-green-100 text-green-600",
    },

    {
      label: "Barang Keluar",
      value: summary.outTransactions,
      icon: ArrowUpRight,
      color:
        "bg-red-100 text-red-600",
    },

    {
      label: "Penyesuaian",
      value:
        summary.adjustmentTransactions,
      icon: ClipboardCheck,
      color:
        "bg-amber-100 text-amber-600",
    },

    {
      label: "Retur",
      value:
        summary.returnTransactions,
      icon: RotateCcw,
      color:
        "bg-purple-100 text-purple-600",
    },

    {
      label: "Total Mutasi",
      value: summary.totalMovements,
      icon: History,
      color:
        "bg-blue-100 text-blue-600",
    },
  ];

  // ==============================
  // TAMPILAN
  // ==============================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="rounded-2xl bg-blue-100 p-3 text-blue-600">

            <ArrowLeftRight size={30} />

          </div>

          <div>

            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Mutasi Stok
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Pantau seluruh perubahan stok barang.
            </p>

          </div>

        </div>

        <button
          disabled={loading}
          onClick={() =>
            setRefreshKey(
              (previous) => previous + 1
            )
          }
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >

          <RefreshCw
            size={18}
            className={
              loading
                ? "animate-spin"
                : ""
            }
          />

          Refresh

        </button>

      </div>

      {/* ERROR */}

      {error && (

        <div className="flex items-start justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">

          <span>{error}</span>

          <button
            aria-label="Tutup pesan error"
            onClick={() => setError("")}
          >

            <X size={18} />

          </button>

        </div>

      )}

      {/* STATISTIK */}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">

        {stats.map((stat) => {

          const Icon = stat.icon;

          return (

            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >

              <div className={`mb-3 inline-flex rounded-xl p-3 ${stat.color}`}>

                <Icon size={24} />

              </div>

              <p className="text-xs text-slate-500">

                {stat.label}

              </p>

              <h2 className="mt-2 text-2xl font-bold">

                {formatNumber(stat.value)}

              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Catatan mutasi
              </p>

            </div>

          );

        })}

      </div>

      {/* FILTER */}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

        <div className="flex items-center justify-between gap-2">

          <h2 className="font-bold">
            Filter Mutasi Stok
          </h2>

          <button
            onClick={resetFilters}
            className="text-sm font-semibold text-blue-600"
          >
            Reset Filter
          </button>

        </div>

        {/* FILTER CEPAT */}

        <div className="flex flex-wrap gap-2">

          <button
            onClick={filterToday}
            className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-600"
          >

            <CalendarDays size={15} />

            Hari Ini

          </button>

          <button
            onClick={filterThisMonth}
            className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-600"
          >
            Bulan Ini
          </button>

          <button
            onClick={resetFilters}
            className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600"
          >
            Semua Waktu
          </button>

        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">

          {/* SEARCH */}

          <div>

            <label className="mb-2 block text-xs font-semibold">
              Cari Barang
            </label>

            <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-3">

              <Search
                size={18}
                className="shrink-0 text-slate-400"
              />

              <input
                value={search}
                maxLength={150}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Nama, SKU, referensi..."
                className="min-w-0 flex-1 py-3 text-sm outline-none"
              />

            </div>

          </div>

          {/* JENIS MUTASI */}

          <div>

            <label className="mb-2 block text-xs font-semibold">
              Jenis Mutasi
            </label>

            <select
              value={type}
              onChange={(e) => {
                setType(
                  e.target.value as
                    MovementType | "ALL"
                );

                setPage(1);
              }}
              className={inputClass}
            >

              <option value="ALL">
                Semua Mutasi
              </option>

              <option value="IN">
                Barang Masuk
              </option>

              <option value="OUT">
                Barang Keluar
              </option>

              <option value="ADJUSTMENT">
                Penyesuaian Stok
              </option>

              <option value="RETURN">
                Retur Barang
              </option>

            </select>

          </div>

          {/* TANGGAL AWAL */}

          <div>

            <label className="mb-2 block text-xs font-semibold">
              Tanggal Awal
            </label>

            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => {
                setStartDate(
                  e.target.value
                );

                setPage(1);
              }}
              className={inputClass}
            />

          </div>

          {/* TANGGAL AKHIR */}

          <div>

            <label className="mb-2 block text-xs font-semibold">
              Tanggal Akhir
            </label>

            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setEndDate(
                  e.target.value
                );

                setPage(1);
              }}
              className={inputClass}
            />

          </div>

        </div>

      </div>

      {/* RIWAYAT MUTASI */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">

          <div>

            <h2 className="font-bold">
              Riwayat Mutasi Stok
            </h2>

            <p className="mt-1 text-xs text-slate-500">

              {formatNumber(
                pagination.total
              )}{" "}
              catatan ditemukan

            </p>

          </div>

          <select
            value={limit}
            onChange={(e) => {
              setLimit(
                Number(e.target.value)
              );

              setPage(1);
            }}
            className="rounded-lg border px-3 py-2 text-sm"
          >

            <option value={10}>
              10 data
            </option>

            <option value={20}>
              20 data
            </option>

            <option value={50}>
              50 data
            </option>

            <option value={100}>
              100 data
            </option>

          </select>

        </div>

        {loading ? (

          <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">

            <LoaderCircle
              className="animate-spin"
            />

            Memuat mutasi stok...

          </div>

        ) : error ? (

          <div className="flex min-h-60 flex-col items-center justify-center gap-3 text-slate-500">

            <p className="text-sm">
              Data gagal dimuat.
            </p>

            <button
              onClick={() =>
                setRefreshKey(
                  (previous) => previous + 1
                )
              }
              className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-600"
            >
              Coba Lagi
            </button>

          </div>

        ) : movements.length === 0 ? (

          <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">

            <Package size={48} />

            <p className="mt-3 text-sm">
              Tidak ada riwayat mutasi stok
            </p>

          </div>

        ) : (

          <>

            {/* TABEL DESKTOP */}

            <div className="hidden overflow-x-auto lg:block">

              <table className="w-full text-left text-sm">

                <thead className="bg-slate-50 text-xs text-slate-600">

                  <tr>

                    <th className="p-4">
                      Tanggal
                    </th>

                    <th className="p-4">
                      Barang
                    </th>

                    <th className="p-4">
                      Jenis
                    </th>

                    <th className="p-4">
                      Sumber
                    </th>

                    <th className="p-4 text-center">
                      Sebelum
                    </th>

                    <th className="p-4 text-center">
                      Perubahan
                    </th>

                    <th className="p-4 text-center">
                      Sesudah
                    </th>

                    <th className="p-4">
                      Pengguna
                    </th>

                    <th className="p-4">
                      Aksi
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {movements.map(
                    (movement) => {

                    const info =
                      getMovementInfo(
                        movement.type
                      );

                    const Icon = info.icon;

                    return (

                      <tr
                        key={movement.id}
                        className="border-t border-slate-100 hover:bg-slate-50"
                      >

                        <td className="whitespace-nowrap p-4 text-xs">

                          {formatDate(
                            movement.createdAt
                          )}

                        </td>

                        <td className="p-4">

                          <p className="font-semibold">

                            {movement.product.name}

                          </p>

                          <p className="mt-1 text-xs text-slate-400">

                            {movement.product.sku}

                          </p>

                        </td>

                        <td className="p-4">

                          <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold ${info.color}`}>

                            <Icon size={14} />

                            {info.label}

                          </span>

                        </td>

                        <td className="p-4 text-xs">

                          {movement.source}

                        </td>

                        <td className="p-4 text-center">

                          {formatNumber(
                            movement.stockBefore
                          )}

                        </td>

                        <td className={`p-4 text-center font-bold ${getDifferenceColor(
                          movement.difference
                        )}`}>

                          {formatDifference(
                            movement.difference
                          )}

                          <p className="text-xs font-normal text-slate-400">

                            {movement.product.baseUnit.name}

                          </p>

                        </td>

                        <td className="p-4 text-center font-bold">

                          {formatNumber(
                            movement.stockAfter
                          )}

                        </td>

                        <td className="p-4 text-xs">

                          {movement.user.name}

                        </td>

                        <td className="p-4">

                          <button
                            aria-label="Lihat detail mutasi"
                            onClick={() =>
                              setSelectedMovement(
                                movement
                              )
                            }
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                          >

                            <Eye size={18} />

                          </button>

                        </td>

                      </tr>

                    );

                  })}

                </tbody>

              </table>

            </div>

            {/* TAMPILAN MOBILE */}

            <div className="divide-y lg:hidden">

              {movements.map(
                (movement) => {

                const info =
                  getMovementInfo(
                    movement.type
                  );

                const Icon = info.icon;

                return (

                  <div
                    key={movement.id}
                    className="space-y-3 p-4"
                  >

                    <div className="flex items-start gap-3">

                      <div className={`rounded-xl p-3 ${info.color}`}>

                        <Icon size={24} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <h3 className="font-bold">

                          {movement.product.name}

                        </h3>

                        <p className="text-xs text-slate-500">

                          {movement.product.sku}

                        </p>

                        <p className="mt-1 text-xs text-slate-400">

                          {formatDate(
                            movement.createdAt
                          )}

                        </p>

                      </div>

                      <div className="text-right">

                        <p className={`text-lg font-bold ${getDifferenceColor(
                          movement.difference
                        )}`}>

                          {formatDifference(
                            movement.difference
                          )}

                        </p>

                        <p className="text-xs text-slate-500">

                          {movement.product.baseUnit.name}

                        </p>

                      </div>

                    </div>

                    <div className="flex flex-wrap items-center gap-2">

                      <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${info.color}`}>

                        {info.label}

                      </span>

                      <span className="text-xs text-slate-500">

                        {movement.source}

                      </span>

                    </div>

                    {/* PERUBAHAN STOK */}

                    <div className="flex items-center rounded-xl bg-slate-50 p-3">

                      <div className="flex-1 text-center">

                        <p className="text-xs text-slate-500">
                          Stok Sebelum
                        </p>

                        <p className="mt-1 text-xl font-bold">

                          {formatNumber(
                            movement.stockBefore
                          )}

                        </p>

                      </div>

                      <ArrowRight
                        size={20}
                        className="text-slate-400"
                      />

                      <div className="flex-1 text-center">

                        <p className="text-xs text-slate-500">
                          Stok Sesudah
                        </p>

                        <p className="mt-1 text-xl font-bold">

                          {formatNumber(
                            movement.stockAfter
                          )}

                        </p>

                      </div>

                    </div>

                    <div className="flex items-center justify-between gap-2">

                      <p className="text-xs text-slate-500">

                        Oleh: {movement.user.name}

                      </p>

                      <button
                        onClick={() =>
                          setSelectedMovement(
                            movement
                          )
                        }
                        className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-600"
                      >

                        <Eye size={16} />

                        Detail

                      </button>

                    </div>

                  </div>

                );

              })}

            </div>

          </>

        )}

        {/* PAGINATION */}

        {!loading &&
          !error &&
          pagination.total > 0 && (

          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">

            <p className="text-xs text-slate-500">

              Menampilkan{" "}

              {(pagination.page - 1) *
                pagination.limit + 1}

              {" - "}

              {Math.min(
                pagination.page *
                  pagination.limit,

                pagination.total
              )}

              {" dari "}

              {pagination.total} data

            </p>

            <div className="flex items-center gap-2">

              <button
                aria-label="Halaman sebelumnya"
                disabled={
                  loading ||
                  !pagination.hasPreviousPage
                }
                onClick={() =>
                  setPage(
                    (previous) =>
                      Math.max(
                        1,
                        previous - 1
                      )
                  )
                }
                className="rounded-lg border p-2 hover:bg-slate-50 disabled:opacity-30"
              >

                <ChevronLeft size={20} />

              </button>

              <span className="px-2 text-sm font-semibold">

                {pagination.page}

                {" / "}

                {pagination.totalPages}

              </span>

              <button
                aria-label="Halaman berikutnya"
                disabled={
                  loading ||
                  !pagination.hasNextPage
                }
                onClick={() =>
                  setPage(
                    (previous) =>
                      previous + 1
                  )
                }
                className="rounded-lg border p-2 hover:bg-slate-50 disabled:opacity-30"
              >

                <ChevronRight size={20} />

              </button>

            </div>

          </div>

        )}

      </div>

      {/* ==============================
          MODAL DETAIL MUTASI
      ============================== */}

      {selectedMovement && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Mutasi Stok"
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-4">

              <h2 className="font-bold">
                Detail Mutasi Stok
              </h2>

              <button
                aria-label="Tutup detail"
                onClick={() =>
                  setSelectedMovement(null)
                }
              >

                <X size={22} />

              </button>

            </div>

            <div className="space-y-5 p-4">

              {/* INFORMASI BARANG */}

              <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-4">

                <div className="rounded-xl bg-white p-3 text-blue-600">

                  <Package size={30} />

                </div>

                <div>

                  <h3 className="font-bold">

                    {selectedMovement.product.name}

                  </h3>

                  <p className="text-xs text-slate-500">

                    SKU:{" "}

                    {selectedMovement.product.sku}

                  </p>

                </div>

              </div>

              {/* DETAIL TRANSAKSI */}

              <div className="space-y-3 text-sm">

                {[

                  {
                    label: "Tanggal",
                    value: formatDate(
                      selectedMovement.createdAt
                    ),
                  },

                  {
                    label: "Jenis Mutasi",
                    value: getMovementInfo(
                      selectedMovement.type
                    ).label,
                  },

                  {
                    label: "Sumber",
                    value:
                      selectedMovement.source,
                  },

                  {
                    label: "Pengguna",
                    value:
                      selectedMovement.user.name,
                  },

                  {
                    label: "Referensi",
                    value:
                      selectedMovement.reference ||
                      "-",
                  },

                  {
                    label: "Satuan",
                    value:
                      selectedMovement.product.baseUnit.name,
                  },

                ].map((field) => (

                  <div
                    key={field.label}
                    className="flex justify-between gap-4"
                  >

                    <span className="shrink-0 text-slate-500">

                      {field.label}

                    </span>

                    <span className="break-all text-right font-semibold">

                      {field.value}

                    </span>

                  </div>

                ))}

              </div>

              {/* PERUBAHAN STOK */}

              <div className="rounded-xl bg-slate-50 p-4">

                <div className="flex items-center">

                  <div className="flex-1 text-center">

                    <p className="text-xs text-slate-500">
                      Sebelum
                    </p>

                    <p className="mt-2 text-2xl font-bold">

                      {formatNumber(
                        selectedMovement.stockBefore
                      )}

                    </p>

                  </div>

                  <ArrowRight
                    className="text-slate-400"
                  />

                  <div className="flex-1 text-center">

                    <p className="text-xs text-slate-500">
                      Sesudah
                    </p>

                    <p className="mt-2 text-2xl font-bold">

                      {formatNumber(
                        selectedMovement.stockAfter
                      )}

                    </p>

                  </div>

                </div>

                <div className="mt-4 border-t pt-4 text-center">

                  <p className="text-xs text-slate-500">
                    Perubahan Stok
                  </p>

                  <p className={`mt-1 text-3xl font-bold ${getDifferenceColor(
                    selectedMovement.difference
                  )}`}>

                    {formatDifference(
                      selectedMovement.difference
                    )}

                  </p>

                  <p className="text-xs text-slate-500">

                    {selectedMovement.product.baseUnit.name}

                  </p>

                </div>

              </div>

              {/* STOK SAAT DATA DIMUAT */}

              <div className="flex items-center justify-between rounded-xl border p-3">

                <span className="text-sm text-slate-500">
                  Stok saat data dimuat
                </span>

                <span className="font-bold text-blue-600">

                  {formatNumber(
                    selectedMovement.product.stock
                  )}

                  {" "}

                  {selectedMovement.product.baseUnit.name}

                </span>

              </div>

              {/* CATATAN */}

              <div className="rounded-xl border p-3">

                <p className="text-xs font-semibold">
                  Catatan Mutasi
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">

                  {selectedMovement.notes ||
                    "Tidak ada catatan"}

                </p>

              </div>

              <button
                onClick={() =>
                  setSelectedMovement(null)
                }
                className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700"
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
