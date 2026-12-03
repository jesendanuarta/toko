
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import {
  Truck,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Phone,
  Mail,
  MapPin,
  ShoppingCart,
  Building2,
  LoaderCircle,
} from "lucide-react";

type Supplier = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  _count: {
    purchases: number;
  };
};

const initialForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  // AMBIL DATA SUPPLIER

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/suppliers", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Gagal mengambil data supplier");
      }

      const data = await response.json();
      setSuppliers(data);

    } catch {
      setError("Gagal memuat data supplier");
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

  // PENCARIAN

  const filteredSuppliers = suppliers.filter((supplier) => {
    const keyword = search.toLowerCase().trim();

    return [
      supplier.name,
      supplier.phone || "",
      supplier.email || "",
      supplier.address || "",
    ].some((value) =>
      value.toLowerCase().includes(keyword)
    );
  });

  const totalPurchases = suppliers.reduce(
    (total, supplier) =>
      total + supplier._count.purchases,
    0
  );

  // TAMBAH SUPPLIER

  function openAddModal() {
    setEditingId(null);
    setForm(initialForm);
    setFormError("");
    setSuccess("");
    setShowModal(true);
  }

  // EDIT SUPPLIER

  function openEditModal(supplier: Supplier) {
    setEditingId(supplier.id);

    setForm({
      name: supplier.name,
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
    });

    setFormError("");
    setSuccess("");
    setShowModal(true);
  }

  // SIMPAN SUPPLIER

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setFormError("");
    setSuccess("");

    try {
      const url = editingId
        ? `/api/suppliers/${editingId}`
        : "/api/suppliers";

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(
          data.message || "Gagal menyimpan supplier"
        );
        return;
      }

      setSuccess(data.message);
      setShowModal(false);
      setForm(initialForm);

      await loadData();

    } catch {
      setFormError("Tidak dapat terhubung ke server");
    } finally {
      setSaving(false);
    }
  }

  // HAPUS SUPPLIER

  async function handleDelete(supplier: Supplier) {
    if (
      !confirm(
        `Hapus supplier "${supplier.name}"?`
      )
    ) {
      return;
    }

    setDeleting(supplier.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/suppliers/${supplier.id}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message || "Gagal menghapus supplier"
        );
        return;
      }

      setSuccess(data.message);

      await loadData();

    } catch {
      setError("Gagal menghapus supplier");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h1 className="text-2xl font-bold md:text-3xl">
            Data Supplier
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Kelola distributor dan pemasok barang toko.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={20} />
          Tambah Supplier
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

      <div className="grid grid-cols-2 gap-3">

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="mb-3 inline-flex rounded-xl bg-blue-100 p-3 text-blue-600">
            <Truck size={25} />
          </div>

          <p className="text-sm text-slate-500">
            Total Supplier
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            {suppliers.length}
          </h2>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="mb-3 inline-flex rounded-xl bg-green-100 p-3 text-green-600">
            <ShoppingCart size={25} />
          </div>

          <p className="text-sm text-slate-500">
            Transaksi Pembelian
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            {totalPurchases}
          </h2>

        </div>

      </div>

      {/* PENCARIAN */}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

        <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-4">

          <Search
            size={20}
            className="text-slate-400"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, telepon, atau alamat..."
            className="w-full py-3 text-sm outline-none"
          />

        </div>

      </div>

      {/* DAFTAR SUPPLIER */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        {loading ? (

          <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">
            <LoaderCircle className="animate-spin" />
            Memuat supplier...
          </div>

        ) : filteredSuppliers.length === 0 ? (

          <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">

            <Truck size={50} />

            <p className="mt-3 text-sm">
              Tidak ada supplier ditemukan
            </p>

          </div>

        ) : (

          <>

            {/* TABEL KOMPUTER */}

            <div className="hidden overflow-x-auto lg:block">

              <table className="w-full text-left text-sm">

                <thead className="bg-slate-50 text-slate-600">

                  <tr>
                    <th className="p-4">Nama Supplier</th>
                    <th className="p-4">Telepon</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Alamat</th>
                    <th className="p-4">Pembelian</th>
                    <th className="p-4">Aksi</th>
                  </tr>

                </thead>

                <tbody>

                  {filteredSuppliers.map((supplier) => (

                    <tr
                      key={supplier.id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >

                      <td className="p-4">

                        <div className="flex items-center gap-3">

                          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                            <Building2 size={20} />
                          </div>

                          <span className="font-semibold">
                            {supplier.name}
                          </span>

                        </div>

                      </td>

                      <td className="p-4">
                        {supplier.phone || "-"}
                      </td>

                      <td className="p-4">
                        {supplier.email || "-"}
                      </td>

                      <td className="max-w-xs break-words p-4">
                        {supplier.address || "-"}
                      </td>

                      <td className="p-4">

                        <span className="rounded-lg bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                          {supplier._count.purchases} transaksi
                        </span>

                      </td>

                      <td className="p-4">

                        <div className="flex gap-2">

                          <button
                            onClick={() =>
                              openEditModal(supplier)
                            }
                            title="Edit supplier"
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                          >
                            <Pencil size={18} />
                          </button>

                          <button
                            onClick={() =>
                              handleDelete(supplier)
                            }
                            disabled={
                              deleting === supplier.id ||
                              supplier._count.purchases > 0
                            }
                            title="Hapus supplier"
                            className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-40"
                          >
                            <Trash2 size={18} />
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

              {filteredSuppliers.map((supplier) => (

                <div
                  key={supplier.id}
                  className="space-y-4 p-4"
                >

                  <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                      <Building2 size={24} />
                    </div>

                    <div className="min-w-0">

                      <h3 className="break-words font-bold">
                        {supplier.name}
                      </h3>

                      <p className="text-xs text-slate-500">
                        {supplier._count.purchases} transaksi pembelian
                      </p>

                    </div>

                  </div>

                  <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">

                    <div className="flex items-center gap-3">
                      <Phone size={16} className="shrink-0 text-slate-400" />
                      {supplier.phone || "-"}
                    </div>

                    <div className="flex items-center gap-3">
                      <Mail size={16} className="shrink-0 text-slate-400" />

                      <span className="break-all">
                        {supplier.email || "-"}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <MapPin size={16} className="shrink-0 text-slate-400" />

                      <span className="break-words">
                        {supplier.address || "-"}
                      </span>
                    </div>

                  </div>

                  <div className="grid grid-cols-2 gap-2">

                    <button
                      onClick={() =>
                        openEditModal(supplier)
                      }
                      className="flex items-center justify-center gap-2 rounded-lg bg-blue-50 py-3 text-sm font-semibold text-blue-600"
                    >
                      <Pencil size={16} />
                      Edit
                    </button>

                    <button
                      onClick={() =>
                        handleDelete(supplier)
                      }
                      disabled={
                        deleting === supplier.id ||
                        supplier._count.purchases > 0
                      }
                      className="flex items-center justify-center gap-2 rounded-lg bg-red-50 py-3 text-sm font-semibold text-red-600 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                      Hapus
                    </button>

                  </div>

                </div>

              ))}

            </div>

          </>

        )}

        <div className="border-t border-slate-200 p-4 text-sm text-slate-500">
          Menampilkan {filteredSuppliers.length} dari{" "}
          {suppliers.length} supplier
        </div>

      </div>

      {/* MODAL TAMBAH DAN EDIT */}

      {showModal && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-modal-title"
            className="max-h-[95dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-5">

              <h2
                id="supplier-modal-title"
                className="text-xl font-bold"
              >
                {editingId
                  ? "Edit Supplier"
                  : "Tambah Supplier"}
              </h2>

              <button
                onClick={() => setShowModal(false)}
                disabled={saving}
                aria-label="Tutup"
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-5 p-5"
            >

              {formError && (
                <div className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </div>
              )}

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Nama Supplier
                </label>

                <input
                  required
                  maxLength={150}
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                    })
                  }
                  placeholder="Contoh: Distributor Joyko"
                  className={inputClass}
                />

              </div>

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Telepon / WhatsApp
                </label>

                <input
                  type="tel"
                  maxLength={30}
                  value={form.phone}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      phone: e.target.value,
                    })
                  }
                  placeholder="08xxxxxxxxxx"
                  className={inputClass}
                />

              </div>

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Email
                </label>

                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      email: e.target.value,
                    })
                  }
                  placeholder="Opsional"
                  className={inputClass}
                />

              </div>

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Alamat
                </label>

                <textarea
                  rows={4}
                  maxLength={500}
                  value={form.address}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      address: e.target.value,
                    })
                  }
                  placeholder="Alamat lengkap supplier..."
                  className={inputClass}
                />

              </div>

              <div className="flex gap-3 border-t pt-5">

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
                    "Simpan Supplier"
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
