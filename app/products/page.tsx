
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import Link from "next/link";

import ProductExcel from "@/components/ProductExcel";

import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Wallet,
  TrendingUp,
  TriangleAlert,
  LoaderCircle,
  ShoppingBag,
  Boxes,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";

// =====================================
// TYPES
// =====================================

type MasterData = {
  id: number;
  name: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  description: string | null;
  categoryId: number;
  baseUnitId: number;
  stock: number;
  minimumStock: number;
  costPrice: string;
  sellingPrice: string;
  shopeePrice: string;
  category: MasterData;
  baseUnit: MasterData;
};

// =====================================
// INITIAL FORM
// =====================================

const initialForm = {
  name: "",
  sku: "",
  barcode: "",
  description: "",
  categoryId: "",
  baseUnitId: "",
  stock: "0",
  minimumStock: "5",
  costPrice: "",
  sellingPrice: "",
  shopeePrice: "",
};

function rupiah(value: number | string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

// =====================================
// STOCK BADGE
// =====================================

function StockBadge({
  product,
}: {
  product: Product;
}) {
  return (
    <span
      className={`inline-flex rounded-lg px-2 py-1 text-xs font-semibold ${
        product.stock === 0
          ? "bg-red-100 text-red-600"
          : product.stock <= product.minimumStock
            ? "bg-orange-100 text-orange-600"
            : "bg-green-100 text-green-700"
      }`}
    >
      {product.stock.toLocaleString("id-ID")}{" "}
      {product.baseUnit.name}
    </span>
  );
}

// =====================================
// PRODUCTS PAGE
// =====================================

export default function ProductsPage() {
  const [products, setProducts] =
    useState<Product[]>([]);

  const [categories, setCategories] =
    useState<MasterData[]>([]);

  const [units, setUnits] =
    useState<MasterData[]>([]);

  const [search, setSearch] = useState("");

  const [categoryFilter, setCategoryFilter] =
    useState("");

  const [stockFilter, setStockFilter] =
    useState("");

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] =
    useState<number | null>(null);

  const [showModal, setShowModal] =
    useState(false);

  const [editingId, setEditingId] =
    useState<number | null>(null);

  const [form, setForm] =
    useState(initialForm);

  const [error, setError] = useState("");

  const [formError, setFormError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // =====================================
  // LOAD DATA
  // =====================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const responses = await Promise.all([
        fetch("/api/products", {
          cache: "no-store",
        }),

        fetch("/api/categories", {
          cache: "no-store",
        }),

        fetch("/api/units", {
          cache: "no-store",
        }),
      ]);

      if (
        responses.some(
          (response) => !response.ok
        )
      ) {
        throw new Error(
          "Gagal mengambil data"
        );
      }

      const [
        productData,
        categoryData,
        unitData,
      ] = await Promise.all(
        responses.map(
          (response) => response.json()
        )
      );

      if (
        !Array.isArray(productData) ||
        !Array.isArray(categoryData) ||
        !Array.isArray(unitData)
      ) {
        throw new Error(
          "Format data API tidak sesuai"
        );
      }

      setProducts(productData);
      setCategories(categoryData);
      setUnits(unitData);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data barang"
      );

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadData]);

  // =====================================
  // FILTER DATA
  // =====================================

  const filteredProducts = products.filter(
    (product) => {
      const keyword = search
        .toLowerCase()
        .trim();

      const matchesSearch =
        product.name
          .toLowerCase()
          .includes(keyword) ||

        product.sku
          .toLowerCase()
          .includes(keyword) ||

        (product.barcode || "")
          .toLowerCase()
          .includes(keyword);

      const matchesCategory =
        !categoryFilter ||
        product.categoryId ===
          Number(categoryFilter);

      const matchesStock =
        !stockFilter ||

        (stockFilter === "empty" &&
          product.stock === 0) ||

        (stockFilter === "low" &&
          product.stock > 0 &&
          product.stock <=
            product.minimumStock) ||

        (stockFilter === "safe" &&
          product.stock >
            product.minimumStock);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStock
      );
    }
  );

  // =====================================
  // STATISTIK
  // =====================================

  const totalModal = products.reduce(
    (total, product) =>
      total +
      Number(product.costPrice) *
        product.stock,
    0
  );

  const potentialProfit = products.reduce(
    (total, product) =>
      total +
      (
        Number(product.sellingPrice) -
        Number(product.costPrice)
      ) *
        product.stock,
    0
  );

  const lowStock = products.filter(
    (product) =>
      product.stock <=
      product.minimumStock
  ).length;

  const stats = [
    {
      label: "Total Produk",
      value: products.length.toLocaleString(
        "id-ID"
      ),
      icon: Package,
      color: "bg-blue-100 text-blue-600",
    },
    {
      label: "Modal Persediaan",
      value: rupiah(totalModal),
      icon: Wallet,
      color:
        "bg-purple-100 text-purple-600",
    },
    {
      label: "Potensi Laba Offline",
      value: rupiah(potentialProfit),
      icon: TrendingUp,
      color: "bg-green-100 text-green-600",
    },
    {
      label: "Stok Menipis / Habis",
      value: lowStock.toLocaleString(
        "id-ID"
      ),
      icon: TriangleAlert,
      color:
        "bg-orange-100 text-orange-600",
    },
  ];

  // =====================================
  // FORM
  // =====================================

  function updateForm(
    field: keyof typeof initialForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function openAddModal() {
    setEditingId(null);
    setForm(initialForm);
    setFormError("");
    setSuccess("");
    setShowModal(true);
  }

  function openEditModal(
    product: Product
  ) {
    setEditingId(product.id);
    setFormError("");
    setSuccess("");

    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode || "",
      description:
        product.description || "",
      categoryId: String(
        product.categoryId
      ),
      baseUnitId: String(
        product.baseUnitId
      ),
      stock: String(product.stock),
      minimumStock: String(
        product.minimumStock
      ),
      costPrice: String(
        product.costPrice
      ),
      sellingPrice: String(
        product.sellingPrice
      ),
      shopeePrice: String(
        product.shopeePrice
      ),
    });

    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;

    setShowModal(false);
    setFormError("");
  }

  // =====================================
  // SIMPAN BARANG
  // =====================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setFormError("");

    try {
      const url = editingId
        ? `/api/products/${editingId}`
        : "/api/products";

      const response = await fetch(url, {
        method: editingId
          ? "PUT"
          : "POST",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          ...form,

          categoryId: Number(
            form.categoryId
          ),

          baseUnitId: Number(
            form.baseUnitId
          ),

          stock: Number(form.stock),

          minimumStock: Number(
            form.minimumStock
          ),

          costPrice: Number(
            form.costPrice
          ),

          sellingPrice: Number(
            form.sellingPrice
          ),

          shopeePrice: Number(
            form.shopeePrice
          ),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(
          data.message ||
            "Gagal menyimpan barang"
        );

        return;
      }

      setShowModal(false);

      setSuccess(
        data.message ||
          "Barang berhasil disimpan"
      );

      setForm(initialForm);

      await loadData();

    } catch {
      setFormError(
        "Tidak dapat terhubung ke server"
      );

    } finally {
      setSaving(false);
    }
  }

  // =====================================
  // NONAKTIFKAN BARANG
  // =====================================

  async function handleDelete(
    product: Product
  ) {
    if (deleting !== null) return;

    const confirmed = window.confirm(
      `Nonaktifkan barang "${product.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeleting(product.id);

    try {
      const response = await fetch(
        `/api/products/${product.id}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message ||
            "Gagal menonaktifkan barang"
        );

        return;
      }

      setSuccess(
        data.message ||
          "Barang berhasil dinonaktifkan"
      );

      await loadData();

    } catch {
      setError(
        "Gagal menonaktifkan barang"
      );

    } finally {
      setDeleting(null);
    }
  }

  // =====================================
  // IMPORT SUCCESS
  // =====================================

  async function handleImportSuccess() {
    setSuccess(
      "Import Excel selesai. Data barang diperbarui."
    );

    await loadData();
  }

  // =====================================
  // HITUNG LABA FORM
  // =====================================

  const offlineProfit =
    Number(form.sellingPrice) -
    Number(form.costPrice);

  const shopeeProfit =
    Number(form.shopeePrice) -
    Number(form.costPrice);

  // =====================================
  // TAMPILAN UTAMA
  // =====================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">

          <div className="rounded-2xl bg-blue-100 p-3 text-blue-600">
            <Package size={30} />
          </div>

          <div>

            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Data Barang
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Kelola stok, harga modal, dan
              harga penjualan barang.
            </p>

          </div>

        </div>

        <button
          onClick={() => void loadData()}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >

          <RefreshCw
            size={18}
            className={
              loading ? "animate-spin" : ""
            }
          />

          Refresh

        </button>

      </div>

      {/* TOMBOL AKSI */}

      <div className="flex flex-wrap items-start gap-2">

        <button
          onClick={openAddModal}
          className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 sm:flex-none"
        >

          <Plus size={20} />

          Tambah Barang

        </button>

        {/* IMPORT DAN EXPORT EXCEL */}

        <ProductExcel
          onSuccess={handleImportSuccess}
        />

      </div>

      {/* STATISTIK */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-5"
            >

              <div
                className={`mb-4 inline-flex rounded-xl p-3 ${item.color}`}
              >
                <Icon size={24} />
              </div>

              <p className="text-xs text-slate-500 md:text-sm">
                {item.label}
              </p>

              <h2 className="mt-2 break-words text-lg font-bold text-slate-900 md:text-2xl">
                {item.value}
              </h2>

            </div>
          );
        })}

      </div>

      {/* SUCCESS */}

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
            onClick={() => setSuccess("")}
            aria-label="Tutup pesan"
          >
            <X size={18} />
          </button>

        </div>

      )}

      {/* ERROR */}

      {error && (

        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

          <TriangleAlert
            size={20}
            className="shrink-0"
          />

          <p className="flex-1">
            {error}
          </p>

          <button
            onClick={() => setError("")}
            aria-label="Tutup pesan"
          >
            <X size={18} />
          </button>

        </div>

      )}

      {/* FILTER */}

      <div className="rounded-2xl border bg-white p-4 shadow-sm md:p-5">

        <div className="grid gap-3 lg:grid-cols-3">

          {/* SEARCH */}

          <div className="relative">

            <Search
              size={19}
              className="absolute left-3 top-3.5 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Cari nama, SKU, barcode..."
              className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />

          </div>

          {/* KATEGORI */}

          <select
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(
                event.target.value
              )
            }
            className={inputClass}
          >

            <option value="">
              Semua Kategori
            </option>

            {categories.map(
              (category) => (

                <option
                  key={category.id}
                  value={category.id}
                >
                  {category.name}
                </option>

              )
            )}

          </select>

          {/* FILTER STOK */}

          <select
            value={stockFilter}
            onChange={(event) =>
              setStockFilter(
                event.target.value
              )
            }
            className={inputClass}
          >

            <option value="">
              Semua Stok
            </option>

            <option value="safe">
              Stok Aman
            </option>

            <option value="low">
              Stok Menipis
            </option>

            <option value="empty">
              Stok Habis
            </option>

          </select>

        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">

          <p className="text-sm text-slate-500">

            Menampilkan{" "}

            <strong>
              {filteredProducts.length}
            </strong>

            {" "}dari{" "}

            <strong>
              {products.length}
            </strong>

            {" "}barang

          </p>

          {(search ||
            categoryFilter ||
            stockFilter) && (

            <button
              onClick={() => {
                setSearch("");
                setCategoryFilter("");
                setStockFilter("");
              }}
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              Reset Filter
            </button>

          )}

        </div>

      </div>

      {/* DATA BARANG */}

      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

        <div className="flex items-center justify-between border-b p-4 md:p-5">

          <h2 className="font-bold text-slate-900">
            Daftar Barang
          </h2>

          <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {filteredProducts.length} Barang
          </span>

        </div>

        {loading ? (

          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500">

            <LoaderCircle
              size={26}
              className="animate-spin text-blue-600"
            />

            Memuat data barang...

          </div>

        ) : filteredProducts.length === 0 ? (

          <div className="p-12 text-center">

            <Package
              size={55}
              className="mx-auto text-slate-300"
            />

            <h3 className="mt-4 font-bold text-slate-700">
              Tidak Ada Barang
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Tambahkan barang atau ubah
              filter pencarian.
            </p>

            <button
              onClick={openAddModal}
              className="mx-auto mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white"
            >

              <Plus size={18} />

              Tambah Barang

            </button>

          </div>

        ) : (

          <>

            {/* TABEL DESKTOP */}

            <div className="hidden overflow-x-auto lg:block">

              <table className="w-full whitespace-nowrap text-left text-sm">

                <thead className="bg-slate-50 text-slate-600">

                  <tr>

                    {[
                      "Nama Barang",
                      "Kategori",
                      "Harga Modal",
                      "Harga Toko",
                      "Harga Shopee",
                      "Stok",
                      "Laba / Satuan",
                      "Aksi",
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

                  {filteredProducts.map(
                    (product) => {

                      const profit =
                        Number(
                          product.sellingPrice
                        ) -
                        Number(
                          product.costPrice
                        );

                      return (

                        <tr
                          key={product.id}
                          className="border-t border-slate-100 hover:bg-slate-50"
                        >

                          <td className="px-4 py-4">

                            <p className="font-semibold">
                              {product.name}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              SKU: {product.sku}
                            </p>

                            {product.barcode && (

                              <p className="mt-1 text-xs text-slate-400">
                                Barcode:{" "}
                                {product.barcode}
                              </p>

                            )}

                          </td>

                          <td className="px-4 py-4">
                            {product.category.name}
                          </td>

                          <td className="px-4 py-4 font-medium">
                            {rupiah(
                              product.costPrice
                            )}
                          </td>

                          <td className="px-4 py-4 font-medium">
                            {rupiah(
                              product.sellingPrice
                            )}
                          </td>

                          <td className="px-4 py-4 font-medium text-orange-600">
                            {rupiah(
                              product.shopeePrice
                            )}
                          </td>

                          <td className="px-4 py-4">

                            <StockBadge
                              product={product}
                            />

                          </td>

                          <td className="px-4 py-4">

                            <span
                              className={`font-semibold ${
                                profit >= 0
                                  ? "text-green-600"
                                  : "text-red-600"
                              }`}
                            >
                              {rupiah(profit)}
                            </span>

                          </td>

                          <td className="px-4 py-4">

                            <div className="flex gap-2">

                              {/* KONVERSI SATUAN */}

                              <Link
                                href={`/products/${product.id}/units`}
                                title="Kelola Satuan"
                                aria-label={`Kelola satuan ${product.name}`}
                                className="rounded-lg bg-green-50 p-2 text-green-600 hover:bg-green-100"
                              >
                                <Boxes size={17} />
                              </Link>

                              {/* EDIT */}

                              <button
                                onClick={() =>
                                  openEditModal(
                                    product
                                  )
                                }
                                title="Edit barang"
                                aria-label={`Edit ${product.name}`}
                                className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                              >
                                <Pencil size={17} />
                              </button>

                              {/* DELETE */}

                              <button
                                onClick={() =>
                                  void handleDelete(
                                    product
                                  )
                                }
                                disabled={
                                  deleting !== null
                                }
                                title="Nonaktifkan barang"
                                aria-label={`Nonaktifkan ${product.name}`}
                                className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-50"
                              >

                                {deleting ===
                                product.id ? (

                                  <LoaderCircle
                                    size={17}
                                    className="animate-spin"
                                  />

                                ) : (

                                  <Trash2 size={17} />

                                )}

                              </button>

                            </div>

                          </td>

                        </tr>

                      );
                    }
                  )}

                </tbody>

              </table>

            </div>

            {/* TAMPILAN MOBILE */}

            <div className="space-y-3 p-3 lg:hidden">

              {filteredProducts.map(
                (product) => {

                  const profit =
                    Number(
                      product.sellingPrice
                    ) -
                    Number(
                      product.costPrice
                    );

                  return (

                    <div
                      key={product.id}
                      className="rounded-xl border p-4"
                    >

                      <div className="flex items-start gap-3">

                        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                          <Package size={23} />
                        </div>

                        <div className="min-w-0 flex-1">

                          <h3 className="break-words font-bold text-slate-900">
                            {product.name}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            {product.sku}
                            {" · "}
                            {product.category.name}
                          </p>

                          {product.barcode && (

                            <p className="mt-1 break-all text-xs text-slate-400">
                              {product.barcode}
                            </p>

                          )}

                        </div>

                        <StockBadge
                          product={product}
                        />

                      </div>

                      {/* HARGA */}

                      <div className="mt-4 grid grid-cols-2 gap-3">

                        <div className="rounded-lg bg-slate-50 p-3">

                          <p className="text-xs text-slate-500">
                            Harga Modal
                          </p>

                          <p className="mt-1 break-words text-sm font-bold">
                            {rupiah(
                              product.costPrice
                            )}
                          </p>

                        </div>

                        <div className="rounded-lg bg-blue-50 p-3">

                          <p className="text-xs text-blue-600">
                            Harga Toko
                          </p>

                          <p className="mt-1 break-words text-sm font-bold text-blue-700">
                            {rupiah(
                              product.sellingPrice
                            )}
                          </p>

                        </div>

                        <div className="rounded-lg bg-orange-50 p-3">

                          <p className="text-xs text-orange-600">
                            Harga Shopee
                          </p>

                          <p className="mt-1 break-words text-sm font-bold text-orange-700">
                            {rupiah(
                              product.shopeePrice
                            )}
                          </p>

                        </div>

                        <div className="rounded-lg bg-green-50 p-3">

                          <p className="text-xs text-green-700">
                            Laba / Satuan
                          </p>

                          <p
                            className={`mt-1 break-words text-sm font-bold ${
                              profit >= 0
                                ? "text-green-700"
                                : "text-red-600"
                            }`}
                          >
                            {rupiah(profit)}
                          </p>

                        </div>

                      </div>

                      {/* STOK */}

                      <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-slate-500">

                        <span>
                          Stok:{" "}
                          <strong>
                            {product.stock}{" "}
                            {product.baseUnit.name}
                          </strong>
                        </span>

                        <span>
                          Min. Stok:{" "}
                          {product.minimumStock}
                        </span>

                      </div>

                      {/* ACTION */}

                      <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-4">

                        <Link
                          href={`/products/${product.id}/units`}
                          className="flex items-center justify-center gap-1 rounded-lg bg-green-50 px-2 py-3 text-xs font-semibold text-green-600"
                        >

                          <Boxes size={16} />

                          Satuan

                        </Link>

                        <button
                          onClick={() =>
                            openEditModal(
                              product
                            )
                          }
                          className="flex items-center justify-center gap-1 rounded-lg bg-blue-50 px-2 py-3 text-xs font-semibold text-blue-600"
                        >

                          <Pencil size={16} />

                          Edit

                        </button>

                        <button
                          onClick={() =>
                            void handleDelete(
                              product
                            )
                          }
                          disabled={
                            deleting !== null
                          }
                          className="flex items-center justify-center gap-1 rounded-lg bg-red-50 px-2 py-3 text-xs font-semibold text-red-600 disabled:opacity-50"
                        >

                          {deleting ===
                          product.id ? (

                            <LoaderCircle
                              size={16}
                              className="animate-spin"
                            />

                          ) : (

                            <Trash2 size={16} />

                          )}

                          Nonaktif

                        </button>

                      </div>

                    </div>

                  );
                }
              )}

            </div>

          </>

        )}

      </div>

      {/* =====================================
          MODAL TAMBAH / EDIT BARANG
      ===================================== */}

      {showModal && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            {/* HEADER MODAL */}

            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">

              <div>

                <h2
                  id="product-modal-title"
                  className="text-lg font-bold text-slate-900"
                >

                  {editingId
                    ? "Edit Barang"
                    : "Tambah Barang"}

                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Lengkapi informasi barang.
                </p>

              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Tutup modal"
              >

                <X size={23} />

              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={handleSubmit}
              className="space-y-5 p-4 md:p-6"
            >

              {/* ERROR FORM */}

              {formError && (

                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

                  <TriangleAlert
                    size={19}
                    className="shrink-0"
                  />

                  {formError}

                </div>

              )}

              {/* NAMA BARANG */}

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Nama Barang
                </label>

                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(event) =>
                    updateForm(
                      "name",
                      event.target.value
                    )
                  }
                  placeholder="Contoh: Pulpen Faster C6"
                  className={inputClass}
                />

              </div>

              {/* SKU DAN BARCODE */}

              <div className="grid gap-4 sm:grid-cols-2">

                <div>

                  <label className="mb-2 block text-sm font-semibold">
                    SKU
                  </label>

                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(event) =>
                      updateForm(
                        "sku",
                        event.target.value
                      )
                    }
                    placeholder="ATK001"
                    className={inputClass}
                  />

                </div>

                <div>

                  <label className="mb-2 block text-sm font-semibold">
                    Barcode
                  </label>

                  <input
                    type="text"
                    value={form.barcode}
                    onChange={(event) =>
                      updateForm(
                        "barcode",
                        event.target.value
                      )
                    }
                    placeholder="Opsional"
                    className={inputClass}
                  />

                </div>

              </div>

              {/* KATEGORI DAN SATUAN */}

              <div className="grid gap-4 sm:grid-cols-2">

                <div>

                  <label className="mb-2 block text-sm font-semibold">
                    Kategori
                  </label>

                  <select
                    required
                    value={form.categoryId}
                    onChange={(event) =>
                      updateForm(
                        "categoryId",
                        event.target.value
                      )
                    }
                    className={inputClass}
                  >

                    <option value="">
                      Pilih Kategori
                    </option>

                    {categories.map(
                      (category) => (

                        <option
                          key={category.id}
                          value={category.id}
                        >
                          {category.name}
                        </option>

                      )
                    )}

                  </select>

                  <Link
                    href="/categories"
                    className="mt-2 inline-block text-xs font-medium text-blue-600"
                  >
                    Kelola Kategori
                  </Link>

                </div>

                <div>

                  <label className="mb-2 block text-sm font-semibold">
                    Satuan Dasar
                  </label>

                  <select
                    required
                    disabled={editingId !== null}
                    value={form.baseUnitId}
                    onChange={(event) =>
                      updateForm(
                        "baseUnitId",
                        event.target.value
                      )
                    }
                    className={inputClass}
                  >

                    <option value="">
                      Pilih Satuan
                    </option>

                    {units.map((unit) => (

                      <option
                        key={unit.id}
                        value={unit.id}
                      >
                        {unit.name}
                      </option>

                    ))}

                  </select>

                  <Link
                    href="/units"
                    className="mt-2 inline-block text-xs font-medium text-blue-600"
                  >
                    Kelola Satuan
                  </Link>

                </div>

              </div>

              {/* INFORMASI HARGA */}

              <div className="space-y-4 rounded-xl border border-slate-200 p-4">

                <h3 className="flex items-center gap-2 font-bold">

                  <Wallet
                    size={20}
                    className="text-blue-600"
                  />

                  Informasi Harga

                </h3>

                <p className="text-xs text-slate-500">
                  Masukkan harga per satuan
                  dasar barang.
                </p>

                {/* INPUT HARGA */}

                {(
                  [
                    [
                      "costPrice",
                      "Harga Modal (Rp)",
                    ],
                    [
                      "sellingPrice",
                      "Harga Jual Toko (Rp)",
                    ],
                    [
                      "shopeePrice",
                      "Harga Jual Shopee (Rp)",
                    ],
                  ] as const
                ).map(([field, label]) => (

                  <div key={field}>

                    <label className="mb-2 block text-sm font-semibold">
                      {label}
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={form[field]}
                      onChange={(event) =>
                        updateForm(
                          field,
                          event.target.value
                        )
                      }
                      placeholder="0"
                      className={inputClass}
                    />

                  </div>

                ))}

                {/* PREVIEW LABA */}

                <div className="grid grid-cols-2 gap-3">

                  <div className="rounded-xl bg-green-50 p-3">

                    <p className="text-xs text-green-700">
                      Laba Offline / Satuan
                    </p>

                    <p
                      className={`mt-2 break-words font-bold ${
                        offlineProfit >= 0
                          ? "text-green-700"
                          : "text-red-600"
                      }`}
                    >
                      {rupiah(offlineProfit)}
                    </p>

                  </div>

                  <div className="rounded-xl bg-orange-50 p-3">

                    <p className="flex items-center gap-1 text-xs text-orange-700">

                      <ShoppingBag size={14} />

                      Laba Shopee Kotor

                    </p>

                    <p
                      className={`mt-2 break-words font-bold ${
                        shopeeProfit >= 0
                          ? "text-orange-700"
                          : "text-red-600"
                      }`}
                    >
                      {rupiah(shopeeProfit)}
                    </p>

                  </div>

                </div>

                <p className="text-xs leading-relaxed text-slate-500">
                  Laba Shopee belum dikurangi
                  biaya admin, layanan, dan
                  diskon penjual.
                </p>

              </div>

              {/* INFORMASI STOK */}

              <div className="grid grid-cols-2 gap-4">

                <div>

                  <label className="mb-2 block text-sm font-semibold">

                    {editingId
                      ? "Stok Saat Ini"
                      : "Stok Awal"}

                  </label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    disabled={editingId !== null}
                    value={form.stock}
                    onChange={(event) =>
                      updateForm(
                        "stock",
                        event.target.value
                      )
                    }
                    className={inputClass}
                  />

                </div>

                <div>

                  <label className="mb-2 block text-sm font-semibold">
                    Minimum Stok
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.minimumStock}
                    onChange={(event) =>
                      updateForm(
                        "minimumStock",
                        event.target.value
                      )
                    }
                    className={inputClass}
                  />

                </div>

              </div>

              {editingId !== null && (

                <p className="text-xs leading-relaxed text-slate-500">
                  Perubahan stok dilakukan
                  melalui Barang Masuk,
                  Penjualan, atau Stock Opname.
                  Satuan dasar dikunci saat edit
                  agar konversi stok tidak berubah.
                </p>

              )}

              {/* TOTAL MODAL */}

              <div className="rounded-xl bg-blue-50 p-4">

                <p className="text-sm text-blue-700">
                  Total Nilai Modal Persediaan
                </p>

                <h3 className="mt-2 break-words text-2xl font-bold text-blue-700">

                  {rupiah(
                    Number(form.costPrice) *
                      Number(form.stock)
                  )}

                </h3>

              </div>

              {/* DESKRIPSI */}

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Deskripsi Barang
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    updateForm(
                      "description",
                      event.target.value
                    )
                  }
                  placeholder="Catatan tambahan..."
                  className={inputClass}
                />

              </div>

              {/* TOMBOL FORM */}

              <div className="flex gap-3 border-t border-slate-200 pt-5">

                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                >

                  Batal

                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >

                  {saving ? (

                    <>

                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />

                      Menyimpan...

                    </>

                  ) : (

                    "Simpan Barang"

                  )}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}
