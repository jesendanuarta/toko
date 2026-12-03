
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import {
  ShoppingCart,
  Package,
  Plus,
  Search,
  Trash2,
  X,
  Wallet,
  Receipt,
  Eye,
  Save,
  LoaderCircle,
  ArrowLeft,
} from "lucide-react";

type Supplier = {
  id: number;
  name: string;
};

type Unit = {
  id: number;
  name: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  stock: number;
  costPrice: string | number;
  baseUnitId: number;
  baseUnit: Unit;
};

type ProductUnit = {
  unitId: number;
  conversion: number;
  unit: Unit;
};

type UnitOption = {
  id: number;
  name: string;
  conversion: number;
};

type CartItem = {
  key: string;
  productId: number;
  unitId: number;
  quantity: string;
  price: string;
  units: UnitOption[];
};

type PurchaseItem = {
  id: number;
  productId: number;
  unitName: string;
  quantity: number;
  conversion: number;
  baseQuantity: number;
  price: string | number;
  subtotal: string | number;

  product: {
    id: number;
    name: string;
    sku: string;
  };
};

type Purchase = {
  id: number;
  invoiceNumber: string;
  totalAmount: string | number;
  notes: string | null;
  createdAt: string;

  supplier: Supplier;

  user: {
    id: number;
    name: string;
  };

  items: PurchaseItem[];
};

function rupiah(value: string | number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function PurchasesPage() {
  const [purchases, setPurchases] =
    useState<Purchase[]>([]);

  const [suppliers, setSuppliers] =
    useState<Supplier[]>([]);

  const [products, setProducts] =
    useState<Product[]>([]);

  const [cart, setCart] =
    useState<CartItem[]>([]);

  const [supplierId, setSupplierId] =
    useState("");

  const [notes, setNotes] = useState("");

  const [search, setSearch] = useState("");

  const [productSearch, setProductSearch] =
    useState("");

  const [showForm, setShowForm] =
    useState(false);

  const [selectedPurchase, setSelectedPurchase] =
    useState<Purchase | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [adding, setAdding] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] = useState("");

  const [formError, setFormError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // AMBIL DATA

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const responses = await Promise.all([
        fetch("/api/purchases", {
          cache: "no-store",
        }),

        fetch("/api/suppliers", {
          cache: "no-store",
        }),

        fetch("/api/products", {
          cache: "no-store",
        }),
      ]);

      if (responses.some((r) => !r.ok)) {
        throw new Error(
          "Gagal mengambil data pembelian"
        );
      }

      const [
        purchaseData,
        supplierData,
        productData,
      ] = await Promise.all(
        responses.map((r) => r.json())
      );

      setPurchases(purchaseData);
      setSuppliers(supplierData);
      setProducts(productData);

    } catch {
      setError("Gagal memuat data pembelian");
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

  // PENCARIAN RIWAYAT

  const filteredPurchases = purchases.filter(
    (purchase) => {
      const keyword = search.toLowerCase().trim();

      return (
        purchase.invoiceNumber
          .toLowerCase()
          .includes(keyword) ||

        purchase.supplier.name
          .toLowerCase()
          .includes(keyword)
      );
    }
  );

  // PENCARIAN BARANG

  const filteredProducts = products.filter(
    (product) => {
      const keyword =
        productSearch.toLowerCase().trim();

      return (
        product.name.toLowerCase().includes(keyword) ||
        product.sku.toLowerCase().includes(keyword)
      );
    }
  );

  // STATISTIK

  const totalPurchases = purchases.reduce(
    (total, purchase) =>
      total + Number(purchase.totalAmount),
    0
  );

  const totalIncoming = purchases.reduce(
    (total, purchase) =>
      total +
      purchase.items.reduce(
        (sum, item) => sum + item.baseQuantity,
        0
      ),
    0
  );

  const cartTotal = cart.reduce(
    (total, item) =>
      total +
      Math.round(Number(item.price) * 100) *
      Number(item.quantity),
    0
  ) / 100;

  // BUKA FORM PEMBELIAN

  function openPurchaseForm() {
    setCart([]);
    setSupplierId("");
    setNotes("");
    setProductSearch("");
    setFormError("");
    setSuccess("");
    setShowForm(true);
  }

  function closePurchaseForm() {
    if (saving || adding) return;

    if (
      cart.length > 0 &&
      !confirm("Batalkan pembelian ini?")
    ) {
      return;
    }

    setShowForm(false);
    setCart([]);
    setFormError("");
  }

  // TAMBAH BARANG KE KERANJANG

  async function addProduct(product: Product) {
    if (adding || saving) return;

    setAdding(true);
    setFormError("");

    try {
      const response = await fetch(
        `/api/products/${product.id}/units`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error(
          "Gagal mengambil satuan barang"
        );
      }

      const data: ProductUnit[] =
        await response.json();

      const units: UnitOption[] = [
        {
          id: product.baseUnitId,
          name: product.baseUnit.name,
          conversion: 1,
        },

        ...data.map((item) => ({
          id: item.unitId,
          name: item.unit.name,
          conversion: item.conversion,
        })),
      ];

      setCart((previous) => [
        ...previous,

        {
          key: crypto.randomUUID(),
          productId: product.id,
          unitId: product.baseUnitId,
          quantity: "1",
          price: String(product.costPrice),
          units,
        },
      ]);

      setProductSearch("");

    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal menambahkan barang"
      );
    } finally {
      setAdding(false);
    }
  }

  // UPDATE JUMLAH DAN HARGA

  function updateItem(
    key: string,
    field: "quantity" | "price",
    value: string
  ) {
    setCart((previous) =>
      previous.map((item) =>
        item.key === key
          ? { ...item, [field]: value }
          : item
      )
    );
  }

  // GANTI SATUAN

  function changeUnit(
    key: string,
    unitId: number
  ) {
    setCart((previous) =>
      previous.map((item) => {
        if (item.key !== key) return item;

        const product = products.find(
          (p) => p.id === item.productId
        );

        const unit = item.units.find(
          (u) => u.id === unitId
        );

        if (!product || !unit) return item;

        return {
          ...item,
          unitId,

          price: String(
            Math.round(
              Number(product.costPrice) *
              unit.conversion *
              100
            ) / 100
          ),
        };
      })
    );
  }

  // HAPUS BARANG DARI KERANJANG

  function removeItem(key: string) {
    setCart((previous) =>
      previous.filter(
        (item) => item.key !== key
      )
    );
  }

  // SIMPAN PEMBELIAN

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving || adding) return;

    setFormError("");

    if (!supplierId) {
      setFormError(
        "Silakan pilih supplier terlebih dahulu"
      );
      return;
    }

    if (cart.length === 0) {
      setFormError(
        "Minimal satu barang harus ditambahkan"
      );
      return;
    }

    const invalidItem = cart.some(
      (item) =>
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        item.price.trim() === "" ||
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) < 0
    );

    if (invalidItem) {
      setFormError(
        "Jumlah atau harga barang tidak valid"
      );
      return;
    }

    if (
      !confirm(
        `Simpan pembelian sebesar ${rupiah(cartTotal)}? Stok akan bertambah otomatis.`
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        "/api/purchases",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            supplierId: Number(supplierId),
            notes,

            items: cart.map((item) => ({
              productId: item.productId,
              unitId: item.unitId,
              quantity: Number(item.quantity),
              price: Number(item.price),
            })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
          "Gagal menyimpan pembelian"
        );
      }

      setSuccess(data.message);
      setCart([]);
      setSupplierId("");
      setNotes("");
      setShowForm(false);

      await loadData();

    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Periksa riwayat pembelian sebelum mencoba lagi."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h1 className="text-2xl font-bold md:text-3xl">
            Pembelian
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Kelola pembelian dan barang masuk.
          </p>
        </div>

        {!showForm && (
          <button
            onClick={openPurchaseForm}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus size={20} />
            Pembelian Baru
          </button>
        )}

      </div>

      {/* NOTIFIKASI */}

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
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
        <div className="rounded-xl bg-green-50 p-4 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* STATISTIK */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">

        {[
          {
            label: "Total Pembelian",
            value: rupiah(totalPurchases),
            icon: Wallet,
            color: "bg-blue-100 text-blue-600",
          },

          {
            label: "Jumlah Transaksi",
            value: purchases.length,
            icon: Receipt,
            color: "bg-purple-100 text-purple-600",
          },

          {
            label: "Total Barang Masuk",
            value: totalIncoming,
            icon: Package,
            color: "bg-green-100 text-green-600",
          },
        ].map((stat) => {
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

              <h2 className="mt-2 break-words text-lg font-bold md:text-xl">
                {stat.value}
              </h2>

            </div>
          );
        })}

      </div>

      {/* FORM PEMBELIAN */}

      {showForm && (

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6"
        >

          <div className="flex items-center justify-between">

            <h2 className="text-xl font-bold">
              Pembelian Baru
            </h2>

            <button
              type="button"
              onClick={closePurchaseForm}
              disabled={saving || adding}
              className="flex items-center gap-2 text-sm text-slate-500"
            >
              <ArrowLeft size={18} />
              Kembali
            </button>

          </div>

          {formError && (
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
              {formError}
            </div>
          )}

          <fieldset
            disabled={saving}
            className="space-y-5"
          >

            {/* SUPPLIER */}

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Supplier
              </label>

              <select
                required
                value={supplierId}
                onChange={(e) =>
                  setSupplierId(e.target.value)
                }
                className={inputClass}
              >

                <option value="">
                  Pilih Supplier
                </option>

                {suppliers.map((supplier) => (
                  <option
                    key={supplier.id}
                    value={supplier.id}
                  >
                    {supplier.name}
                  </option>
                ))}

              </select>

              {suppliers.length === 0 && (
                <p className="mt-2 text-xs text-orange-600">
                  Tambahkan supplier terlebih dahulu
                  melalui menu Supplier.
                </p>
              )}

            </div>

            {/* CARI BARANG */}

            <div className="rounded-xl border border-slate-200 p-4">

              <label className="mb-3 block font-semibold">
                Cari Barang
              </label>

              <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-3">

                <Search
                  size={20}
                  className="text-slate-400"
                />

                <input
                  value={productSearch}
                  onChange={(e) =>
                    setProductSearch(e.target.value)
                  }
                  placeholder="Cari nama barang atau SKU..."
                  className="w-full py-3 text-sm outline-none"
                />

              </div>

              <div className="mt-3 max-h-64 divide-y overflow-y-auto">

                {filteredProducts.length === 0 && (
                  <p className="p-4 text-center text-sm text-slate-400">
                    Barang tidak ditemukan
                  </p>
                )}

                {filteredProducts.slice(0, 30).map(
                  (product) => (

                    <button
                      key={product.id}
                      type="button"
                      disabled={adding || saving}
                      onClick={() =>
                        addProduct(product)
                      }
                      className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-blue-50 disabled:opacity-50"
                    >

                      <div>
                        <p className="text-sm font-semibold">
                          {product.name}
                        </p>

                        <p className="text-xs text-slate-500">
                          {product.sku} · Stok:{" "}
                          {product.stock}{" "}
                          {product.baseUnit.name}
                        </p>
                      </div>

                      <Plus
                        size={20}
                        className="text-blue-600"
                      />

                    </button>

                  )
                )}

              </div>

              {adding && (
                <p className="mt-2 flex items-center gap-2 text-sm text-blue-600">
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                  Mengambil satuan barang...
                </p>
              )}

            </div>

            {/* KERANJANG */}

            <div className="space-y-4">

              <h3 className="flex items-center gap-2 font-bold">
                <ShoppingCart size={20} />
                Daftar Barang Pembelian
              </h3>

              {cart.length === 0 && (
                <div className="rounded-xl border-2 border-dashed p-8 text-center text-sm text-slate-400">
                  Belum ada barang ditambahkan
                </div>
              )}

              {cart.map((item, index) => {
                const product = products.find(
                  (p) => p.id === item.productId
                );

                const selectedUnit = item.units.find(
                  (u) => u.id === item.unitId
                );

                const conversion =
                  selectedUnit?.conversion || 1;

                const baseQuantity =
                  Number(item.quantity) * conversion;

                const subtotal =
                  Math.round(Number(item.price) * 100) *
                  Number(item.quantity) / 100;

                return (
                  <div
                    key={item.key}
                    className="space-y-4 rounded-xl border border-slate-200 p-4"
                  >

                    <div className="flex items-start justify-between gap-3">

                      <div>
                        <p className="text-xs text-slate-400">
                          Barang {index + 1}
                        </p>

                        <h4 className="font-bold">
                          {product?.name}
                        </h4>

                        <p className="text-xs text-slate-500">
                          {product?.sku}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          removeItem(item.key)
                        }
                        className="rounded-lg bg-red-50 p-2 text-red-600"
                        title="Hapus barang"
                      >
                        <Trash2 size={18} />
                      </button>

                    </div>

                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">

                      {/* SATUAN */}

                      <div>
                        <label className="mb-2 block text-xs font-semibold">
                          Satuan
                        </label>

                        <select
                          value={item.unitId}
                          onChange={(e) =>
                            changeUnit(
                              item.key,
                              Number(e.target.value)
                            )
                          }
                          className={inputClass}
                        >

                          {item.units.map((unit) => (
                            <option
                              key={unit.id}
                              value={unit.id}
                            >
                              {unit.name}
                              {" ("}
                              {unit.conversion}
                              {" "}
                              {product?.baseUnit.name}
                              {")"}
                            </option>
                          ))}

                        </select>
                      </div>

                      {/* JUMLAH */}

                      <div>
                        <label className="mb-2 block text-xs font-semibold">
                          Jumlah
                        </label>

                        <input
                          type="number"
                          required
                          min="1"
                          max="1000000"
                          step="1"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(
                              item.key,
                              "quantity",
                              e.target.value
                            )
                          }
                          className={inputClass}
                        />
                      </div>

                      {/* HARGA BELI */}

                      <div className="col-span-2 md:col-span-1">

                        <label className="mb-2 block text-xs font-semibold">
                          Harga Beli / Satuan
                        </label>

                        <input
                          type="number"
                          required
                          min="0"
                          max="1000000000000"
                          step="0.01"
                          value={item.price}
                          onChange={(e) =>
                            updateItem(
                              item.key,
                              "price",
                              e.target.value
                            )
                          }
                          className={inputClass}
                        />

                      </div>

                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">

                      <div>
                        <p className="text-xs text-slate-500">
                          Stok Masuk
                        </p>

                        <p className="font-bold text-green-600">
                          +{baseQuantity}{" "}
                          {product?.baseUnit.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Subtotal
                        </p>

                        <p className="font-bold">
                          {rupiah(subtotal)}
                        </p>
                      </div>

                    </div>

                  </div>
                );
              })}

            </div>

            {/* CATATAN */}

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Catatan Pembelian
              </label>

              <textarea
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) =>
                  setNotes(e.target.value)
                }
                placeholder="Nomor nota supplier atau catatan lainnya..."
                className={inputClass}
              />
            </div>

          </fieldset>

          {/* TOTAL PEMBELIAN */}

          <div className="rounded-xl bg-blue-50 p-5">

            <p className="text-sm text-blue-700">
              Total Pembelian
            </p>

            <h3 className="mt-2 break-words text-3xl font-bold text-blue-700">
              {rupiah(cartTotal)}
            </h3>

            <p className="mt-2 text-xs text-blue-600">
              Stok dan harga modal rata-rata akan
              diperbarui setelah pembelian disimpan.
            </p>

          </div>

          <div className="flex gap-3">

            <button
              type="button"
              disabled={saving || adding}
              onClick={closePurchaseForm}
              className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-semibold"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={
                saving ||
                adding ||
                cart.length === 0
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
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
                <>
                  <Save size={18} />
                  Simpan Pembelian
                </>
              )}

            </button>

          </div>

        </form>

      )}

      {/* RIWAYAT PEMBELIAN */}

      {!showForm && (

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          <div className="space-y-4 border-b p-4 md:p-5">

            <h2 className="text-lg font-bold">
              Riwayat Pembelian
            </h2>

            <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-3">

              <Search
                size={20}
                className="text-slate-400"
              />

              <input
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Cari nota atau supplier..."
                className="w-full py-3 text-sm outline-none"
              />

            </div>

          </div>

          {loading ? (

            <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">
              <LoaderCircle className="animate-spin" />
              Memuat pembelian...
            </div>

          ) : filteredPurchases.length === 0 ? (

            <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">

              <ShoppingCart size={50} />

              <p className="mt-3 text-sm">
                Belum ada transaksi pembelian
              </p>

            </div>

          ) : (

            <>

              {/* TABEL DESKTOP */}

              <div className="hidden overflow-x-auto lg:block">

                <table className="w-full text-left text-sm">

                  <thead className="bg-slate-50">

                    <tr>
                      <th className="p-4">Nomor Nota</th>
                      <th className="p-4">Tanggal</th>
                      <th className="p-4">Supplier</th>
                      <th className="p-4">Barang</th>
                      <th className="p-4">Total</th>
                      <th className="p-4">Aksi</th>
                    </tr>

                  </thead>

                  <tbody>

                    {filteredPurchases.map(
                      (purchase) => (

                        <tr
                          key={purchase.id}
                          className="border-t hover:bg-slate-50"
                        >

                          <td className="max-w-xs break-all p-4 font-semibold">
                            {purchase.invoiceNumber}
                          </td>

                          <td className="p-4">
                            {formatDate(
                              purchase.createdAt
                            )}
                          </td>

                          <td className="p-4">
                            {purchase.supplier.name}
                          </td>

                          <td className="p-4">
                            {purchase.items.length} baris
                          </td>

                          <td className="p-4 font-semibold">
                            {rupiah(
                              purchase.totalAmount
                            )}
                          </td>

                          <td className="p-4">

                            <button
                              onClick={() =>
                                setSelectedPurchase(
                                  purchase
                                )
                              }
                              title="Lihat detail"
                              className="rounded-lg bg-blue-50 p-2 text-blue-600"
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

              {/* TAMPILAN HP */}

              <div className="divide-y lg:hidden">

                {filteredPurchases.map(
                  (purchase) => (

                    <div
                      key={purchase.id}
                      className="space-y-3 p-4"
                    >

                      <div className="flex items-start gap-3">

                        <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                          <Receipt size={24} />
                        </div>

                        <div className="min-w-0 flex-1">

                          <h3 className="break-words font-bold">
                            {purchase.supplier.name}
                          </h3>

                          <p className="break-all text-xs text-slate-500">
                            {purchase.invoiceNumber}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {formatDate(
                              purchase.createdAt
                            )}
                          </p>

                        </div>

                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">

                        <div>
                          <p className="text-xs text-slate-500">
                            Total Pembelian
                          </p>

                          <p className="font-bold">
                            {rupiah(
                              purchase.totalAmount
                            )}
                          </p>
                        </div>

                        <span className="text-sm text-slate-500">
                          {purchase.items.length} baris
                        </span>

                      </div>

                      <button
                        onClick={() =>
                          setSelectedPurchase(purchase)
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-50 py-3 text-sm font-semibold text-blue-600"
                      >
                        <Eye size={18} />
                        Lihat Detail
                      </button>

                    </div>

                  )
                )}

              </div>

            </>

          )}

        </div>

      )}

      {/* MODAL DETAIL NOTA */}

      {selectedPurchase && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-detail-title"
            className="max-h-[95dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">

              <h2
                id="purchase-detail-title"
                className="text-xl font-bold"
              >
                Detail Pembelian
              </h2>

              <button
                onClick={() =>
                  setSelectedPurchase(null)
                }
                aria-label="Tutup detail"
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-5 p-5">

              <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">

                <p className="break-all">
                  <strong>Nota:</strong>{" "}
                  {selectedPurchase.invoiceNumber}
                </p>

                <p>
                  <strong>Supplier:</strong>{" "}
                  {selectedPurchase.supplier.name}
                </p>

                <p>
                  <strong>Tanggal:</strong>{" "}
                  {formatDate(
                    selectedPurchase.createdAt
                  )}
                </p>

                <p>
                  <strong>Petugas:</strong>{" "}
                  {selectedPurchase.user.name}
                </p>

              </div>

              <h3 className="font-bold">
                Barang yang Dibeli
              </h3>

              {selectedPurchase.items.map(
                (item) => (

                  <div
                    key={item.id}
                    className="space-y-2 rounded-xl border p-4"
                  >

                    <h4 className="font-semibold">
                      {item.product.name}
                    </h4>

                    <p className="text-xs text-slate-500">
                      {item.product.sku}
                    </p>

                    <div className="grid grid-cols-2 gap-3 text-sm">

                      <div>
                        <p className="text-xs text-slate-500">
                          Jumlah
                        </p>

                        <p className="font-semibold">
                          {item.quantity} {item.unitName}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Harga Beli
                        </p>

                        <p className="font-semibold">
                          {rupiah(item.price)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Stok Masuk (Satuan Dasar)
                        </p>

                        <p className="font-semibold text-green-600">
                          +{item.baseQuantity}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Subtotal
                        </p>

                        <p className="font-semibold">
                          {rupiah(item.subtotal)}
                        </p>
                      </div>

                    </div>

                  </div>

                )
              )}

              {selectedPurchase.notes && (
                <div className="rounded-xl bg-slate-50 p-4 text-sm">

                  <p className="font-semibold">
                    Catatan
                  </p>

                  <p className="mt-1 whitespace-pre-wrap text-slate-600">
                    {selectedPurchase.notes}
                  </p>

                </div>
              )}

              <div className="rounded-xl bg-blue-50 p-5">

                <p className="text-sm text-blue-700">
                  Total Pembelian
                </p>

                <h3 className="mt-1 text-2xl font-bold text-blue-700">
                  {rupiah(
                    selectedPurchase.totalAmount
                  )}
                </h3>

              </div>

              <button
                onClick={() =>
                  setSelectedPurchase(null)
                }
                className="w-full rounded-xl bg-slate-800 py-3 font-semibold text-white"
              >
                Tutup
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
