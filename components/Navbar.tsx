
"use client";

import { Menu, Bell, UserRound } from "lucide-react";

type Props = {
  onMenuClick: () => void;
};

export default function Navbar({ onMenuClick }: Props) {
  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"
          aria-label="Buka menu"
        >
          <Menu size={25} />
        </button>

        <div>
          <h2 className="text-lg font-bold text-slate-800">
            StockStore
          </h2>

          <p className="hidden text-xs text-slate-500 sm:block">
            Sistem Manajemen Stok Toko
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="rounded-lg p-2 text-slate-600">
          <Bell size={22} />
        </div>

        <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
          <div className="rounded-full bg-blue-100 p-2 text-blue-600">
            <UserRound size={22} />
          </div>

          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-slate-800">
              Administrator
            </p>

            <p className="text-xs text-slate-500">
              Admin Toko
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
