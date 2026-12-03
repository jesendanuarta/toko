"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
  
} from "react";

import Link from "next/link";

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
} from "lucide-react";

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
    maximumFractionDigits: 2,
  }).format(Number(value));
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<MasterData[]>([]);
  const [units, setUnits] = useState<MasterData[]>([]);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const responses = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/units", { cache: "no-store" }),
      ]);

      if (responses.some((response) => !response.ok)) {
        throw new Error("Gagal mengambil data");
      }

      const [productData, categoryData, unitData] =
        await Promise.all(
          responses.map((response) => response.json())
        );

      setProducts(productData);
      setCategories(categoryData);
      setUnits(unitData);
    } catch {
      setError("Gagal memuat data barang. Silakan coba lagi.");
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

  const filteredProducts = products.filter((product) => {
    const keyword = search.toLowerCase().trim();

    const matchesSearch =
      product.name.toLowerCase().includes(keyword) ||
      product.sku.toLowerCase().includes(keyword) ||
      (product.barcode || "").toLowerCase().includes(keyword);

    const matchesCategory =
      !categoryFilter ||
      product.categoryId === Number(categoryFilter);

    const matchesStock =
      !stockFilter ||
      (stockFilter === "empty" && product.stock === 0) ||
      (stockFilter === "low" &&
        product.stock > 0 &&
        product.stock <= product.minimumStock) ||
      (stockFilter === "safe" &&
        product.stock > product.minimumStock);

    return matchesSearch && matchesCategory && matchesStock;
  });

  const totalModal = products.reduce(
    (total, product) =>
      total + Number(product.costPrice) * product.stock,
    0
  );

  const potentialProfit = products.reduce(
    (total, product) =>
      total +
      (Number(product.sellingPrice) -
        Number(product.costPrice)) *
        product.stock,
    0
  );

  const lowStock = products.filter(
    (product) => product.stock <= product.minimumStock
  ).length;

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

  function openEditModal(product: Product) {
    setEditingId(product.id);
    setFormError("");
    setSuccess("");

    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode || "",
      description: product.description || "",
      categoryId: String(product.categoryId),
      baseUnitId: String(product.baseUnitId),
      stock: String(product.stock),
      minimumStock: String(product.minimumStock),
      costPrice: String(product.costPrice),
      sellingPrice: String(product.sellingPrice),
      shopeePrice: String(product.shopeePrice),
    });

    setShowModal(true);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      const url = editingId
        ? `/api/products/${editingId}`
        : "/api/products";

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          categoryId: Number(form.categoryId),
          baseUnitId: Number(form.baseUnitId),
          stock: Number(form.stock),
          minimumStock: Number(form.minimumStock),
          costPrice: Number(form.costPrice),
          sellingPrice: Number(form.sellingPrice),
          shopeePrice: Number(form.shopeePrice),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.message || "Gagal menyimpan barang");
        return;
      }

      setShowModal(false);
      setSuccess(data.message);
      setForm(initialForm);

      await loadData();
    } catch {
      setFormError("Tidak dapat terhubung ke server");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: Product) {
    if (
      !confirm(
        `Nonaktifkan barang "${product.name}"?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setDeleting(product.id);

    try {
      const response = await fetch(
        `/api/products/${product.id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Gagal menonaktifkan barang");
        return;
      }

      setSuccess(data.message);
      await loadData();
    } catch {
      setError("Gagal menonaktifkan barang");
    } finally {
      setDeleting(null);
    }
  }

  const offlineProfit =
    Number(form.sellingPrice) - Number(form.costPrice);

  const shopeeProfit =
    Number(form.shopeePrice) - Number(form.costPrice);

  const stats = [
    {
      label: "Total Produk",
      value: products.length,
      icon: Package,
      color: "bg-blue-100 text-blue-600",
    },
    {
      label: "Modal Persediaan",
      value: rupiah(totalModal),
      icon: Wallet,
      color: "bg-purple-100 text-purple-600",
    },
    {
      label: "Potensi Laba Offline",
      value: rupiah(potentialProfit),
      icon: TrendingUp,
      color: "bg-green-100 text-green-600",
    },
    {
      label: "Stok Menipis / Habis",
      value: lowStock,
      icon: TriangleAlert,
      color: "bg-orange-100 text-orange-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">
            Data Barang
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Kelola stok, harga modal dan harga jual.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={20} />
          Tambah Barang
        </button>
      </div>

      {/* NOTIFIKASI */}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {error}
          <button
            onClick={loadData}
            className="ml-3 font-semibold underline"
          >
            Muat ulang
          </button>
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* STATISTIK */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className={`mb-3 inline-flex rounded-xl p-3 ${stat.color}`}>
                <Icon size={22} />
              </div>

              <p className="text-xs text-slate-500">
                {stat.label}
              </p>

              <h2 className="mt-2 break-words text-lg font-bold md:text-xl">
                {stat.value}
              </h2>
            </div>
          );
        })}
      </div>

      {/* FILTER */}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-3">
            <Search size={20} className="text-slate-400" />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barang, SKU, barcode..."
              className="w-full py-3 text-sm outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value)
            }
            className={inputClass}
          >
            <option value="">Semua Kategori</option>

            {categories.map((category) => (
              <option
                key={category.id}
                value={category.id}
              >
                {category.name}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) =>
              setStockFilter(e.target.value)
            }
            className={inputClass}
          >
            <option value="">Semua Status Stok</option>
            <option value="safe">Stok Aman</option>
            <option value="low">Stok Menipis</option>
            <option value="empty">Stok Habis</option>
          </select>
        </div>
      </div>

      {/* DAFTAR BARANG */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">
            <LoaderCircle className="animate-spin" />
            Memuat data...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">
            <Package size={50} />
            <p className="mt-3 text-sm">
              Tidak ada barang ditemukan
            </p>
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
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold">
                          {product.name}
                        </p>

                        <p className="text-xs text-slate-400">
                          {product.sku}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        {product.category.name}
                      </td>

                      <td className="px-4 py-4 font-medium">
                        {rupiah(product.costPrice)}
                      </td>

                      <td className="px-4 py-4">
                        {rupiah(product.sellingPrice)}
                      </td>

                      <td className="px-4 py-4 font-medium text-orange-600">
                        {rupiah(product.shopeePrice)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                            product.stock === 0
                              ? "bg-red-100 text-red-600"
                              : product.stock <= product.minimumStock
                              ? "bg-orange-100 text-orange-600"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {product.stock} {product.baseUnit.name}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className={
                          Number(product.sellingPrice) >= Number(product.costPrice)
                            ? "font-semibold text-green-600"
                            : "font-semibold text-red-600"
                        }>
                          {rupiah(
                            Number(product.sellingPrice) -
                              Number(product.costPrice)
                          )}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <Link
                            href={`/products/${product.id}/units`}
                            title="Kelola Satuan"
                            aria-label={`Kelola satuan ${product.name}`}
                            className="rounded-lg bg-green-50 p-2 text-green-600 hover:bg-green-100"
                          >
                            <Boxes size={17} />
                          </Link>
                          <button
                            onClick={() =>
                              openEditModal(product)
                            }
                            title="Edit barang"
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() =>
                              handleDelete(product)
                            }
                            disabled={deleting === product.id}
                            title="Nonaktifkan barang"
                            className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-50"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* TAMPILAN HP */}

            <div className="divide-y divide-slate-200 lg:hidden">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="space-y-4 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">
                        {product.name}
                      </h3>

                      <p className="text-xs text-slate-500">
                        {product.sku} · {product.category.name}
                      </p>
                    </div>

                    <span
                      className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                        product.stock === 0
                          ? "bg-red-100 text-red-600"
                          : product.stock <= product.minimumStock
                          ? "bg-orange-100 text-orange-600"
                          : "bg-green-100 text-green-700"
                      }`}
                    >
                      {product.stock} {product.baseUnit.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        Harga Modal
                      </p>
                      <p className="font-bold">
                        {rupiah(product.costPrice)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Harga Toko
                      </p>
                      <p className="font-bold text-blue-600">
                        {rupiah(product.sellingPrice)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Harga Shopee
                      </p>
                      <p className="font-bold text-orange-600">
                        {rupiah(product.shopeePrice)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Laba Offline / Satuan
                      </p>
                      <p className={
                        Number(product.sellingPrice) >= Number(product.costPrice)
                          ? "font-bold text-green-600"
                          : "font-bold text-red-600"
                      }>
                        {rupiah(
                          Number(product.sellingPrice) -
                            Number(product.costPrice)
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/products/${product.id}/units`}
                      className="col-span-2 flex items-center justify-center gap-2 rounded-lg bg-green-50 py-2.5 text-sm font-medium text-green-600 hover:bg-green-100"
                    >
                      <Boxes size={16} />
                      Kelola Satuan
                    </Link>
                    <button
                      onClick={() => openEditModal(product)}
                      className="flex items-center justify-center gap-2 rounded-lg bg-blue-50 py-2.5 text-sm font-medium text-blue-600"
                    >
                      <Pencil size={16} />
                      Edit
                    </button>

                    <button
                      onClick={() => handleDelete(product)}
                      disabled={deleting === product.id}
                      className="flex items-center justify-center gap-2 rounded-lg bg-red-50 py-2.5 text-sm font-medium text-red-600 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                      Nonaktifkan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="border-t border-slate-200 p-4 text-sm text-slate-500">
          Menampilkan {filteredProducts.length} dari{" "}
          {products.length} barang
        </div>
      </div>

      {/* MODAL TAMBAH DAN EDIT */}

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="max-h-[95dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-5">
              <h2
                id="product-modal-title"
                className="text-xl font-bold"
              >
                {editingId ? "Edit Barang" : "Tambah Barang"}
              </h2>

              <button
                onClick={() => setShowModal(false)}
                disabled={saving}
                aria-label="Tutup form"
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={23} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-5 p-5"
            >
              {formError && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Nama Barang
                </label>

                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    updateForm("name", e.target.value)
                  }
                  placeholder="Contoh: Pulpen Faster C6"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    SKU
                  </label>

                  <input
                    required
                    value={form.sku}
                    onChange={(e) =>
                      updateForm("sku", e.target.value)
                    }
                    placeholder="PLP-001"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Barcode
                  </label>

                  <input
                    value={form.barcode}
                    onChange={(e) =>
                      updateForm("barcode", e.target.value)
                    }
                    placeholder="Opsional"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Kategori
                  </label>

                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) =>
                      updateForm("categoryId", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">Pilih Kategori</option>

                    {categories.map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Satuan Dasar
                  </label>

                  <select
                    required
                    disabled={editingId !== null}
                    value={form.baseUnitId}
                    onChange={(e) =>
                      updateForm("baseUnitId", e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">Pilih Satuan</option>

                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* HARGA */}

              <div className="space-y-4 rounded-xl border border-slate-200 p-4">
                <h3 className="flex items-center gap-2 font-bold">
                  <Wallet size={20} />
                  Informasi Harga
                </h3>

                <p className="text-xs text-slate-500">
                  Masukkan harga per satuan dasar barang.
                </p>

                {[
                  ["costPrice", "Harga Modal (Rp)"],
                  ["sellingPrice", "Harga Jual Toko (Rp)"],
                  ["shopeePrice", "Harga Jual Shopee (Rp)"],
                ].map(([field, label]) => (
                  <div key={field}>
                    <label className="mb-2 block text-sm font-semibold">
                      {label}
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={
                        form[field as keyof typeof initialForm]
                      }
                      onChange={(e) =>
                        updateForm(
                          field as keyof typeof initialForm,
                          e.target.value
                        )
                      }
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>
                ))}

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-green-50 p-3">
                    <p className="text-xs text-green-700">
                      Laba Offline / Satuan
                    </p>

                    <p className={`mt-1 font-bold ${
                      offlineProfit >= 0
                        ? "text-green-700"
                        : "text-red-600"
                    }`}>
                      {rupiah(offlineProfit)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-orange-50 p-3">
                    <p className="flex items-center gap-1 text-xs text-orange-700">
                      <ShoppingBag size={14} />
                      Laba Shopee Kotor
                    </p>

                    <p className={`mt-1 font-bold ${
                      shopeeProfit >= 0
                        ? "text-orange-700"
                        : "text-red-600"
                    }`}>
                      {rupiah(shopeeProfit)}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  Laba Shopee belum dikurangi biaya admin,
                  layanan, dan diskon penjual.
                </p>
              </div>

              {/* STOK */}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    {editingId ? "Stok Saat Ini" : "Stok Awal"}
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    disabled={editingId !== null}
                    value={form.stock}
                    onChange={(e) =>
                      updateForm("stock", e.target.value)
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
                    onChange={(e) =>
                      updateForm("minimumStock", e.target.value)
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-blue-50 p-4">
                <p className="text-sm text-blue-700">
                  Total Nilai Modal Persediaan
                </p>

                <h3 className="mt-1 text-2xl font-bold text-blue-700">
                  {rupiah(
                    Number(form.costPrice) *
                      Number(form.stock)
                  )}
                </h3>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Deskripsi Barang
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    updateForm("description", e.target.value)
                  }
                  placeholder="Catatan tambahan..."
                  className={inputClass}
                />
              </div>

              <div className="flex gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                  className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-semibold hover:bg-slate-50"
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
