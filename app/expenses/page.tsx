
"use client";

import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import {
  Wallet,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Receipt,
  CalendarDays,
  RefreshCw,
  LoaderCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Eye,
  Filter,
} from "lucide-react";

// =====================================
// KATEGORI DAN METODE PEMBAYARAN
// =====================================

const categories = [
  { value: "UTILITIES", label: "Listrik dan Air" },
  { value: "SALARY", label: "Gaji Karyawan" },
  { value: "RENT", label: "Sewa Toko" },
  { value: "TRANSPORT", label: "Transportasi" },
  { value: "PACKAGING", label: "Packing" },
  { value: "INTERNET", label: "Internet" },
  { value: "MAINTENANCE", label: "Perawatan" },
  { value: "TAX", label: "Pajak" },
  { value: "OTHER", label: "Lainnya" },
];

const paymentMethods = [
  { value: "CASH", label: "Tunai" },
  { value: "TRANSFER", label: "Transfer Bank" },
  { value: "QRIS", label: "QRIS" },
  { value: "OTHER", label: "Lainnya" },
];

// =====================================
// TYPE
// =====================================

type Expense = {
  id: number;
  title: string;
  category: string;
  amount: string;
  paymentMethod: string;
  expenseDate: string;
  reference: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: number;
    name: string;
  };
};

type ExpenseForm = {
  title: string;
  category: string;
  amount: string;
  paymentMethod: string;
  expenseDate: string;
  reference: string;
  notes: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type Summary = {
  totalExpenses: string;
  transactions: number;
};

type ExpenseResponse = {
  data: Expense[];
  summary: Summary;
  pagination: Pagination;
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

function getDateInput(value: Date | string) {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date(value));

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

function getToday() {
  return getDateInput(new Date());
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function getCategoryLabel(value: string) {
  return (
    categories.find(
      (category) => category.value === value
    )?.label || value
  );
}

function getPaymentLabel(value: string) {
  return (
    paymentMethods.find(
      (method) => method.value === value
    )?.label || value
  );
}

function createEmptyForm(): ExpenseForm {
  return {
    title: "",
    category: "OTHER",
    amount: "",
    paymentMethod: "CASH",
    expenseDate: getToday(),
    reference: "",
    notes: "",
  };
}

function getCategoryColor(category: string) {
  switch (category) {
    case "SALARY":
      return "bg-blue-100 text-blue-700";

    case "UTILITIES":
      return "bg-yellow-100 text-yellow-700";

    case "RENT":
      return "bg-purple-100 text-purple-700";

    case "TRANSPORT":
      return "bg-green-100 text-green-700";

    case "PACKAGING":
      return "bg-orange-100 text-orange-700";

    case "INTERNET":
      return "bg-cyan-100 text-cyan-700";

    case "MAINTENANCE":
      return "bg-indigo-100 text-indigo-700";

    case "TAX":
      return "bg-red-100 text-red-700";

    default:
      return "bg-slate-100 text-slate-700";
  }
}

// =====================================
// HALAMAN BIAYA OPERASIONAL
// =====================================

export default function ExpensesPage() {
  const [expenses, setExpenses] =
    useState<Expense[]>([]);

  const [summary, setSummary] =
    useState<Summary>({
      totalExpenses: "0",
      transactions: 0,
    });

  const [pagination, setPagination] =
    useState<Pagination>({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    });

  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");

  const [category, setCategory] =
    useState("ALL");

  const [startDate, setStartDate] =
    useState(() => `${getToday().slice(0, 7)}-01`);

  const [endDate, setEndDate] =
    useState(() => getToday());

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [deletingId, setDeletingId] =
    useState<number | null>(null);

  const [error, setError] =
    useState("");

  const [formError, setFormError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [forbidden, setForbidden] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [showModal, setShowModal] =
    useState(false);

  const [editingId, setEditingId] =
    useState<number | null>(null);

  const [detail, setDetail] =
    useState<Expense | null>(null);

  const [form, setForm] =
    useState<ExpenseForm>(createEmptyForm);

  // =====================================
  // AMBIL DATA
  // =====================================

  const loadExpenses = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError("");

      try {
        if (
          startDate &&
          endDate &&
          startDate > endDate
        ) {
          throw new Error(
            "Tanggal awal tidak boleh melebihi tanggal akhir"
          );
        }

        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
          search,
          category,
        });

        if (startDate) {
          params.set("startDate", startDate);
        }

        if (endDate) {
          params.set("endDate", endDate);
        }

        const response = await fetch(
          `/api/expenses?${params.toString()}`,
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
            "Gagal mengambil data pengeluaran"
          );
        }

        const data = result as ExpenseResponse;

        if (
          !Array.isArray(data.data) ||
          !data.summary ||
          !data.pagination
        ) {
          throw new Error(
            "Format response API tidak sesuai"
          );
        }

        setForbidden(false);

        const lastPage = Math.max(
          1,
          data.pagination.totalPages
        );

        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setExpenses(data.data);
        setSummary(data.summary);
        setPagination(data.pagination);

      } catch (err) {
        if (signal.aborted) return;

        setExpenses([]);

        setSummary({
          totalExpenses: "0",
          transactions: 0,
        });

        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil data pengeluaran"
        );

      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    },
    [
      page,
      search,
      category,
      startDate,
      endDate,
    ]
  );

  useEffect(() => {
    const controller =
      new AbortController();

    const timer = setTimeout(() => {
      void loadExpenses(controller.signal);
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadExpenses, refreshKey]);

  // =====================================
  // FILTER
  // =====================================

  function filterToday() {
    setStartDate(getToday());
    setEndDate(getToday());
    setPage(1);
  }

  function filterMonth() {
    setStartDate(
      `${getToday().slice(0, 7)}-01`
    );

    setEndDate(getToday());
    setPage(1);
  }

  function filterYear() {
    setStartDate(
      `${getToday().slice(0, 4)}-01-01`
    );

    setEndDate(getToday());
    setPage(1);
  }

  function resetFilter() {
    setSearch("");
    setCategory("ALL");
    setStartDate("");
    setEndDate("");
    setPage(1);
  }

  // =====================================
  // FORM
  // =====================================

  function updateForm(
    field: keyof ExpenseForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function openAddModal() {
    setEditingId(null);
    setForm(createEmptyForm());
    setFormError("");
    setSuccess("");
    setShowModal(true);
  }

  function openEditModal(expense: Expense) {
    setEditingId(expense.id);

    setForm({
      title: expense.title,
      category: expense.category,
      amount: String(expense.amount),
      paymentMethod: expense.paymentMethod,
      expenseDate: getDateInput(
        expense.expenseDate
      ),
      reference: expense.reference || "",
      notes: expense.notes || "",
    });

    setFormError("");
    setSuccess("");
    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;

    setShowModal(false);
    setEditingId(null);
    setFormError("");
  }

  // =====================================
  // SIMPAN PENGELUARAN
  // =====================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) return;

    setFormError("");
    setSuccess("");

    const amount = Number(form.amount);

    if (!form.title.trim()) {
      setFormError(
        "Nama pengeluaran wajib diisi"
      );
      return;
    }

    if (
      !Number.isFinite(amount) ||
      amount < 0.01 ||
      amount > 1000000000000
    ) {
      setFormError(
        "Nominal pengeluaran tidak valid"
      );
      return;
    }

    if (!form.expenseDate) {
      setFormError(
        "Tanggal pengeluaran wajib diisi"
      );
      return;
    }

    setSaving(true);

    try {
      const endpoint =
        editingId !== null
          ? `/api/expenses/${editingId}`
          : "/api/expenses";

      const response = await fetch(
        endpoint,
        {
          method:
            editingId !== null
              ? "PUT"
              : "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            title: form.title.trim(),
            category: form.category,
            amount,
            paymentMethod: form.paymentMethod,
            expenseDate: form.expenseDate,
            reference: form.reference.trim(),
            notes: form.notes.trim(),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ||
          "Gagal menyimpan pengeluaran"
        );
      }

      setSuccess(
        result.message ||
        "Pengeluaran berhasil disimpan"
      );

      setShowModal(false);
      setEditingId(null);
      setForm(createEmptyForm());
      setPage(1);

      setRefreshKey(
        (previous) => previous + 1
      );

    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan pengeluaran"
      );

    } finally {
      setSaving(false);
    }
  }

  // =====================================
  // HAPUS PENGELUARAN
  // =====================================

  async function handleDelete(
    expense: Expense
  ) {
    if (deletingId !== null) return;

    const confirmed = window.confirm(
      `Hapus pengeluaran "${expense.title}" sebesar ${rupiah(
        expense.amount
      )}?\n\nData yang dihapus tidak dapat dikembalikan.`
    );

    if (!confirmed) return;

    setDeletingId(expense.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/expenses/${expense.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ||
          "Gagal menghapus pengeluaran"
        );
      }

      setSuccess(
        result.message ||
        "Pengeluaran berhasil dihapus"
      );

      setDetail(null);

      setRefreshKey(
        (previous) => previous + 1
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menghapus pengeluaran"
      );

    } finally {
      setDeletingId(null);
    }
  }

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
          biaya operasional toko.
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

          <div className="rounded-2xl bg-red-100 p-3 text-red-600">
            <Wallet size={30} />
          </div>

          <div>

            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">
              Biaya Operasional
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Kelola seluruh pengeluaran toko.
            </p>

          </div>

        </div>

        <button
          onClick={openAddModal}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
        >
          <Plus size={20} />
          Tambah Pengeluaran
        </button>

      </div>

      {/* NOTIFIKASI */}

      {success && (
        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">

          <CheckCircle2
            size={20}
            className="shrink-0"
          />

          <p className="flex-1">
            {success}
          </p>

          <button
            onClick={() => setSuccess("")}
            aria-label="Tutup notifikasi"
          >
            <X size={18} />
          </button>

        </div>
      )}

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
            onClick={() =>
              setRefreshKey(
                (previous) => previous + 1
              )
            }
            className="font-semibold underline"
          >
            Coba Lagi
          </button>

        </div>
      )}

      {/* STATISTIK */}

      <div className="grid grid-cols-2 gap-3">

        <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-6">

          <div className="mb-4 inline-flex rounded-xl bg-red-100 p-3 text-red-600">
            <Wallet size={25} />
          </div>

          <p className="text-sm text-slate-500">
            Total Pengeluaran
          </p>

          <p className="mt-2 break-words text-xl font-bold text-red-600 md:text-3xl">
            {loading || error
              ? "—"
              : rupiah(summary.totalExpenses)}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Berdasarkan filter aktif
          </p>

        </div>

        <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm md:p-6">

          <div className="mb-4 inline-flex rounded-xl bg-blue-100 p-3 text-blue-600">
            <Receipt size={25} />
          </div>

          <p className="text-sm text-slate-500">
            Jumlah Transaksi
          </p>

          <p className="mt-2 text-xl font-bold text-slate-900 md:text-3xl">
            {loading || error
              ? "—"
              : summary.transactions.toLocaleString(
                  "id-ID"
                )}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            Total catatan pengeluaran
          </p>

        </div>

      </div>

      {/* FILTER */}

      <div className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm">

        <div className="flex items-center justify-between gap-3">

          <div className="flex items-center gap-2">

            <Filter
              size={20}
              className="text-blue-600"
            />

            <h2 className="font-bold">
              Filter Pengeluaran
            </h2>

          </div>

          <button
            disabled={loading}
            onClick={() =>
              setRefreshKey(
                (previous) => previous + 1
              )
            }
            className="rounded-lg border p-2 hover:bg-slate-50 disabled:opacity-50"
            aria-label="Refresh data"
          >
            <RefreshCw
              size={18}
              className={
                loading ? "animate-spin" : ""
              }
            />
          </button>

        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">

          <button
            onClick={filterToday}
            className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium hover:bg-blue-100 hover:text-blue-700"
          >
            Hari Ini
          </button>

          <button
            onClick={filterMonth}
            className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium hover:bg-blue-100 hover:text-blue-700"
          >
            Bulan Ini
          </button>

          <button
            onClick={filterYear}
            className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium hover:bg-blue-100 hover:text-blue-700"
          >
            Tahun Ini
          </button>

          <button
            onClick={resetFilter}
            className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium hover:bg-blue-100 hover:text-blue-700"
          >
            Semua Data
          </button>

        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">

          {/* PENCARIAN */}

          <div>

            <label className="mb-2 block text-sm font-medium">
              Pencarian
            </label>

            <div className="relative">

              <Search
                size={18}
                className="absolute left-3 top-3 text-slate-400"
              />

              <input
                value={search}
                maxLength={150}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Cari pengeluaran..."
                className="w-full rounded-xl border py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
              />

            </div>

          </div>

          {/* KATEGORI */}

          <div>

            <label className="mb-2 block text-sm font-medium">
              Kategori
            </label>

            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border bg-white p-3 text-sm outline-none focus:border-blue-500"
            >

              <option value="ALL">
                Semua Kategori
              </option>

              {categories.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}

            </select>

          </div>

          {/* TANGGAL AWAL */}

          <div>

            <label className="mb-2 block text-sm font-medium">
              Tanggal Awal
            </label>

            <input
              type="date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
            />

          </div>

          {/* TANGGAL AKHIR */}

          <div>

            <label className="mb-2 block text-sm font-medium">
              Tanggal Akhir
            </label>

            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
            />

          </div>

        </div>

      </div>

      {/* RIWAYAT PENGELUARAN */}

      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">

        <div className="flex items-center gap-3 border-b p-5">

          <Receipt
            size={23}
            className="text-blue-600"
          />

          <div>

            <h2 className="font-bold">
              Riwayat Pengeluaran
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Daftar pengeluaran operasional toko
            </p>

          </div>

        </div>

        {loading ? (

          <div className="flex min-h-64 items-center justify-center gap-3 text-slate-500">

            <LoaderCircle
              size={25}
              className="animate-spin text-blue-600"
            />

            Memuat pengeluaran...

          </div>

        ) : error ? (

          <div className="p-10 text-center text-sm text-slate-500">
            Data tidak dapat ditampilkan.
          </div>

        ) : expenses.length === 0 ? (

          <div className="p-12 text-center">

            <Receipt
              size={48}
              className="mx-auto text-slate-300"
            />

            <h3 className="mt-4 font-semibold">
              Belum Ada Pengeluaran
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Tambahkan pengeluaran atau ubah filter.
            </p>

          </div>

        ) : (

          <>

            {/* TABEL DESKTOP */}

            <div className="hidden overflow-x-auto md:block">

              <table className="w-full min-w-[950px] text-left text-sm">

                <thead className="bg-slate-50 text-xs text-slate-600">

                  <tr>

                    <th className="p-4">
                      Tanggal
                    </th>

                    <th className="p-4">
                      Pengeluaran
                    </th>

                    <th className="p-4">
                      Kategori
                    </th>

                    <th className="p-4">
                      Pembayaran
                    </th>

                    <th className="p-4 text-right">
                      Nominal
                    </th>

                    <th className="p-4">
                      Dicatat Oleh
                    </th>

                    <th className="p-4 text-center">
                      Aksi
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {expenses.map((expense) => (

                    <tr
                      key={expense.id}
                      className="border-t hover:bg-slate-50"
                    >

                      <td className="whitespace-nowrap p-4">

                        {formatDate(
                          expense.expenseDate
                        )}

                      </td>

                      <td className="p-4">

                        <p className="font-semibold text-slate-900">
                          {expense.title}
                        </p>

                        {expense.reference && (
                          <p className="mt-1 text-xs text-slate-400">
                            Ref: {expense.reference}
                          </p>
                        )}

                      </td>

                      <td className="p-4">

                        <span
                          className={`inline-block whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium ${getCategoryColor(
                            expense.category
                          )}`}
                        >
                          {getCategoryLabel(
                            expense.category
                          )}
                        </span>

                      </td>

                      <td className="whitespace-nowrap p-4">

                        {getPaymentLabel(
                          expense.paymentMethod
                        )}

                      </td>

                      <td className="whitespace-nowrap p-4 text-right font-bold text-red-600">

                        {rupiah(expense.amount)}

                      </td>

                      <td className="p-4">

                        {expense.user.name}

                      </td>

                      <td className="p-4">

                        <div className="flex justify-center gap-2">

                          <button
                            onClick={() =>
                              setDetail(expense)
                            }
                            className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                            title="Detail"
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            onClick={() =>
                              openEditModal(expense)
                            }
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                            title="Edit"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            disabled={
                              deletingId !== null
                            }
                            onClick={() =>
                              void handleDelete(expense)
                            }
                            className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-50"
                            title="Hapus"
                          >

                            {deletingId === expense.id
                              ? (
                                <LoaderCircle
                                  size={17}
                                  className="animate-spin"
                                />
                              )
                              : (
                                <Trash2 size={17} />
                              )}

                          </button>

                        </div>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {/* CARD MOBILE */}

            <div className="space-y-3 p-3 md:hidden">

              {expenses.map((expense) => (

                <div
                  key={expense.id}
                  className="rounded-xl border p-4"
                >

                  <div className="flex items-start justify-between gap-3">

                    <div className="min-w-0">

                      <p className="break-words font-bold text-slate-900">
                        {expense.title}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">

                        {formatDate(
                          expense.expenseDate
                        )}

                      </p>

                    </div>

                    <div className="rounded-lg bg-red-50 p-2 text-red-600">
                      <Receipt size={22} />
                    </div>

                  </div>

                  <p className="mt-4 break-words text-xl font-bold text-red-600">
                    {rupiah(expense.amount)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">

                    <span
                      className={`rounded-lg px-2 py-1 text-xs font-medium ${getCategoryColor(
                        expense.category
                      )}`}
                    >

                      {getCategoryLabel(
                        expense.category
                      )}

                    </span>

                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">

                      {getPaymentLabel(
                        expense.paymentMethod
                      )}

                    </span>

                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3">

                    <button
                      onClick={() =>
                        setDetail(expense)
                      }
                      className="flex items-center justify-center gap-1 rounded-lg bg-slate-100 py-2 text-xs font-medium"
                    >
                      <Eye size={15} />
                      Detail
                    </button>

                    <button
                      onClick={() =>
                        openEditModal(expense)
                      }
                      className="flex items-center justify-center gap-1 rounded-lg bg-blue-50 py-2 text-xs font-medium text-blue-600"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    <button
                      disabled={
                        deletingId !== null
                      }
                      onClick={() =>
                        void handleDelete(expense)
                      }
                      className="flex items-center justify-center gap-1 rounded-lg bg-red-50 py-2 text-xs font-medium text-red-600 disabled:opacity-50"
                    >

                      {deletingId === expense.id
                        ? (
                          <LoaderCircle
                            size={15}
                            className="animate-spin"
                          />
                        )
                        : (
                          <Trash2 size={15} />
                        )}

                      Hapus

                    </button>

                  </div>

                </div>

              ))}

            </div>

            {/* PAGINATION */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">

              <p className="text-xs text-slate-500">

                Total {pagination.total} pengeluaran

              </p>

              <div className="flex items-center gap-2">

                <button
                  disabled={
                    !pagination.hasPreviousPage
                  }
                  onClick={() =>
                    setPage((previous) =>
                      Math.max(1, previous - 1)
                    )
                  }
                  className="rounded-lg border p-2 hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft size={18} />
                </button>

                <span className="px-2 text-sm font-medium">

                  {pagination.page}
                  {" / "}
                  {Math.max(
                    1,
                    pagination.totalPages
                  )}

                </span>

                <button
                  disabled={
                    !pagination.hasNextPage
                  }
                  onClick={() =>
                    setPage(
                      (previous) => previous + 1
                    )
                  }
                  className="rounded-lg border p-2 hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRight size={18} />
                </button>

              </div>

            </div>

          </>

        )}

      </div>

      {/* INFORMASI */}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-700">

        <AlertTriangle
          size={20}
          className="shrink-0"
        />

        <p>
          Pembelian barang dagangan tetap dicatat
          melalui menu Barang Masuk. Biaya admin
          dan layanan Shopee yang sudah tercatat
          pada transaksi Shopee tidak perlu
          dimasukkan kembali ke Biaya Operasional.
        </p>

      </div>

      {/* =====================================
          MODAL TAMBAH DAN EDIT
      ===================================== */}

      {showModal && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-modal-title"
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-5">

              <h2
                id="expense-modal-title"
                className="text-lg font-bold"
              >

                {editingId !== null
                  ? "Edit Pengeluaran"
                  : "Tambah Pengeluaran"}

              </h2>

              <button
                disabled={saving}
                onClick={closeModal}
                aria-label="Tutup formulir"
                className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-50"
              >
                <X size={22} />
              </button>

            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-4 p-5"
            >

              {formError && (

                <div className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </div>

              )}

              <div>

                <label
                  htmlFor="expense-title"
                  className="mb-2 block text-sm font-semibold"
                >
                  Nama Pengeluaran *
                </label>

                <input
                  id="expense-title"
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={(event) =>
                    updateForm(
                      "title",
                      event.target.value
                    )
                  }
                  placeholder="Contoh: Bayar listrik toko"
                  className="w-full rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
                />

              </div>

              <div className="grid gap-4 sm:grid-cols-2">

                <div>

                  <label
                    htmlFor="expense-category"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Kategori *
                  </label>

                  <select
                    id="expense-category"
                    value={form.category}
                    onChange={(event) =>
                      updateForm(
                        "category",
                        event.target.value
                      )
                    }
                    className="w-full rounded-xl border bg-white p-3 text-sm"
                  >

                    {categories.map((item) => (

                      <option
                        key={item.value}
                        value={item.value}
                      >
                        {item.label}
                      </option>

                    ))}

                  </select>

                </div>

                <div>

                  <label
                    htmlFor="expense-date"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Tanggal Pengeluaran *
                  </label>

                  <input
                    id="expense-date"
                    type="date"
                    required
                    value={form.expenseDate}
                    onChange={(event) =>
                      updateForm(
                        "expenseDate",
                        event.target.value
                      )
                    }
                    className="w-full rounded-xl border p-3 text-sm"
                  />

                </div>

              </div>

              {/* NOMINAL */}

              <div>

                <label
                  htmlFor="expense-amount"
                  className="mb-2 block text-sm font-semibold"
                >
                  Nominal Pengeluaran *
                </label>

                <div className="flex items-center overflow-hidden rounded-xl border focus-within:border-blue-500">

                  <span className="bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-600">
                    Rp
                  </span>

                  <input
                    id="expense-amount"
                    type="number"
                    inputMode="decimal"
                    required
                    min="0.01"
                    max="1000000000000"
                    step="0.01"
                    value={form.amount}
                    onChange={(event) =>
                      updateForm(
                        "amount",
                        event.target.value
                      )
                    }
                    placeholder="50000"
                    className="w-full min-w-0 p-3 text-sm outline-none"
                  />

                </div>

                <p className="mt-2 text-sm font-bold text-red-600">

                  {rupiah(
                    Number.isFinite(Number(form.amount))
                      ? Number(form.amount)
                      : 0
                  )}

                </p>

              </div>

              {/* METODE PEMBAYARAN */}

              <div>

                <label
                  htmlFor="expense-payment"
                  className="mb-2 block text-sm font-semibold"
                >
                  Metode Pembayaran
                </label>

                <select
                  id="expense-payment"
                  value={form.paymentMethod}
                  onChange={(event) =>
                    updateForm(
                      "paymentMethod",
                      event.target.value
                    )
                  }
                  className="w-full rounded-xl border bg-white p-3 text-sm"
                >

                  {paymentMethods.map((method) => (

                    <option
                      key={method.value}
                      value={method.value}
                    >
                      {method.label}
                    </option>

                  ))}

                </select>

              </div>

              {/* REFERENSI */}

              <div>

                <label
                  htmlFor="expense-reference"
                  className="mb-2 block text-sm font-semibold"
                >
                  Nomor Referensi (Opsional)
                </label>

                <input
                  id="expense-reference"
                  maxLength={150}
                  value={form.reference}
                  onChange={(event) =>
                    updateForm(
                      "reference",
                      event.target.value
                    )
                  }
                  placeholder="Nomor nota atau bukti transfer"
                  className="w-full rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
                />

              </div>

              {/* CATATAN */}

              <div>

                <label
                  htmlFor="expense-notes"
                  className="mb-2 block text-sm font-semibold"
                >
                  Catatan (Opsional)
                </label>

                <textarea
                  id="expense-notes"
                  rows={3}
                  maxLength={1000}
                  value={form.notes}
                  onChange={(event) =>
                    updateForm(
                      "notes",
                      event.target.value
                    )
                  }
                  placeholder="Tambahkan keterangan pengeluaran..."
                  className="w-full resize-none rounded-xl border p-3 text-sm outline-none focus:border-blue-500"
                />

                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.notes.length}/1000
                </p>

              </div>

              {/* BUTTON */}

              <div className="flex gap-3 border-t pt-4">

                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="flex-1 rounded-xl border px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >

                  {saving && (
                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />
                  )}

                  {saving
                    ? "Menyimpan..."
                    : "Simpan Pengeluaran"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* =====================================
          MODAL DETAIL
      ===================================== */}

      {detail && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-detail-title"
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="flex items-center justify-between border-b p-5">

              <h2
                id="expense-detail-title"
                className="text-lg font-bold"
              >
                Detail Pengeluaran
              </h2>

              <button
                onClick={() => setDetail(null)}
                aria-label="Tutup detail"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-5 p-5">

              <div className="rounded-2xl bg-red-50 p-5 text-center">

                <Receipt
                  size={30}
                  className="mx-auto text-red-600"
                />

                <p className="mt-3 font-semibold text-slate-700">
                  {detail.title}
                </p>

                <p className="mt-2 break-words text-3xl font-bold text-red-600">
                  {rupiah(detail.amount)}
                </p>

              </div>

              <div className="space-y-4 text-sm">

                <div className="flex justify-between gap-4">

                  <span className="flex items-center gap-2 text-slate-500">
                    <CalendarDays size={17} />
                    Tanggal
                  </span>

                  <span className="text-right font-medium">
                    {formatDate(detail.expenseDate)}
                  </span>

                </div>

                <div className="flex justify-between gap-4">

                  <span className="text-slate-500">
                    Kategori
                  </span>

                  <span className="font-medium">

                    {getCategoryLabel(
                      detail.category
                    )}

                  </span>

                </div>

                <div className="flex justify-between gap-4">

                  <span className="text-slate-500">
                    Pembayaran
                  </span>

                  <span className="font-medium">

                    {getPaymentLabel(
                      detail.paymentMethod
                    )}

                  </span>

                </div>

                <div className="flex justify-between gap-4">

                  <span className="text-slate-500">
                    Dicatat Oleh
                  </span>

                  <span className="font-medium">
                    {detail.user.name}
                  </span>

                </div>

                <div className="flex justify-between gap-4">

                  <span className="text-slate-500">
                    Referensi
                  </span>

                  <span className="break-all text-right font-medium">
                    {detail.reference || "-"}
                  </span>

                </div>

              </div>

              <div className="rounded-xl bg-slate-50 p-4">

                <p className="text-xs font-semibold text-slate-500">
                  CATATAN
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">
                  {detail.notes || "Tidak ada catatan"}
                </p>

              </div>

              <button
                onClick={() => setDetail(null)}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white"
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
