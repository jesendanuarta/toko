
import {
  Package,
  Boxes,
  TriangleAlert,
  Wallet,
  ShoppingCart,
  ShoppingBag,
  ClipboardList,
  ArrowDownToLine,
} from "lucide-react";

const stats = [
  {
    title: "Total Produk",
    value: "0",
    icon: Package,
    color: "bg-blue-100 text-blue-600",
  },
  {
    title: "Total Stok",
    value: "0",
    icon: Boxes,
    color: "bg-green-100 text-green-600",
  },
  {
    title: "Stok Menipis",
    value: "0",
    icon: TriangleAlert,
    color: "bg-orange-100 text-orange-600",
  },
  {
    title: "Nilai Persediaan",
    value: "Rp0",
    icon: Wallet,
    color: "bg-purple-100 text-purple-600",
  },
];

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">
          Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Selamat datang di sistem manajemen stok toko.
        </p>
      </div>

      {/* Statistik */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 md:gap-5">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5"
            >
              <div
                className={`mb-4 inline-flex rounded-xl p-3 ${stat.color}`}
              >
                <Icon size={23} />
              </div>

              <p className="text-xs text-slate-500 md:text-sm">
                {stat.title}
              </p>

              <h2 className="mt-2 break-words text-xl font-bold md:text-3xl">
                {stat.value}
              </h2>
            </div>
          );
        })}
      </div>

      {/* Penjualan */}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
              <ShoppingCart size={25} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Penjualan Offline
              </p>

              <h2 className="text-2xl font-bold">
                Rp0
              </h2>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-500">
              0 transaksi hari ini
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-100 p-3 text-orange-600">
              <ShoppingBag size={25} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Penjualan Shopee
              </p>

              <h2 className="text-2xl font-bold">
                Rp0
              </h2>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-500">
              0 pesanan hari ini
            </p>
          </div>
        </div>
      </div>

      {/* Aktivitas */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ClipboardList
              size={21}
              className="text-blue-600"
            />

            <h2 className="font-bold">
              Transaksi Terbaru
            </h2>
          </div>

          <div className="flex min-h-48 flex-col items-center justify-center text-slate-400">
            <ClipboardList size={45} />

            <p className="mt-3 text-sm">
              Belum ada transaksi
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ArrowDownToLine
              size={21}
              className="text-green-600"
            />

            <h2 className="font-bold">
              Barang Masuk Terbaru
            </h2>
          </div>

          <div className="flex min-h-48 flex-col items-center justify-center text-slate-400">
            <Package size={45} />

            <p className="mt-3 text-sm">
              Belum ada barang masuk
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
