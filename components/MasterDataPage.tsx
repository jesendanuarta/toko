
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Package,
  LoaderCircle,
} from "lucide-react";

type Item = {
  id: number;
  name: string;
};

type Props = {
  title: string;
  description: string;
  endpoint: string;
};

export default function MasterDataPage({
  title,
  description,
  endpoint,
}: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");

  const [editingId, setEditingId] =
    useState<number | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] =
    useState<number | null>(null);

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch(endpoint, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      setItems(data);
    } catch {
      setError("Gagal mengambil data");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

 useEffect(() => {
  const timer = setTimeout(() => {
    void loadData();
  }, 0);

  return () => clearTimeout(timer);
}, [loadData]);
  const filteredItems = items.filter((item) =>
    item.name
      .toLowerCase()
      .includes(search.toLowerCase().trim())
  );

  function openAdd() {
    setName("");
    setEditingId(null);
    setFormError("");
    setShowModal(true);
  }

  function openEdit(item: Item) {
    setName(item.name);
    setEditingId(item.id);
    setFormError("");
    setShowModal(true);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setFormError("");
    setError("");
    setSuccess("");

    try {
      const url = editingId
        ? `${endpoint}/${editingId}`
        : endpoint;

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.message);
        return;
      }

      setSuccess(data.message);
      setShowModal(false);

      await loadData();
    } catch {
      setFormError("Gagal menyimpan data");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: Item) {
    if (!confirm(`Hapus "${item.name}"?`)) {
      return;
    }

    setError("");
    setSuccess("");
    setDeleting(item.id);

    try {
      const response = await fetch(
        `${endpoint}/${item.id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      setSuccess(data.message);
      await loadData();
    } catch {
      setError("Gagal menghapus data");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            {title}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {description}
          </p>
        </div>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
        >
          <Plus size={20} />
          Tambah {title}
        </button>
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

      {/* TOTAL DATA */}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-blue-100 p-4 text-blue-600">
            <Package size={28} />
          </div>

          <div>
            <p className="text-sm text-slate-500">
              Total {title}
            </p>

            <h2 className="text-3xl font-bold">
              {items.length}
            </h2>
          </div>
        </div>
      </div>

      {/* TABEL */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-4">
            <Search
              size={20}
              className="text-slate-400"
            />

            <input
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder={`Cari ${title.toLowerCase()}...`}
              className="w-full py-3 text-sm outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center gap-2 p-10 text-slate-500">
            <LoaderCircle className="animate-spin" />
            Memuat data...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            Tidak ada data ditemukan
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="w-16 p-4">No</th>
                <th className="p-4">Nama {title}</th>
                <th className="w-28 p-4">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {filteredItems.map((item, index) => (
                <tr
                  key={item.id}
                  className="border-t border-slate-100 hover:bg-slate-50"
                >
                  <td className="p-4">
                    {index + 1}
                  </td>

                  <td className="p-4 font-medium">
                    {item.name}
                  </td>

                  <td className="p-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => openEdit(item)}
                        title="Edit"
                        className="rounded-lg bg-blue-50 p-2 text-blue-600"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        onClick={() => handleDelete(item)}
                        disabled={deleting === item.id}
                        title="Hapus"
                        className="rounded-lg bg-red-50 p-2 text-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="border-t border-slate-200 p-4 text-sm text-slate-500">
          Menampilkan {filteredItems.length} dari{" "}
          {items.length} data
        </div>
      </div>

      {/* MODAL */}

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="master-title"
            className="w-full max-w-md rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <h2
                id="master-title"
                className="text-xl font-bold"
              >
                {editingId ? "Edit" : "Tambah"} {title}
              </h2>

              <button
                disabled={saving}
                onClick={() => setShowModal(false)}
                aria-label="Tutup"
              >
                <X size={24} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-4 p-5"
            >
              {formError && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="master-name"
                  className="mb-2 block text-sm font-semibold"
                >
                  Nama {title}
                </label>

                <input
                  id="master-name"
                  autoFocus
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value)
                  }
                  placeholder={`Masukkan nama ${title.toLowerCase()}`}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                  className="flex-1 rounded-xl border border-slate-300 py-3 font-semibold"
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-xl bg-blue-600 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
