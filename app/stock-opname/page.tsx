
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import {
  ClipboardCheck,
  Package,
  Search,
  ArrowRight,
  Save,
  RefreshCw,
  History,
  LoaderCircle,
  AlertTriangle,
  CheckCircle2,
  X,
  Eye,
  ChevronLeft,
  ChevronRight,
  Wallet,
} from "lucide-react";

// =====================================
// TYPE DATA
// =====================================

type Product = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  stock: number;
  costPrice: string | number;
  sellingPrice: string | number;
  shopeePrice: string | number;
  isActive: boolean;

  baseUnit: {
    id: number;
    name: string;
  };
};

const reasons = [
  "Barang rusak",
  "Barang hilang",
  "Kesalahan pencatatan",
  "Selisih penghitungan",
  "Lainnya",
] as const;

type Reason = (typeof reasons)[number];

type Movement = {
  id: number;
  productId: number;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  difference: number;
  reference: string | null;
  notes: string | null;
  createdAt: string;

  adjustmentValue?: string;

  product: {
    id: number;
    name: string;
    sku: string;
    stock: number;
    costPrice: string | number;
    sellingPrice: string | number;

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

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const defaultPagination: Pagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

// =====================================
// HELPER
// =====================================

function rupiah(value: number | string) {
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

function signedNumber(value: number) {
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

function differenceColor(value: number) {
  if (value > 0) {
    return "text-green-600";
  }

  if (value < 0) {
    return "text-red-600";
  }

  return "text-slate-600";
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

// =====================================
// HALAMAN STOCK OPNAME
// =====================================

export default function StockOpnamePage() {
  const [products, setProducts] =
    useState<Product[]>([]);

  const [movements, setMovements] =
    useState<Movement[]>([]);

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null);

  const [selectedMovement, setSelectedMovement] =
    useState<Movement | null>(null);

  const [search, setSearch] =
    useState("");

  const [historySearch, setHistorySearch] =
    useState("");

  const [physicalStock, setPhysicalStock] =
    useState("");

  const [reason, setReason] =
    useState<Reason>(
      "Selisih penghitungan"
    );

  const [notes, setNotes] =
    useState("");

  const [tab, setTab] =
    useState<"new" | "history">("new");

  const [loading, setLoading] =
    useState(true);

  const [historyLoading, setHistoryLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [historyError, setHistoryError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [forbidden, setForbidden] =
    useState(false);

  const [page, setPage] =
    useState(1);

  const [pagination, setPagination] =
    useState<Pagination>(
      defaultPagination
    );

  const [refreshKey, setRefreshKey] =
    useState(0);

  // =====================================
  // LOAD DATA BARANG
  // =====================================

  const loadProducts = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);

      try {
        const response = await fetch(
          "/api/products",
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
            "Gagal mengambil data barang"
          );
        }

        if (!Array.isArray(result)) {
          throw new Error(
            "Format data barang tidak sesuai"
          );
        }

        if (signal.aborted) return;

        setProducts(
          (result as Product[]).filter(
            (product) =>
              product.isActive !== false
          )
        );

      } catch (err) {
        if (signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil data barang"
        );

      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  // =====================================
  // LOAD RIWAYAT STOCK OPNAME
  // =====================================

  const loadHistory = useCallback(
    async (signal: AbortSignal) => {
      setHistoryLoading(true);
      setHistoryError("");

      try {
        const params =
          new URLSearchParams({
            page: String(page),
            limit: "20",
            search: historySearch.trim(),
          });

        const response = await fetch(
          `/api/stock-opname?${params.toString()}`,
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

          throw new Error(
            result.message ||
            "Hanya admin yang dapat mengakses Stock Opname"
          );
        }

        if (!response.ok) {
          throw new Error(
            result.message ||
            "Gagal mengambil riwayat"
          );
        }

        if (
          !Array.isArray(result.data) ||
          !result.pagination
        ) {
          throw new Error(
            "Format riwayat tidak sesuai"
          );
        }

        setForbidden(false);

        if (
          page > 1 &&
          page > result.pagination.totalPages
        ) {
          setPage(
            Math.max(
              1,
              result.pagination.totalPages
            )
          );

          return;
        }

        setMovements(result.data);

        setPagination(
          result.pagination
        );

      } catch (err) {
        if (signal.aborted) return;

        setMovements([]);
        setPagination(defaultPagination);

        setHistoryError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil riwayat"
        );

      } finally {
        if (!signal.aborted) {
          setHistoryLoading(false);
        }
      }
    },

    [page, historySearch]
  );

  // =====================================
  // LOAD OTOMATIS
  // =====================================

  useEffect(() => {
    const controller =
      new AbortController();

    const timer = setTimeout(() => {
      void loadProducts(
        controller.signal
      );
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };

  }, [loadProducts, refreshKey]);

  useEffect(() => {
    const controller =
      new AbortController();

    const timer = setTimeout(() => {
      void loadHistory(
        controller.signal
      );
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };

  }, [loadHistory, refreshKey]);

  // =====================================
  // FILTER BARANG
  // =====================================

  const filteredProducts =
    products.filter((product) => {
      const keyword =
        search.toLowerCase().trim();

      return (
        product.name
          .toLowerCase()
          .includes(keyword) ||

        product.sku
          .toLowerCase()
          .includes(keyword) ||

        (product.barcode || "")
          .toLowerCase()
          .includes(keyword)
      );
    });

  // =====================================
  // PILIH BARANG
  // =====================================

  function selectProduct(
    product: Product
  ) {
    if (saving) return;

    setSelectedProduct(product);

    setPhysicalStock(
      String(product.stock)
    );

    setReason(
      "Selisih penghitungan"
    );

    setNotes("");
    setError("");
    setSuccess("");
  }

  function clearForm() {
    setSelectedProduct(null);
    setPhysicalStock("");

    setReason(
      "Selisih penghitungan"
    );

    setNotes("");
  }

  function refreshData() {
    if (saving) return;

    if (
      selectedProduct &&
      !window.confirm(
        "Muat ulang data? Penyesuaian yang belum disimpan akan dibatalkan."
      )
    ) {
      return;
    }

    clearForm();
    setError("");
    setSuccess("");

    setRefreshKey(
      (previous) => previous + 1
    );
  }

  // =====================================
  // HITUNG SELISIH
  // =====================================

  const physicalValue =
    Number(physicalStock);

  const validPhysicalStock =
    physicalStock.trim() !== "" &&
    Number.isInteger(physicalValue) &&
    physicalValue >= 0 &&
    physicalValue <= 2147483647;

  const difference =
    selectedProduct &&
    validPhysicalStock

      ? physicalValue -
        selectedProduct.stock

      : 0;

  const adjustmentValue =
    selectedProduct

      ? difference *
        Number(selectedProduct.costPrice)

      : 0;

  const canSave =
    selectedProduct !== null &&
    validPhysicalStock &&
    difference !== 0 &&
    !saving &&
    !loading &&
    !historyLoading &&
    !historyError &&
    !forbidden &&
    (
      reason !== "Lainnya" ||
      notes.trim() !== ""
    );

  // =====================================
  // SIMPAN STOCK OPNAME
  // =====================================

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    if (!selectedProduct) {
      setError(
        "Pilih barang terlebih dahulu"
      );

      return;
    }

    if (!validPhysicalStock) {
      setError(
        "Stok fisik harus berupa bilangan bulat dan tidak boleh negatif"
      );

      return;
    }

    if (difference === 0) {
      setError(
        "Stok fisik sudah sesuai dengan stok sistem"
      );

      return;
    }

    if (
      reason === "Lainnya" &&
      !notes.trim()
    ) {
      setError(
        "Catatan wajib diisi jika memilih alasan lainnya"
      );

      return;
    }

    if (!canSave) return;

    const confirmed = window.confirm(
      `Simpan Stock Opname?\n\n` +
      `Barang: ${selectedProduct.name}\n` +
      `Stok sistem: ${selectedProduct.stock}\n` +
      `Stok fisik: ${physicalValue}\n` +
      `Selisih: ${signedNumber(difference)}\n` +
      `Alasan: ${reason}\n\n` +
      `Stok database akan langsung diperbarui.`
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      const response = await fetch(
        "/api/stock-opname",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            productId:
              selectedProduct.id,

            expectedStock:
              selectedProduct.stock,

            physicalStock:
              physicalValue,

            reason,

            notes: notes.trim(),
          }),
        }
      );

      const result =
        await response.json();

      if (response.status === 403) {
        setForbidden(true);
      }

      if (response.status === 409) {
        clearForm();

        setRefreshKey(
          (previous) => previous + 1
        );
      }

      if (!response.ok) {
        throw new Error(
          result.message ||
          "Gagal menyimpan Stock Opname"
        );
      }

      setSuccess(
        result.message ||
        "Stock Opname berhasil disimpan"
      );

      setSelectedMovement(
        result.data
      );

      clearForm();

      setPage(1);

      setRefreshKey(
        (previous) => previous + 1
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan. Periksa riwayat sebelum mencoba kembali."
      );

    } finally {
      setSaving(false);
    }
  }

  // =====================================
  // AKSES ADMIN
  // =====================================

  if (forbidden) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">

        <AlertTriangle
          size={48}
          className="mx-auto text-red-500"
        />

        <h1 className="mt-4 text-xl font-bold">
          Akses Ditolak
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Hanya akun ADMIN yang dapat
          melakukan Stock Opname.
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

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="rounded-2xl bg-blue-100 p-3 text-blue-600">

            <ClipboardCheck size={30} />

          </div>

          <div>

            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Stock Opname
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Sesuaikan stok sistem dengan stok fisik.
            </p>

          </div>

        </div>

        <button
          disabled={saving || loading}
          onClick={refreshData}
          className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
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

      {/* PESAN ERROR */}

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
            aria-label="Tutup pesan error"
            onClick={() => setError("")}
          >

            <X size={18} />

          </button>

        </div>

      )}

      {/* PESAN BERHASIL */}

      {success && (

        <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">

          <CheckCircle2
            size={20}
            className="shrink-0"
          />

          <p className="flex-1">
            {success}
          </p>

          <button
            aria-label="Tutup pesan berhasil"
            onClick={() => setSuccess("")}
          >

            <X size={18} />

          </button>

        </div>

      )}

      {/* TAB */}

      <div className="flex gap-2 rounded-2xl border bg-white p-2">

        <button
          disabled={saving}
          onClick={() => setTab("new")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold ${
            tab === "new"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >

          <ClipboardCheck size={18} />

          Penyesuaian Baru

        </button>

        <button
          disabled={saving}
          onClick={() => setTab("history")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold ${
            tab === "history"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >

          <History size={18} />

          Riwayat

        </button>

      </div>

      {/* =====================================
          TAB PENYESUAIAN BARU
      ===================================== */}

      {tab === "new" && (

        <div className="grid items-start gap-6 xl:grid-cols-2">

          {/* DAFTAR BARANG */}

          <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

            <div className="border-b p-4">

              <h2 className="font-bold">
                Pilih Barang
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Cari barang yang ingin disesuaikan.
              </p>

              <div className="mt-4 flex items-center gap-2 rounded-xl border px-3">

                <Search
                  size={20}
                  className="shrink-0 text-slate-400"
                />

                <input
                  value={search}
                  disabled={saving}
                  onChange={(e) =>
                    setSearch(
                      e.target.value
                    )
                  }
                  placeholder="Nama, SKU, barcode..."
                  className="min-w-0 flex-1 py-3 text-sm outline-none"
                />

              </div>

              <p className="mt-3 text-xs text-slate-500">

                {filteredProducts.length} barang ditemukan

              </p>

            </div>

            {loading ? (

              <div className="flex min-h-48 items-center justify-center gap-2 text-slate-500">

                <LoaderCircle
                  className="animate-spin"
                />

                Memuat barang...

              </div>

            ) : filteredProducts.length === 0 ? (

              <div className="flex min-h-48 flex-col items-center justify-center text-slate-400">

                <Package size={40} />

                <p className="mt-3 text-sm">
                  Barang tidak ditemukan
                </p>

              </div>

            ) : (

              <div className="max-h-[650px] space-y-3 overflow-y-auto p-4">

                {filteredProducts
                  .slice(0, 100)
                  .map((product) => (

                  <button
                    key={product.id}
                    disabled={saving}
                    onClick={() =>
                      selectProduct(product)
                    }
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      selectedProduct?.id ===
                      product.id

                        ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"

                        : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"
                    }`}
                  >

                    <div className="flex items-start gap-3">

                      <div className="rounded-xl bg-slate-100 p-3 text-slate-500">

                        <Package size={24} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <h3 className="font-semibold">

                          {product.name}

                        </h3>

                        <p className="mt-1 text-xs text-slate-500">

                          SKU: {product.sku}

                        </p>

                        {product.barcode && (

                          <p className="mt-1 text-xs text-slate-400">

                            Barcode: {product.barcode}

                          </p>

                        )}

                      </div>

                      <div className="text-right">

                        <p className="text-lg font-bold text-blue-600">

                          {formatNumber(
                            product.stock
                          )}

                        </p>

                        <p className="text-xs text-slate-500">

                          {product.baseUnit.name}

                        </p>

                      </div>

                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3">

                      <div>

                        <p className="text-xs text-slate-500">
                          Harga Modal
                        </p>

                        <p className="mt-1 text-sm font-semibold">

                          {rupiah(
                            product.costPrice
                          )}

                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-slate-500">
                          Harga Normal
                        </p>

                        <p className="mt-1 text-sm font-semibold text-green-600">

                          {rupiah(
                            product.sellingPrice
                          )}

                        </p>

                      </div>

                    </div>

                  </button>

                ))}

                {filteredProducts.length > 100 && (

                  <p className="py-3 text-center text-xs text-slate-500">
                    Menampilkan 100 barang pertama.
                    Gunakan pencarian untuk menemukan barang lainnya.
                  </p>

                )}

              </div>

            )}

          </div>

          {/* FORM PENYESUAIAN */}

          <div className="rounded-2xl border bg-white shadow-sm">

            <div className="border-b p-4">

              <h2 className="font-bold">
                Penyesuaian Stok
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Masukkan jumlah barang fisik sebenarnya.
              </p>

            </div>

            {!selectedProduct ? (

              <div className="flex min-h-80 flex-col items-center justify-center p-6 text-center text-slate-400">

                <ClipboardCheck size={55} />

                <h3 className="mt-4 font-semibold">
                  Belum Ada Barang Dipilih
                </h3>

                <p className="mt-2 text-sm">
                  Pilih barang dari daftar untuk
                  melakukan Stock Opname.
                </p>

              </div>

            ) : (

              <form
                onSubmit={handleSave}
                className="space-y-5 p-4"
              >

                {/* INFORMASI BARANG */}

                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">

                  <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-white p-3 text-blue-600">

                      <Package size={28} />

                    </div>

                    <div className="min-w-0 flex-1">

                      <h3 className="font-bold">

                        {selectedProduct.name}

                      </h3>

                      <p className="text-xs text-slate-500">

                        SKU: {selectedProduct.sku}

                      </p>

                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      aria-label="Batalkan pilihan barang"
                      onClick={clearForm}
                      className="text-slate-500"
                    >

                      <X size={20} />

                    </button>

                  </div>

                  <div className="mt-4 space-y-2 border-t border-blue-100 pt-3 text-sm">

                    <div className="flex justify-between gap-3">

                      <span className="text-slate-500">
                        Harga Modal
                      </span>

                      <span className="font-semibold">

                        {rupiah(
                          selectedProduct.costPrice
                        )}

                      </span>

                    </div>

                    <div className="flex justify-between gap-3">

                      <span className="text-slate-500">
                        Harga Jual Normal
                      </span>

                      <span className="font-semibold">

                        {rupiah(
                          selectedProduct.sellingPrice
                        )}

                      </span>

                    </div>

                    <div className="flex justify-between gap-3">

                      <span className="text-slate-500">
                        Harga Shopee
                      </span>

                      <span className="font-semibold text-orange-600">

                        {rupiah(
                          selectedProduct.shopeePrice
                        )}

                      </span>

                    </div>

                  </div>

                </div>

                {/* STOK SISTEM DAN FISIK */}

                <div className="grid grid-cols-2 gap-3">

                  <div>

                    <label className="mb-2 block text-sm font-semibold">
                      Stok Sistem
                    </label>

                    <div className="rounded-xl border bg-slate-100 p-4">

                      <p className="text-2xl font-bold">

                        {formatNumber(
                          selectedProduct.stock
                        )}

                      </p>

                      <p className="mt-1 text-xs text-slate-500">

                        {selectedProduct.baseUnit.name}

                      </p>

                    </div>

                  </div>

                  <div>

                    <label
                      htmlFor="physicalStock"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Stok Fisik
                    </label>

                    <input
                      id="physicalStock"
                      type="number"
                      min={0}
                      max={2147483647}
                      step={1}
                      required
                      disabled={saving}
                      value={physicalStock}
                      onChange={(e) =>
                        setPhysicalStock(
                          e.target.value
                        )
                      }
                      className="w-full rounded-xl border-2 border-blue-300 p-4 text-2xl font-bold outline-none focus:border-blue-600"
                    />

                    <p className="mt-1 text-xs text-slate-500">

                      {selectedProduct.baseUnit.name}

                    </p>

                  </div>

                </div>

                {!validPhysicalStock && (

                  <p className="text-xs text-red-600">
                    Masukkan jumlah stok fisik yang valid.
                  </p>

                )}

                {/* SELISIH STOK */}

                <div className={`rounded-xl border p-4 ${
                  difference < 0

                    ? "border-red-200 bg-red-50"

                    : difference > 0

                    ? "border-green-200 bg-green-50"

                    : "border-slate-200 bg-slate-50"
                }`}>

                  <p className="text-sm text-slate-500">
                    Selisih Stok
                  </p>

                  <p className={`mt-2 text-3xl font-bold ${differenceColor(
                    difference
                  )}`}>

                    {validPhysicalStock
                      ? signedNumber(difference)
                      : "-"}

                    {" "}

                    {selectedProduct.baseUnit.name}

                  </p>

                  <p className="mt-2 text-xs text-slate-500">

                    {!validPhysicalStock

                      ? "Stok fisik belum valid."

                      : difference < 0

                      ? "Stok database akan dikurangi."

                      : difference > 0

                      ? "Stok database akan ditambahkan."

                      : "Stok fisik sesuai dengan stok sistem."}

                  </p>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">

                    <div className="flex items-center gap-2 text-sm text-slate-600">

                      <Wallet size={18} />

                      Nilai Penyesuaian

                    </div>

                    <span className={`font-bold ${differenceColor(
                      adjustmentValue
                    )}`}>

                      {validPhysicalStock
                        ? rupiah(adjustmentValue)
                        : "-"}

                    </span>

                  </div>

                </div>

                {/* ALASAN */}

                <div>

                  <label
                    htmlFor="reason"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Alasan Penyesuaian
                  </label>

                  <select
                    id="reason"
                    value={reason}
                    disabled={saving}
                    onChange={(e) =>
                      setReason(
                        e.target.value as Reason
                      )
                    }
                    className={inputClass}
                  >

                    {reasons.map((item) => (

                      <option
                        key={item}
                        value={item}
                      >

                        {item}

                      </option>

                    ))}

                  </select>

                </div>

                {/* CATATAN */}

                <div>

                  <label
                    htmlFor="notes"
                    className="mb-2 block text-sm font-semibold"
                  >

                    Catatan Tambahan

                    {reason === "Lainnya"

                      ? " (Wajib)"

                      : " (Opsional)"}

                  </label>

                  <textarea
                    id="notes"
                    value={notes}
                    disabled={saving}
                    required={
                      reason === "Lainnya"
                    }
                    maxLength={1000}
                    rows={4}
                    onChange={(e) =>
                      setNotes(
                        e.target.value
                      )
                    }
                    placeholder="Contoh: 5 pulpen rusak karena tinta bocor."
                    className={inputClass}
                  />

                  <p className="mt-1 text-right text-xs text-slate-400">

                    {notes.length}/1000

                  </p>

                </div>

                {/* PERINGATAN */}

                <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">

                  <AlertTriangle
                    size={18}
                    className="shrink-0"
                  />

                  <p>
                    Stock Opname akan langsung mengubah
                    stok barang dan mencatat perubahan
                    pada Mutasi Stok. Pastikan jumlah
                    barang fisik sudah benar.
                  </p>

                </div>

                {historyError && (

                  <p className="text-sm text-red-600">

                    {historyError}

                    {" "}Gunakan Refresh sebelum menyimpan.

                  </p>

                )}

                {/* TOMBOL SIMPAN */}

                <button
                  type="submit"
                  disabled={!canSave}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >

                  {saving ? (

                    <LoaderCircle
                      size={20}
                      className="animate-spin"
                    />

                  ) : (

                    <Save size={20} />

                  )}

                  {saving

                    ? "Menyimpan..."

                    : "Simpan Stock Opname"}

                </button>

              </form>

            )}

          </div>

        </div>

      )}

      {/* =====================================
          TAB RIWAYAT
      ===================================== */}

      {tab === "history" && (

        <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

          <div className="space-y-4 border-b p-4">

            <div>

              <h2 className="font-bold">
                Riwayat Stock Opname
              </h2>

              <p className="mt-1 text-xs text-slate-500">

                {pagination.total} penyesuaian tercatat

              </p>

            </div>

            <div className="flex items-center gap-2 rounded-xl border px-3">

              <Search
                size={18}
                className="text-slate-400"
              />

              <input
                value={historySearch}
                maxLength={150}
                onChange={(e) => {
                  setHistorySearch(
                    e.target.value
                  );

                  setPage(1);
                }}
                placeholder="Cari barang, SKU, referensi..."
                className="min-w-0 flex-1 py-3 text-sm outline-none"
              />

            </div>

          </div>

          {historyLoading ? (

            <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">

              <LoaderCircle
                className="animate-spin"
              />

              Memuat riwayat...

            </div>

          ) : historyError ? (

            <div className="p-8 text-center text-sm text-red-600">

              {historyError}

            </div>

          ) : movements.length === 0 ? (

            <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">

              <History size={45} />

              <p className="mt-3 text-sm">
                Belum ada riwayat Stock Opname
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

                      <th className="p-4 text-center">
                        Sebelum
                      </th>

                      <th className="p-4 text-center">
                        Stok Fisik
                      </th>

                      <th className="p-4 text-center">
                        Selisih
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

                    {movements.map((movement) => (

                      <tr
                        key={movement.id}
                        className="border-t hover:bg-slate-50"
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

                        <td className="p-4 text-center">

                          {formatNumber(
                            movement.stockBefore
                          )}

                        </td>

                        <td className="p-4 text-center font-bold">

                          {formatNumber(
                            movement.stockAfter
                          )}

                        </td>

                        <td className={`p-4 text-center font-bold ${differenceColor(
                          movement.difference
                        )}`}>

                          {signedNumber(
                            movement.difference
                          )}

                          <p className="text-xs font-normal text-slate-400">

                            {movement.product.baseUnit.name}

                          </p>

                        </td>

                        <td className="p-4">

                          {movement.user.name}

                        </td>

                        <td className="p-4">

                          <button
                            aria-label="Lihat detail"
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

                    ))}

                  </tbody>

                </table>

              </div>

              {/* TAMPILAN MOBILE */}

              <div className="divide-y lg:hidden">

                {movements.map((movement) => (

                  <div
                    key={movement.id}
                    className="space-y-3 p-4"
                  >

                    <div className="flex items-start gap-3">

                      <div className="rounded-xl bg-blue-100 p-3 text-blue-600">

                        <ClipboardCheck size={24} />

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

                      <p className={`text-xl font-bold ${differenceColor(
                        movement.difference
                      )}`}>

                        {signedNumber(
                          movement.difference
                        )}

                      </p>

                    </div>

                    <div className="flex items-center rounded-xl bg-slate-50 p-3">

                      <div className="flex-1 text-center">

                        <p className="text-xs text-slate-500">
                          Sebelum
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
                          Sesudah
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

                ))}

              </div>

            </>

          )}

          {/* PAGINATION */}

          {!historyLoading &&
            !historyError &&
            pagination.total > 0 && (

            <div className="flex items-center justify-between gap-3 border-t p-4">

              <p className="text-xs text-slate-500">

                Total {pagination.total} data

              </p>

              <div className="flex items-center gap-2">

                <button
                  aria-label="Halaman sebelumnya"
                  disabled={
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
                  className="rounded-lg border p-2 disabled:opacity-30"
                >

                  <ChevronLeft size={20} />

                </button>

                <span className="text-sm font-semibold">

                  {pagination.page}

                  {" / "}

                  {pagination.totalPages}

                </span>

                <button
                  aria-label="Halaman berikutnya"
                  disabled={
                    !pagination.hasNextPage
                  }
                  onClick={() =>
                    setPage(
                      (previous) =>
                        previous + 1
                    )
                  }
                  className="rounded-lg border p-2 disabled:opacity-30"
                >

                  <ChevronRight size={20} />

                </button>

              </div>

            </div>

          )}

        </div>

      )}

      {/* =====================================
          MODAL DETAIL
      ===================================== */}

      {selectedMovement && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Stock Opname"
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-4">

              <h2 className="font-bold">
                Detail Stock Opname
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

              <div className="rounded-xl bg-blue-50 p-4">

                <ClipboardCheck
                  size={30}
                  className="mb-2 text-blue-600"
                />

                <h3 className="font-bold">

                  {selectedMovement.product.name}

                </h3>

                <p className="mt-1 text-xs text-slate-500">

                  SKU: {selectedMovement.product.sku}

                </p>

              </div>

              <div className="space-y-3 text-sm">

                <div className="flex justify-between gap-3">

                  <span className="text-slate-500">
                    Tanggal
                  </span>

                  <span className="text-right font-semibold">

                    {formatDate(
                      selectedMovement.createdAt
                    )}

                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-slate-500">
                    Pengguna
                  </span>

                  <span className="font-semibold">

                    {selectedMovement.user.name}

                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="shrink-0 text-slate-500">
                    Referensi
                  </span>

                  <span className="break-all text-right text-xs font-semibold">

                    {selectedMovement.reference ||
                      "-"}

                  </span>

                </div>

              </div>

              <div className="rounded-xl bg-slate-50 p-4">

                <div className="flex items-center">

                  <div className="flex-1 text-center">

                    <p className="text-xs text-slate-500">
                      Stok Sebelum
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
                      Stok Sesudah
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
                    Selisih Stok
                  </p>

                  <p className={`mt-1 text-3xl font-bold ${differenceColor(
                    selectedMovement.difference
                  )}`}>

                    {signedNumber(
                      selectedMovement.difference
                    )}

                  </p>

                  <p className="text-xs text-slate-500">

                    {selectedMovement.product.baseUnit.name}

                  </p>

                </div>

              </div>

              {selectedMovement.adjustmentValue !==
                undefined && (

                <div className="flex justify-between gap-3 rounded-xl border p-4">

                  <span className="text-sm text-slate-500">
                    Nilai Penyesuaian
                  </span>

                  <span className="font-bold">

                    {rupiah(
                      selectedMovement.adjustmentValue
                    )}

                  </span>

                </div>

              )}

              <div className="rounded-xl border p-4">

                <h3 className="text-sm font-semibold">
                  Catatan Penyesuaian
                </h3>

                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">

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
