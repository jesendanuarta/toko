
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  LayoutDashboard,
  Package,
  Layers,
  Boxes,
  ArrowDownToLine,
  ShoppingCart,
  ShoppingBag,
  ArrowLeftRight,
  ClipboardCheck,
  Truck,
  Wallet,
  Receipt,
  FileText,
  Settings,
  X,
} from "lucide-react";

const menus = [
  {
    name: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    name: "Data Barang",
    href: "/products",
    icon: Package,
  },
  {
    name: "Kategori",
    href: "/categories",
    icon: Layers,
  },
  {
    name: "Satuan",
    href: "/units",
    icon: Boxes,
  },
  {
    name: "Barang Masuk",
    href: "/purchases",
    icon: ArrowDownToLine,
  },
  {
    name: "Penjualan Toko",
    href: "/sales",
    icon: ShoppingCart,
  },
  {
    name: "Shopee",
    href: "/shopee",
    icon: ShoppingBag,
  },
  {
    name: "Mutasi Stok",
    href: "/stock-movements",
    icon: ArrowLeftRight,
  },
  {
    name: "Stock Opname",
    href: "/stock-opname",
    icon: ClipboardCheck,
  },
  {
    name: "Supplier",
    href: "/suppliers",
    icon: Truck,
  },
  {
    name: "Keuangan",
    href: "/finance",
    icon: Wallet,
  },
  {
    name: "Biaya Operasional",
    href: "/expenses",
    icon: Receipt,
  },
  {
    name: "Laporan",
    href: "/reports",
    icon: FileText,
  },
  {
    name: "Pengaturan",
    href: "/settings",
    icon: Settings,
  },
];

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function Sidebar({
  open,
  onClose,
}: Props) {
  const pathname = usePathname();

  return (
    <>

      {open && (

        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
        />

      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-dvh w-64 flex-col bg-slate-900 text-white transition-transform duration-300 ${
          open
            ? "translate-x-0"
            : "-translate-x-full"
        } lg:translate-x-0`}
      >

        {/* LOGO */}

        <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-700 px-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-600 p-2">
              <Package size={25} />
            </div>

            <div>

              <h1 className="text-xl font-bold">
                StockStore
              </h1>

              <p className="text-xs text-slate-400">
                Inventory Management
              </p>

            </div>

          </div>

          <button
            onClick={onClose}
            className="lg:hidden"
            aria-label="Tutup menu"
          >
            <X size={22} />
          </button>

        </div>

        {/* MENU */}

        <nav className="flex-1 overflow-y-auto p-4">

          <p className="mb-4 px-3 text-xs font-semibold text-slate-400">
            MENU UTAMA
          </p>

          <div className="space-y-1">

            {menus.map((menu) => {
              const Icon = menu.icon;

              const active =
                menu.href === "/"
                  ? pathname === "/"
                  : pathname === menu.href ||
                    pathname.startsWith(
                      `${menu.href}/`
                    );

              return (

                <Link
                  key={menu.href}
                  href={menu.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm transition-colors ${
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >

                  <Icon
                    size={19}
                    className="shrink-0"
                  />

                  <span>
                    {menu.name}
                  </span>

                </Link>

              );
            })}

          </div>

        </nav>

        {/* FOOTER */}

        <div className="shrink-0 border-t border-slate-700 p-4 text-center">

          <p className="text-xs text-slate-400">
            StockStore v1.0
          </p>

        </div>

      </aside>

    </>
  );
}
