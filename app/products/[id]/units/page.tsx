
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import { useParams } from "next/navigation";
import Link from "next/link";

import {
  ArrowLeft,
  Package,
  Plus,
  Pencil,
  Save,
} from "lucide-react";

type Unit = {
  id: number;
  name: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  stock: number;
  baseUnitId: number;
  baseUnit: Unit;
  costPrice: string | number;
  sellingPrice: string | number;
  shopeePrice: string | number;
};

type ProductUnit = {
  id: number;
  unitId: number;
  unit: Unit;
  conversion: number;
  sellingPrice: string | number;
  shopeePrice: string | number;
  barcode: string | null;
};

const initialForm = {
  unitId: "",
  conversion: "",
  sellingPrice: "",
  shopeePrice: "",
  barcode: "",
};

function rupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 2,
  }).format(value);
}

export default function ProductUnitsPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [product, setProduct] =
    useState<Product | null>(null);

  const [units, setUnits] = useState<Unit[]>([]);

  const [productUnits, setProductUnits] =
    useState<ProductUnit[]>([]);

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const responses = await Promise.all([
          fetch(`/api/products/${id}`, {
            cache: "no-store",
            signal,
          }),

          fetch("/api/units", {
            cache: "no-store",
            signal,
          }),

          fetch(`/api/products/${id}/units`, {
            cache: "no-store",
            signal,
          }),
        ]);

        if (responses.some((r) => !r.ok)) {
          throw new Error("Gagal mengambil data barang");
        }

        const [productData, unitData, conversionData] =
          await Promise.all(
            responses.map((r) => r.json())
          );

        if (signal?.aborted) return;

        setProduct(productData.data ?? productData);
        setUnits(unitData);
        setProductUnits(conversionData);
      } catch (err) {
        if (signal?.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil data"
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    void loadData(controller.signal);
  }, 0);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}, [loadData]);

  function editUnit(item: ProductUnit) {
    setEditing(true);
    setError("");
    setSuccess("");

    setForm({
      unitId: String(item.unitId),
      conversion: String(item.conversion),
      sellingPrice: String(item.sellingPrice),
      shopeePrice: String(item.shopeePrice),
      barcode: item.barcode ?? "",
    });
  }

  function resetForm() {
    setEditing(false);
    setForm(initialForm);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/products/${id}/units`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            unitId: Number(form.unitId),
            conversion: Number(form.conversion),
            sellingPrice: Number(form.sellingPrice),
            shopeePrice: Number(form.shopeePrice),
            barcode: form.barcode.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      setSuccess(data.message);
      resetForm();

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan satuan"
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500";

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500">
        Memuat data barang...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">
          {error || "Barang tidak ditemukan"}
        </p>

        <Link
          href="/products"
          className="text-blue-600"
        >
          Kembali ke Data Barang
        </Link>
      </div>
    );
  }

  const estimatedCost =
    Number(product.costPrice) *
    Number(form.conversion || 0);

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <Link
        href="/products"
        className="inline-flex items-center gap-2 text-slate-600 hover:text-blue-600"
      >
        <ArrowLeft size={20} />
        Kembali ke Data Barang
      </Link>

      <div>
        <h1 className="text-3xl font-bold">
          Kelola Satuan
        </h1>

        <p className="mt-1 text-slate-500">
          Atur konversi dan harga setiap satuan barang.
        </p>
      </div>

      {/* INFORMASI BARANG */}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-blue-100 p-4 text-blue-600">
            <Package size={30} />
          </div>

          <div>
            <h2 className="text-xl font-bold">
              {product.name}
            </h2>

            <p className="text-sm text-slate-500">
              SKU: {product.sku}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">
              Stok tersedia
            </p>

            <h3 className="text-xl font-bold">
              {product.stock} {product.baseUnit.name}
            </h3>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">
              Harga modal dasar
            </p>

            <h3 className="text-xl font-bold">
              {rupiah(Number(product.costPrice))}
            </h3>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">
              Satuan dasar
            </p>

            <h3 className="text-xl font-bold">
              {product.baseUnit.name}
            </h3>
          </div>

        </div>
      </div>

      {/* NOTIFIKASI */}

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-red-600">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl bg-green-50 p-4 text-green-700">
          {success}
        </div>
      )}

      {/* TABEL SATUAN */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b p-5">
          <h2 className="text-lg font-bold">
            Daftar Satuan Barang
          </h2>
        </div>

        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-slate-50">
              <tr>
                <th className="p-4">Satuan</th>
                <th className="p-4">Isi</th>
                <th className="p-4">Harga Modal</th>
                <th className="p-4">Harga Toko</th>
                <th className="p-4">Harga Shopee</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>

            <tbody>

              <tr className="border-t">
                <td className="p-4 font-semibold">
                  {product.baseUnit.name}

                  <span className="ml-2 rounded bg-blue-100 px-2 py-1 text-xs text-blue-600">
                    Dasar
                  </span>
                </td>

                <td className="p-4">1</td>

                <td className="p-4">
                  {rupiah(Number(product.costPrice))}
                </td>

                <td className="p-4">
                  {rupiah(Number(product.sellingPrice))}
                </td>

                <td className="p-4">
                  {rupiah(Number(product.shopeePrice))}
                </td>

                <td className="p-4 text-slate-400">
                  Edit di Data Barang
                </td>
              </tr>

              {productUnits.map((item) => (
                <tr
                  key={item.id}
                  className="border-t hover:bg-slate-50"
                >

                  <td className="p-4 font-semibold">
                    {item.unit.name}
                  </td>

                  <td className="p-4">
                    {item.conversion} {product.baseUnit.name}
                  </td>

                  <td className="p-4">
                    {rupiah(
                      Number(product.costPrice) *
                      item.conversion
                    )}
                  </td>

                  <td className="p-4">
                    {rupiah(Number(item.sellingPrice))}
                  </td>

                  <td className="p-4">
                    {rupiah(Number(item.shopeePrice))}
                  </td>

                  <td className="p-4">
                    <button
                      onClick={() => editUnit(item)}
                      className="rounded-lg bg-blue-50 p-2 text-blue-600"
                      title="Edit satuan"
                    >
                      <Pencil size={18} />
                    </button>
                  </td>

                </tr>
              ))}

            </tbody>
          </table>

        </div>
      </div>

      {/* FORM TAMBAH SATUAN */}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >

        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Plus size={22} />
          {editing ? "Edit Satuan" : "Tambah Satuan"}
        </h2>

        <div className="grid gap-5 md:grid-cols-2">

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Satuan
            </label>

            <select
              required
              disabled={editing}
              value={form.unitId}
              onChange={(e) =>
                setForm({
                  ...form,
                  unitId: e.target.value,
                })
              }
              className={inputClass}
            >
              <option value="">Pilih satuan</option>

              {units
                .filter(
                  (u) =>
                    u.id !== product.baseUnitId &&
                    (
                      String(u.id) === form.unitId ||
                      !productUnits.some(
                        (p) => p.unitId === u.id
                      )
                    )
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Jumlah Isi ({product.baseUnit.name})
            </label>

            <input
              type="number"
              min="1"
              step="1"
              required
              value={form.conversion}
              onChange={(e) =>
                setForm({
                  ...form,
                  conversion: e.target.value,
                })
              }
              placeholder="Contoh: 12"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Harga Modal Otomatis
            </label>

            <div className="rounded-xl bg-slate-100 px-4 py-3 font-semibold">
              {rupiah(estimatedCost)}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Harga Jual Toko
            </label>

            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.sellingPrice}
              onChange={(e) =>
                setForm({
                  ...form,
                  sellingPrice: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Harga Jual Shopee
            </label>

            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.shopeePrice}
              onChange={(e) =>
                setForm({
                  ...form,
                  shopeePrice: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              Barcode (Opsional)
            </label>

            <input
              value={form.barcode}
              onChange={(e) =>
                setForm({
                  ...form,
                  barcode: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

        </div>

        {/* PERKIRAAN LABA KOTOR */}

        <div className="grid gap-4 sm:grid-cols-2">

          <div className="rounded-xl bg-green-50 p-4">
            <p className="text-sm text-green-700">
              Laba Kotor Toko
            </p>

            <h3 className="text-xl font-bold text-green-700">
              {rupiah(
                Number(form.sellingPrice || 0) -
                estimatedCost
              )}
            </h3>
          </div>

          <div className="rounded-xl bg-orange-50 p-4">
            <p className="text-sm text-orange-700">
              Laba Kotor Shopee
            </p>

            <h3 className="text-xl font-bold text-orange-700">
              {rupiah(
                Number(form.shopeePrice || 0) -
                estimatedCost
              )}
            </h3>

            <p className="mt-1 text-xs text-orange-600">
              Belum dipotong biaya admin Shopee.
            </p>
          </div>

        </div>

        <div className="flex flex-wrap gap-3">

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save size={18} />

            {saving
              ? "Menyimpan..."
              : "Simpan Satuan"}
          </button>

          {editing && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="rounded-xl border px-6 py-3"
            >
              Batal Edit
            </button>
          )}

        </div>

      </form>

    </div>
  );
}
