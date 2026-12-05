
"use client";

import { useRef, useState } from "react";

import {
  Upload,
  Download,
  FileSpreadsheet,
  X,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  CloudUpload,
  FileCheck,
} from "lucide-react";

type ImportRow = {
  row: number;
  sku: string;
  name: string;
  status: "SUCCESS" | "SKIPPED" | "ERROR";
  message: string;
};

type ImportResult = {
  message: string;
  reference: string;
  summary: {
    total: number;
    success: number;
    skipped: number;
    failed: number;
  };
  results: ImportRow[];
};

type Props = {
  onSuccess?: () => void | Promise<void>;
};

export default function ProductExcel({
  onSuccess,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);

  const [file, setFile] = useState<File | null>(
    null
  );

  const [importing, setImporting] =
    useState(false);

  const [exporting, setExporting] =
    useState(false);

  const [downloading, setDownloading] =
    useState(false);

  const [error, setError] = useState("");

  const [downloadError, setDownloadError] =
    useState("");

  const [result, setResult] =
    useState<ImportResult | null>(null);

  const [filter, setFilter] = useState<
    "ALL" | "SUCCESS" | "SKIPPED" | "ERROR"
  >("ALL");

  // =====================================
  // MODAL
  // =====================================

  function openModal() {
    setFile(null);
    setResult(null);
    setError("");
    setFilter("ALL");
    setOpen(true);
  }

  function closeModal() {
    if (importing || downloading) return;

    setOpen(false);
    setFile(null);
    setResult(null);
    setError("");
  }

  // =====================================
  // PILIH FILE
  // =====================================

  function selectFile(selected: File | null) {
    setError("");
    setResult(null);
    setFile(null);

    if (!selected) return;

    if (
      !selected.name.toLowerCase().endsWith(".xlsx")
    ) {
      setError("File harus berformat .xlsx");
      return;
    }

    if (selected.size > 3 * 1024 * 1024) {
      setError("Ukuran file maksimal 3 MB");
      return;
    }

    if (selected.size === 0) {
      setError("File Excel kosong");
      return;
    }

    setFile(selected);
  }

  // =====================================
  // DOWNLOAD EXCEL
  // =====================================

  async function downloadExcel(
    type: "template" | "export"
  ) {
    if (downloading || exporting || importing) {
      return;
    }

    if (type === "template") {
      setDownloading(true);
      setError("");
    } else {
      setExporting(true);
      setDownloadError("");
    }

    let objectUrl: string | null = null;

    try {
      const response = await fetch(
        `/api/products/${type}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        const data = await response
          .json()
          .catch(() => null);

        throw new Error(
          data?.message ||
            "Gagal mengunduh file Excel"
        );
      }

      const contentType =
        response.headers.get("content-type") || "";

      if (
        !contentType.includes(
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
      ) {
        throw new Error("Format file tidak valid");
      }

      const blob = await response.blob();

      objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = objectUrl;

      const date = new Intl.DateTimeFormat(
        "sv-SE",
        {
          timeZone: "Asia/Jakarta",
        }
      ).format(new Date());

      link.download =
        type === "template"
          ? "Template_Data_Barang.xlsx"
          : `Data_Barang_${date}.xlsx`;

      document.body.appendChild(link);

      link.click();

      link.remove();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal download Excel";

      if (type === "template") {
        setError(message);
      } else {
        setDownloadError(message);
      }
    } finally {
      if (objectUrl) {
        const url = objectUrl;

        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
      }

      setDownloading(false);
      setExporting(false);
    }
  }

  // =====================================
  // IMPORT BARANG
  // =====================================

  async function handleImport() {
    if (importing || downloading || exporting) {
      return;
    }

    if (!file) {
      setError("Pilih file Excel terlebih dahulu");
      return;
    }

    const confirmed = window.confirm(
      `Import barang dari ${file.name}?\n\n` +
        "SKU yang sudah terdaftar akan dilewati."
    );

    if (!confirmed) return;

    setImporting(true);
    setError("");
    setResult(null);
    setFilter("ALL");

    try {
      const formData = new FormData();

      formData.append("file", file);

      const response = await fetch(
        "/api/products/import",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.message ||
            "Import gagal. Sebagian data mungkin sudah tersimpan. Periksa Data Barang sebelum mencoba lagi."
        );
      }

      if (
        !data?.summary ||
        !Array.isArray(data.results)
      ) {
        throw new Error(
          "Respons API import tidak sesuai"
        );
      }

      const importResult = data as ImportResult;

      setResult(importResult);
      setFile(null);

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      if (
        importResult.summary.success > 0 &&
        onSuccess
      ) {
        try {
          await onSuccess();
        } catch {
          setError(
            "Import selesai, tetapi gagal refresh data. Silakan muat ulang halaman."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memproses import. Periksa data sebelum mengulangi."
      );
    } finally {
      setImporting(false);
    }
  }

  // =====================================
  // FILTER HASIL
  // =====================================

  const filteredResults = (
    result?.results || []
  ).filter(
    (item) =>
      filter === "ALL" || item.status === filter
  );

  function statusLabel(status: ImportRow["status"]) {
    if (status === "SUCCESS") return "Berhasil";
    if (status === "SKIPPED") return "Dilewati";
    return "Gagal";
  }

  function statusColor(status: ImportRow["status"]) {
    if (status === "SUCCESS") {
      return "bg-green-100 text-green-700";
    }

    if (status === "SKIPPED") {
      return "bg-amber-100 text-amber-700";
    }

    return "bg-red-100 text-red-700";
  }

  // =====================================
  // TAMPILAN
  // =====================================

  return (
    <>
      {/* TOMBOL IMPORT DAN EXPORT */}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={openModal}
          disabled={exporting}
          className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700 hover:bg-green-100 disabled:opacity-50 sm:flex-none"
        >
          <Upload size={18} />

          Import Excel
        </button>

        <button
          onClick={() => void downloadExcel("export")}
          disabled={exporting || importing}
          className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 sm:flex-none"
        >
          {exporting ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Download size={18} />
          )}

          {exporting
            ? "Mengunduh..."
            : "Export Excel"}
        </button>
      </div>

      {/* ERROR EXPORT */}

      {downloadError && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle
            size={18}
            className="shrink-0"
          />

          <p className="flex-1">{downloadError}</p>

          <button
            onClick={() => setDownloadError("")}
            aria-label="Tutup pesan"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* MODAL IMPORT */}

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
            className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            {/* HEADER */}

            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-white p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-green-100 p-3 text-green-600">
                  <FileSpreadsheet size={26} />
                </div>

                <div>
                  <h2
                    id="import-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    Import Data Barang
                  </h2>

                  <p className="text-xs text-slate-500">
                    Tambahkan barang melalui Excel
                  </p>
                </div>
              </div>

              <button
                onClick={closeModal}
                disabled={importing || downloading}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Tutup modal"
              >
                <X size={22} />
              </button>
            </div>

            <div className="space-y-5 p-4 md:p-6">
              {/* FORM IMPORT */}

              {!result && (
                <>
                  {/* DOWNLOAD TEMPLATE */}

                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <div className="flex items-start gap-3">
                      <FileSpreadsheet
                        size={26}
                        className="shrink-0 text-blue-600"
                      />

                      <div className="flex-1">
                        <h3 className="font-bold text-blue-900">
                          1. Download Template
                        </h3>

                        <p className="mt-1 text-sm leading-relaxed text-blue-700">
                          Gunakan template StockStore
                          agar nama dan urutan kolom
                          sesuai dengan sistem.
                        </p>

                        <button
                          onClick={() =>
                            void downloadExcel(
                              "template"
                            )
                          }
                          disabled={
                            downloading || importing
                          }
                          className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {downloading ? (
                            <LoaderCircle
                              size={17}
                              className="animate-spin"
                            />
                          ) : (
                            <Download size={17} />
                          )}

                          Download Template
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* PETUNJUK */}

                  <div className="rounded-xl border p-4">
                    <h3 className="font-bold">
                      2. Isi Data Barang
                    </h3>

                    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600">
                      <li>
                        SKU setiap barang harus unik.
                      </li>

                      <li>
                        Barcode boleh dikosongkan.
                      </li>

                      <li>
                        Kategori dan satuan dibuat
                        otomatis jika belum tersedia.
                      </li>

                      <li>
                        Stok menggunakan satuan dasar.
                      </li>

                      <li>
                        Harga diisi angka tanpa Rp.
                      </li>

                      <li>
                        Jangan mengubah nama sheet
                        Data Barang atau judul kolom.
                      </li>

                      <li>
                        Gunakan 50–100 barang per
                        upload agar proses lebih aman
                        dari timeout.
                      </li>
                    </ul>
                  </div>

                  {/* UPLOAD */}

                  <div>
                    <h3 className="mb-3 font-bold">
                      3. Upload File Excel
                    </h3>

                    <input
                      ref={inputRef}
                      type="file"
                      accept=".xlsx"
                      disabled={importing}
                      className="hidden"
                      onChange={(event) =>
                        selectFile(
                          event.target.files?.[0] ||
                            null
                        )
                      }
                    />

                    {!file ? (
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() =>
                          inputRef.current?.click()
                        }
                        className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center hover:border-green-500 hover:bg-green-50"
                      >
                        <CloudUpload
                          size={48}
                          className="text-slate-400"
                        />

                        <p className="mt-4 font-semibold">
                          Klik untuk memilih file
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                          Excel .xlsx, maksimal 3 MB
                        </p>
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
                        <FileCheck
                          size={32}
                          className="shrink-0 text-green-600"
                        />

                        <div className="min-w-0 flex-1">
                          <p className="break-all text-sm font-bold text-green-800">
                            {file.name}
                          </p>

                          <p className="mt-1 text-xs text-green-600">
                            {(file.size / 1024).toFixed(
                              2
                            )}{" "}
                            KB
                          </p>
                        </div>

                        <button
                          disabled={importing}
                          onClick={() => {
                            setFile(null);

                            if (inputRef.current) {
                              inputRef.current.value =
                                "";
                            }
                          }}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-100 disabled:opacity-40"
                          aria-label="Hapus file"
                        >
                          <X size={20} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* PERINGATAN */}

                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">
                    <AlertTriangle
                      size={21}
                      className="shrink-0"
                    />

                    <p>
                      Import hanya menambahkan barang
                      baru. SKU yang sudah ada tidak
                      akan diperbarui. Stok awal barang
                      baru langsung dicatat sebagai
                      mutasi stok masuk.
                    </p>
                  </div>

                  {/* PROSES IMPORT */}

                  {importing && (
                    <div className="rounded-xl bg-blue-50 p-5 text-center">
                      <LoaderCircle
                        size={35}
                        className="mx-auto animate-spin text-blue-600"
                      />

                      <p className="mt-3 font-semibold text-blue-800">
                        Sedang memproses barang...
                      </p>

                      <p className="mt-2 text-xs text-blue-600">
                        Jangan tutup halaman atau
                        melakukan refresh.
                      </p>
                    </div>
                  )}

                  <button
                    disabled={
                      !file ||
                      importing ||
                      downloading ||
                      exporting
                    }
                    onClick={() => void handleImport()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3.5 font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {importing ? (
                      <LoaderCircle
                        size={20}
                        className="animate-spin"
                      />
                    ) : (
                      <Upload size={20} />
                    )}

                    {importing
                      ? "Memproses Import..."
                      : "Proses Import Barang"}
                  </button>
                </>
              )}

              {/* ERROR */}

              {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <AlertCircle
                    size={20}
                    className="shrink-0"
                  />

                  <p>{error}</p>
                </div>
              )}

              {/* HASIL IMPORT */}

              {result && (
                <>
                  <div className="py-3 text-center">
                    {result.summary.failed === 0 ? (
                      <CheckCircle2
                        size={56}
                        className="mx-auto text-green-600"
                      />
                    ) : (
                      <AlertTriangle
                        size={56}
                        className="mx-auto text-amber-500"
                      />
                    )}

                    <h3 className="mt-4 text-xl font-bold">
                      Import Selesai
                    </h3>

                    <p className="mt-2 text-sm text-slate-500">
                      Berikut hasil pemrosesan data
                      barang.
                    </p>
                  </div>

                  {/* RINGKASAN */}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border bg-slate-50 p-4">
                      <p className="text-xs text-slate-500">
                        Total Data
                      </p>

                      <p className="mt-2 text-2xl font-bold">
                        {result.summary.total}
                      </p>
                    </div>

                    <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                      <p className="text-xs text-green-700">
                        Berhasil
                      </p>

                      <p className="mt-2 text-2xl font-bold text-green-600">
                        {result.summary.success}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-xs text-amber-700">
                        Dilewati
                      </p>

                      <p className="mt-2 text-2xl font-bold text-amber-600">
                        {result.summary.skipped}
                      </p>
                    </div>

                    <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="text-xs text-red-700">
                        Gagal
                      </p>

                      <p className="mt-2 text-2xl font-bold text-red-600">
                        {result.summary.failed}
                      </p>
                    </div>
                  </div>

                  {/* FILTER HASIL */}

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        ["ALL", "Semua"],
                        ["SUCCESS", "Berhasil"],
                        ["SKIPPED", "Dilewati"],
                        ["ERROR", "Gagal"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        onClick={() => setFilter(value)}
                        className={`rounded-lg px-3 py-2.5 text-xs font-semibold ${
                          filter === value
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* TABEL HASIL */}

                  <div className="max-h-96 overflow-auto rounded-xl border">
                    <table className="w-full min-w-[550px] text-left text-sm">
                      <thead className="sticky top-0 bg-slate-100 text-xs text-slate-600">
                        <tr>
                          <th className="p-3">
                            Baris
                          </th>

                          <th className="p-3">
                            Barang
                          </th>

                          <th className="p-3">
                            Status
                          </th>

                          <th className="p-3">
                            Keterangan
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredResults.map(
                          (item) => (
                            <tr
                              key={item.row}
                              className="border-t hover:bg-slate-50"
                            >
                              <td className="p-3">
                                {item.row}
                              </td>

                              <td className="p-3">
                                <p className="font-semibold">
                                  {item.name || "-"}
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                  {item.sku || "-"}
                                </p>
                              </td>

                              <td className="p-3">
                                <span
                                  className={`whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold ${statusColor(
                                    item.status
                                  )}`}
                                >
                                  {statusLabel(
                                    item.status
                                  )}
                                </span>
                              </td>

                              <td className="p-3 text-xs text-slate-600">
                                {item.message}
                              </td>
                            </tr>
                          )
                        )}

                        {filteredResults.length ===
                          0 && (
                          <tr>
                            <td
                              colSpan={4}
                              className="p-8 text-center text-slate-400"
                            >
                              Tidak ada data
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <p className="break-all text-xs text-slate-400">
                    Referensi: {result.reference}
                  </p>

                  {/* TOMBOL SELESAI */}

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      disabled={importing}
                      onClick={() => {
                        setResult(null);
                        setFile(null);
                        setError("");
                        setFilter("ALL");
                      }}
                      className="rounded-xl border py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                    >
                      Import Lagi
                    </button>

                    <button
                      disabled={importing}
                      onClick={closeModal}
                      className="rounded-xl bg-green-600 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      Selesai
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
