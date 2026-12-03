
"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type FormEvent,
} from "react";

import {
  ShoppingCart,
  Search,
  Package,
  Plus,
  Minus,
  Trash2,
  Receipt,
  Wallet,
  TrendingUp,
  History,
  ScanBarcode,
  LoaderCircle,
  Printer,
  Eye,
  X,
} from "lucide-react";

type Unit = {
  id: number;
  name: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  stock: number;
  sellingPrice: string | number;
  costPrice: string | number;
  baseUnitId: number;
  baseUnit: Unit;
  isActive: boolean;
};

type ProductUnit = {
  unitId: number;
  conversion: number;
  sellingPrice: string | number;
  barcode: string | null;
  unit: Unit;
};

type UnitOption = {
  id: number;
  name: string;
  conversion: number;
  price: number;
  barcode: string | null;
};

type CartItem = {
  key: string;
  productId: number;
  unitId: number;
  quantity: number;
  units: UnitOption[];
};

type SaleItem = {
  id: number;
  unitName: string;
  quantity: number;
  conversion: number;
  baseQuantity: number;
  costPrice: string | number;
  sellingPrice: string | number;
  subtotal: string | number;

  product: {
    id: number;
    name: string;
    sku: string;
  };
};

type Sale = {
  id: number;
  invoiceNumber: string;
  customerName: string | null;
  status: string;
  subtotal: string | number;
  discount: string | number;
  totalAmount: string | number;
  totalCost: string | number;
  netProfit: string | number;
  createdAt: string;
  notes: string | null;

  user: {
    id: number;
    name: string;
  };

  items: SaleItem[];
};

type Payment = {
  received: number;
  change: number;
};

function rupiah(value: string | number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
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

function toCents(value: string | number) {
  return Math.round(Number(value) * 100);
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function SalesPage() {
  const [products, setProducts] =
    useState<Product[]>([]);

  const [sales, setSales] =
    useState<Sale[]>([]);

  const [unitCache, setUnitCache] =
    useState<Record<number, UnitOption[]>>({});

  const [cart, setCart] =
    useState<CartItem[]>([]);

  const [search, setSearch] = useState("");

  const [historySearch, setHistorySearch] =
    useState("");

  const [customerName, setCustomerName] =
    useState("");

  const [discount, setDiscount] =
    useState("0");

  const [received, setReceived] =
    useState("");

  const [notes, setNotes] =
    useState("");

  const [tab, setTab] =
    useState<"cashier" | "history">("cashier");

  const [loading, setLoading] =
    useState(true);

  const [adding, setAdding] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [selectedSale, setSelectedSale] =
    useState<Sale | null>(null);

  const [payment, setPayment] =
    useState<Payment | null>(null);

  const searchRef =
    useRef<HTMLInputElement>(null);

  const busyRef = useRef(false);

  // AMBIL DATA

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const [productResponse, saleResponse] =
        await Promise.all([
          fetch("/api/products", {
            cache: "no-store",
          }),

          fetch("/api/sales", {
            cache: "no-store",
          }),
        ]);

      if (
        !productResponse.ok ||
        !saleResponse.ok
      ) {
        throw new Error(
          "Gagal mengambil data kasir"
        );
      }

      const productData: Product[] =
        await productResponse.json();

      const saleData: Sale[] =
        await saleResponse.json();

      setProducts(
        productData.filter(
          (product) => product.isActive !== false
        )
      );

      setSales(saleData);
      setUnitCache({});

    } catch {
      setError("Gagal memuat data kasir");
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

  // AMBIL KONVERSI SATUAN

  async function getProductUnits(
    product: Product
  ): Promise<UnitOption[]> {
    if (unitCache[product.id]) {
      return unitCache[product.id];
    }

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
        price: Number(product.sellingPrice),
        barcode: product.barcode,
      },

      ...data.map((item) => ({
        id: item.unitId,
        name: item.unit.name,
        conversion: item.conversion,
        price: Number(item.sellingPrice),
        barcode: item.barcode,
      })),
    ];

    setUnitCache((previous) => ({
      ...previous,
      [product.id]: units,
    }));

    return units;
  }

  // HITUNG TOTAL STOK DALAM KERANJANG

  function reservedStock(
    productId: number,
    items: CartItem[] = cart
  ) {
    return items
      .filter(
        (item) => item.productId === productId
      )
      .reduce((total, item) => {
        const unit = item.units.find(
          (u) => u.id === item.unitId
        );

        return (
          total +
          item.quantity * (unit?.conversion || 1)
        );
      }, 0);
  }

  // VALIDASI KERANJANG

  function validateCart(items: CartItem[]) {
    for (const item of items) {
      const product = products.find(
        (p) => p.id === item.productId
      );

      const unit = item.units.find(
        (u) => u.id === item.unitId
      );

      if (!product || !unit) {
        return "Barang atau satuan tidak ditemukan";
      }

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0 ||
        item.quantity > 1000000
      ) {
        return "Jumlah barang tidak valid";
      }

      if (
        !Number.isFinite(unit.price) ||
        unit.price <= 0
      ) {
        return `Harga jual ${product.name} belum diatur`;
      }

      if (
        reservedStock(product.id, items) >
        product.stock
      ) {
        return `Stok ${product.name} tidak cukup`;
      }
    }

    return "";
  }

  // MASUKKAN BARANG KE KERANJANG

  function insertProduct(
    product: Product,
    units: UnitOption[],
    unitId: number
  ) {
    const existing = cart.find(
      (item) =>
        item.productId === product.id &&
        item.unitId === unitId
    );

    const nextCart = existing
      ? cart.map((item) =>
          item.key === existing.key
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item
        )
      : [
          ...cart,
          {
            key: crypto.randomUUID(),
            productId: product.id,
            unitId,
            quantity: 1,
            units,
          },
        ];

    const validation = validateCart(nextCart);

    if (validation) {
      setError(validation);
      return;
    }

    setCart(nextCart);
    setSearch("");
    setError("");
    setSuccess("");

    searchRef.current?.focus();
  }

  // TAMBAH BARANG

  async function addProduct(product: Product) {
    if (busyRef.current || saving) return;

    busyRef.current = true;
    setAdding(true);
    setError("");

    try {
      const units =
        await getProductUnits(product);

      const availableUnit = units.find(
        (unit) =>
          unit.price > 0 &&
          unit.conversion <=
            product.stock - reservedStock(product.id)
      );

      if (!availableUnit) {
        throw new Error(
          "Stok tidak cukup atau harga jual belum diatur"
        );
      }

      insertProduct(
        product,
        units,
        availableUnit.id
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menambahkan barang"
      );
    } finally {
      setAdding(false);
      busyRef.current = false;
    }
  }

  // SCAN BARCODE DENGAN ENTER

  async function handleBarcode(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const code = search.trim();

    if (!code || busyRef.current || saving) {
      return;
    }

    busyRef.current = true;
    setAdding(true);
    setError("");

    try {
      // CARI BARCODE ATAU SKU SATUAN DASAR

      const baseProduct = products.find(
        (product) =>
          product.barcode === code ||
          product.sku.toLowerCase() ===
            code.toLowerCase()
      );

      if (baseProduct) {
        const units =
          await getProductUnits(baseProduct);

        insertProduct(
          baseProduct,
          units,
          baseProduct.baseUnitId
        );

        return;
      }

      // CARI BARCODE SATUAN KONVERSI

      for (const product of products) {
        const units =
          await getProductUnits(product);

        const matchedUnit = units.find(
          (unit) => unit.barcode === code
        );

        if (matchedUnit) {
          insertProduct(
            product,
            units,
            matchedUnit.id
          );

          return;
        }
      }

      setError("Barcode atau SKU tidak ditemukan");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membaca barcode"
      );
    } finally {
      setAdding(false);
      busyRef.current = false;
    }
  }

  // UBAH JUMLAH BARANG

  function changeQuantity(
    key: string,
    quantity: number
  ) {
    if (adding || saving) return;

    if (quantity < 1) return;

    const nextCart = cart.map((item) =>
      item.key === key
        ? { ...item, quantity }
        : item
    );

    const validation = validateCart(nextCart);

    if (validation) {
      setError(validation);
      return;
    }

    setCart(nextCart);
    setError("");
  }

  // UBAH SATUAN

  function changeUnit(
    key: string,
    unitId: number
  ) {
    if (adding || saving) return;

    const nextCart = cart.map((item) =>
      item.key === key
        ? { ...item, unitId }
        : item
    );

    const validation = validateCart(nextCart);

    if (validation) {
      setError(validation);
      return;
    }

    setCart(nextCart);
    setError("");
  }

  // HAPUS BARANG

  function removeItem(key: string) {
    if (adding || saving) return;

    setCart((previous) =>
      previous.filter(
        (item) => item.key !== key
      )
    );

    setError("");
  }

  // PENCARIAN

  const filteredProducts = products.filter(
    (product) => {
      const keyword =
        search.toLowerCase().trim();

      return (
        product.name
          .toLowerCase()
          .includes(keyword) ||

        product.sku
          .toLowerCase()
          .includes(keyword) ||

        (product.barcode || "")
          .toLowerCase()
          .includes(keyword)
      );
    }
  );

  const filteredSales = sales.filter(
    (sale) => {
      const keyword =
        historySearch.toLowerCase().trim();

      return (
        sale.invoiceNumber
          .toLowerCase()
          .includes(keyword) ||

        (sale.customerName || "")
          .toLowerCase()
          .includes(keyword)
      );
    }
  );

  // HITUNG TOTAL KASIR

  const subtotalCents = cart.reduce(
    (total, item) => {
      const unit = item.units.find(
        (u) => u.id === item.unitId
      );

      return (
        total +
        toCents(unit?.price || 0) *
          item.quantity
      );
    },
    0
  );

  const subtotal = subtotalCents / 100;

  const discountValue =
    toCents(discount || 0) / 100;

  const totalAmount =
    Math.max(
      0,
      subtotalCents - toCents(discount || 0)
    ) / 100;

  const receivedValue =
    toCents(received || 0) / 100;

  const change =
    (toCents(receivedValue) -
      toCents(totalAmount)) / 100;

  // STATISTIK PENJUALAN

  const completedSales = sales.filter(
    (sale) => sale.status === "COMPLETED"
  );

  const totalSales = completedSales.reduce(
    (total, sale) =>
      total + Number(sale.totalAmount),
    0
  );

  const totalProfit = completedSales.reduce(
    (total, sale) =>
      total + Number(sale.netProfit),
    0
  );

  // SIMPAN PENJUALAN

  async function handleCheckout() {
    if (saving || adding || busyRef.current) {
      return;
    }

    setError("");
    setSuccess("");

    if (cart.length === 0) {
      setError("Keranjang masih kosong");
      return;
    }

    const validation = validateCart(cart);

    if (validation) {
      setError(validation);
      return;
    }

    if (
      !Number.isFinite(discountValue) ||
      discountValue < 0 ||
      discountValue > subtotal
    ) {
      setError("Diskon tidak valid");
      return;
    }

    if (
      !Number.isFinite(receivedValue) ||
      receivedValue < totalAmount ||
      receivedValue < 0
    ) {
      setError("Uang pembayaran kurang");
      return;
    }

    if (
      !confirm(
        `Simpan penjualan sebesar ${rupiah(totalAmount)}?`
      )
    ) {
      return;
    }

    busyRef.current = true;
    setSaving(true);

    try {
      const response = await fetch(
        "/api/sales",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            customerName,
            discount: discountValue,
            notes,

            items: cart.map((item) => ({
              productId: item.productId,
              unitId: item.unitId,
              quantity: item.quantity,
            })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
          "Gagal menyimpan penjualan"
        );
      }

      const savedSale: Sale = data.data;

      const actualChange =
        (toCents(receivedValue) -
          toCents(savedSale.totalAmount)) / 100;

      setSelectedSale(savedSale);

      setPayment({
        received: receivedValue,
        change: actualChange,
      });

      setCart([]);
      setCustomerName("");
      setDiscount("0");
      setReceived("");
      setNotes("");
      setSearch("");

      if (actualChange < 0) {
        setError(
          "Harga berubah saat transaksi. " +
          "Periksa kekurangan pembayaran pada nota."
        );
      } else {
        setSuccess(data.message);
      }

      await loadData();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan transaksi. Periksa riwayat sebelum mencoba lagi."
      );
    } finally {
      setSaving(false);
      busyRef.current = false;
    }
  }

  // BUKA NOTA LAMA

  function openSale(sale: Sale) {
    setPayment(null);
    setSelectedSale(sale);
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div>
        <h1 className="text-2xl font-bold md:text-3xl">
          Penjualan Offline
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Kelola transaksi kasir dan penjualan toko.
        </p>
      </div>

      {/* NOTIFIKASI */}

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-600">

          <span>{error}</span>

          <button
            onClick={() => setError("")}
            aria-label="Tutup pesan"
          >
            <X size={18} />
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
            label: "Total Penjualan",
            value: rupiah(totalSales),
            icon: Wallet,
            color: "bg-blue-100 text-blue-600",
          },
          {
            label: "Jumlah Transaksi",
            value: completedSales.length,
            icon: Receipt,
            color: "bg-purple-100 text-purple-600",
          },
          {
            label: "Laba Penjualan",
            value: rupiah(totalProfit),
            icon: TrendingUp,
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

              <h2 className="mt-2 break-words text-lg font-bold">
                {stat.value}
              </h2>

            </div>
          );
        })}

      </div>

      {/* TAB KASIR DAN RIWAYAT */}

      <div className="flex gap-2 rounded-xl bg-slate-200 p-1">

        <button
          disabled={saving || adding}
          onClick={() => setTab("cashier")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold ${
            tab === "cashier"
              ? "bg-white text-blue-600 shadow-sm"
              : "text-slate-500"
          }`}
        >
          <ShoppingCart size={18} />
          Kasir
        </button>

        <button
          disabled={saving || adding}
          onClick={() => setTab("history")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold ${
            tab === "history"
              ? "bg-white text-blue-600 shadow-sm"
              : "text-slate-500"
          }`}
        >
          <History size={18} />
          Riwayat
        </button>

      </div>

      {loading ? (

        <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">
          <LoaderCircle className="animate-spin" />
          Memuat data kasir...
        </div>

      ) : tab === "cashier" ? (

        <div className="grid items-start gap-5 xl:grid-cols-5">

          {/* DAFTAR BARANG */}

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-3">

            <h2 className="text-lg font-bold">
              Pilih Barang
            </h2>

            <form
              onSubmit={handleBarcode}
              className="flex items-center gap-2 rounded-xl border border-slate-300 px-3"
            >

              <Search
                size={20}
                className="shrink-0 text-slate-400"
              />

              <input
                ref={searchRef}
                value={search}
                disabled={saving || adding}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Nama, SKU, atau barcode..."
                className="min-w-0 flex-1 py-3 text-sm outline-none"
              />

              <button
                type="submit"
                disabled={saving || adding}
                title="Cari barcode"
                className="rounded-lg bg-blue-50 p-2 text-blue-600"
              >
                <ScanBarcode size={22} />
              </button>

            </form>

            <p className="text-xs text-slate-400">
              Scan barcode menggunakan scanner USB
              atau ketik barcode lalu tekan Enter.
            </p>

            {adding && (
              <div className="flex items-center gap-2 text-sm text-blue-600">
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
                Mengambil data barang...
              </div>
            )}

            <div className="grid max-h-[650px] grid-cols-2 gap-3 overflow-y-auto md:grid-cols-3">

              {filteredProducts.slice(0, 90).map(
                (product) => {

                  const available =
                    product.stock -
                    reservedStock(product.id);

                  return (
                    <button
                      key={product.id}
                      disabled={
                        available <= 0 ||
                        adding ||
                        saving
                      }
                      onClick={() =>
                        addProduct(product)
                      }
                      className="flex flex-col rounded-xl border border-slate-200 p-3 text-left hover:border-blue-500 hover:bg-blue-50 disabled:opacity-40"
                    >

                      <div className="mb-3 flex h-16 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                        <Package size={30} />
                      </div>

                      <h3 className="text-sm font-semibold">
                        {product.name}
                      </h3>

                      <p className="mt-1 text-xs text-slate-400">
                        {product.sku}
                      </p>

                      <p className="mt-2 text-xs text-slate-500">
                        Tersedia: {available}{" "}
                        {product.baseUnit.name}
                      </p>

                      <div className="mt-auto flex items-center justify-between gap-1 pt-3">

                        <span className="break-all text-sm font-bold text-blue-600">
                          {rupiah(
                            product.sellingPrice
                          )}
                        </span>

                        <Plus
                          size={18}
                          className="shrink-0 text-blue-600"
                        />

                      </div>

                    </button>
                  );
                }
              )}

            </div>

            {filteredProducts.length === 0 && (
              <div className="py-10 text-center text-sm text-slate-400">
                Barang tidak ditemukan
              </div>
            )}

            {filteredProducts.length > 90 && (
              <p className="text-xs text-slate-500">
                Menampilkan 90 barang pertama.
                Gunakan pencarian untuk barang lainnya.
              </p>
            )}

          </div>

          {/* KERANJANG KASIR */}

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">

            <div className="flex items-center justify-between">

              <h2 className="flex items-center gap-2 text-lg font-bold">
                <ShoppingCart size={21} />
                Keranjang
              </h2>

              <span className="rounded-lg bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                {cart.length} barang
              </span>

            </div>

            {cart.length === 0 && (
              <div className="flex flex-col items-center rounded-xl border-2 border-dashed py-10 text-slate-400">

                <ShoppingCart size={42} />

                <p className="mt-3 text-sm">
                  Keranjang masih kosong
                </p>

              </div>
            )}

            <div className="max-h-[420px] space-y-3 overflow-y-auto">

              {cart.map((item) => {

                const product = products.find(
                  (p) => p.id === item.productId
                );

                const unit = item.units.find(
                  (u) => u.id === item.unitId
                );

                const itemSubtotal =
                  toCents(unit?.price || 0) *
                  item.quantity / 100;

                return (
                  <div
                    key={item.key}
                    className="space-y-3 rounded-xl border border-slate-200 p-3"
                  >

                    <div className="flex items-start justify-between gap-2">

                      <div>
                        <h3 className="text-sm font-bold">
                          {product?.name}
                        </h3>

                        <p className="text-xs text-slate-500">
                          {rupiah(unit?.price || 0)}
                          {" / "}
                          {unit?.name}
                        </p>
                      </div>

                      <button
                        disabled={saving || adding}
                        onClick={() =>
                          removeItem(item.key)
                        }
                        title="Hapus barang"
                        className="rounded-lg bg-red-50 p-2 text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>

                    </div>

                    <select
                      disabled={saving || adding}
                      value={item.unitId}
                      onChange={(e) =>
                        changeUnit(
                          item.key,
                          Number(e.target.value)
                        )
                      }
                      className={inputClass}
                    >

                      {item.units.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          disabled={option.price <= 0}
                        >
                          {option.name}
                          {" ("}
                          {option.conversion}
                          {" "}
                          {product?.baseUnit.name}
                          {")"}
                          {" - "}
                          {rupiah(option.price)}
                        </option>
                      ))}

                    </select>

                    <div className="flex items-center gap-2">

                      <button
                        disabled={
                          saving ||
                          adding ||
                          item.quantity <= 1
                        }
                        onClick={() =>
                          changeQuantity(
                            item.key,
                            item.quantity - 1
                          )
                        }
                        className="rounded-lg border p-2 disabled:opacity-40"
                      >
                        <Minus size={16} />
                      </button>

                      <span className="min-w-8 text-center font-bold">
                        {item.quantity}
                      </span>

                      <button
                        disabled={saving || adding}
                        onClick={() =>
                          changeQuantity(
                            item.key,
                            item.quantity + 1
                          )
                        }
                        className="rounded-lg border p-2"
                      >
                        <Plus size={16} />
                      </button>

                      <span className="ml-auto text-sm font-bold">
                        {rupiah(itemSubtotal)}
                      </span>

                    </div>

                    <p className="text-xs text-slate-500">
                      Stok keluar:{" "}
                      {item.quantity *
                        (unit?.conversion || 1)}
                      {" "}
                      {product?.baseUnit.name}
                    </p>

                  </div>
                );
              })}

            </div>

            {/* DATA PELANGGAN */}

            <fieldset
              disabled={saving || adding}
              className="space-y-4"
            >

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Nama Pelanggan
                </label>

                <input
                  value={customerName}
                  maxLength={150}
                  onChange={(e) =>
                    setCustomerName(e.target.value)
                  }
                  placeholder="Umum (opsional)"
                  className={inputClass}
                />
              </div>

              <div className="flex justify-between border-t pt-4 text-sm">

                <span className="text-slate-500">
                  Subtotal
                </span>

                <span className="font-bold">
                  {rupiah(subtotal)}
                </span>

              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Diskon (Rp)
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) =>
                    setDiscount(e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              {/* TOTAL PEMBAYARAN */}

              <div className="rounded-xl bg-blue-50 p-4">

                <p className="text-sm text-blue-700">
                  Total Pembayaran
                </p>

                <h3 className="mt-1 break-words text-3xl font-bold text-blue-700">
                  {rupiah(totalAmount)}
                </h3>

              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Uang Diterima
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={received}
                  onChange={(e) =>
                    setReceived(e.target.value)
                  }
                  placeholder="Masukkan uang pelanggan"
                  className={inputClass}
                />

                <div className="mt-2 grid grid-cols-3 gap-2">

                  <button
                    onClick={() =>
                      setReceived(
                        String(totalAmount)
                      )
                    }
                    className="rounded-lg bg-slate-100 py-2 text-xs font-semibold"
                  >
                    Uang Pas
                  </button>

                  <button
                    onClick={() =>
                      setReceived("50000")
                    }
                    className="rounded-lg bg-slate-100 py-2 text-xs font-semibold"
                  >
                    50.000
                  </button>

                  <button
                    onClick={() =>
                      setReceived("100000")
                    }
                    className="rounded-lg bg-slate-100 py-2 text-xs font-semibold"
                  >
                    100.000
                  </button>

                </div>
              </div>

              <div className={`rounded-xl p-4 ${
                change >= 0
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-600"
              }`}>

                <p className="text-sm">
                  {change >= 0
                    ? "Kembalian"
                    : "Kekurangan Pembayaran"}
                </p>

                <h3 className="mt-1 text-xl font-bold">
                  {rupiah(Math.abs(change))}
                </h3>

              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Catatan
                </label>

                <textarea
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) =>
                    setNotes(e.target.value)
                  }
                  placeholder="Opsional"
                  className={inputClass}
                />
              </div>

            </fieldset>

            {/* TOMBOL CHECKOUT */}

            <button
              disabled={
                saving ||
                adding ||
                cart.length === 0 ||
                change < 0 ||
                discountValue < 0 ||
                discountValue > subtotal
              }
              onClick={handleCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 font-bold text-white hover:bg-blue-700 disabled:opacity-40"
            >

              {saving ? (
                <>
                  <LoaderCircle
                    size={20}
                    className="animate-spin"
                  />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Receipt size={20} />
                  Bayar dan Simpan
                </>
              )}

            </button>

          </div>

        </div>

      ) : (

        /* RIWAYAT PENJUALAN */

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          <div className="space-y-4 border-b p-4">

            <h2 className="text-lg font-bold">
              Riwayat Penjualan
            </h2>

            <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-3">

              <Search
                size={20}
                className="text-slate-400"
              />

              <input
                value={historySearch}
                onChange={(e) =>
                  setHistorySearch(e.target.value)
                }
                placeholder="Cari nota atau pelanggan..."
                className="w-full py-3 text-sm outline-none"
              />

            </div>

          </div>

          {filteredSales.length === 0 ? (

            <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">

              <Receipt size={48} />

              <p className="mt-3 text-sm">
                Belum ada transaksi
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
                      <th className="p-4">Pelanggan</th>
                      <th className="p-4">Total</th>
                      <th className="p-4">Modal</th>
                      <th className="p-4">Laba</th>
                      <th className="p-4">Aksi</th>
                    </tr>

                  </thead>

                  <tbody>

                    {filteredSales.map((sale) => (

                      <tr
                        key={sale.id}
                        className="border-t hover:bg-slate-50"
                      >

                        <td className="max-w-xs break-all p-4 font-semibold">
                          {sale.invoiceNumber}
                        </td>

                        <td className="p-4">
                          {formatDate(sale.createdAt)}
                        </td>

                        <td className="p-4">
                          {sale.customerName || "Umum"}
                        </td>

                        <td className="p-4 font-semibold">
                          {rupiah(sale.totalAmount)}
                        </td>

                        <td className="p-4">
                          {rupiah(sale.totalCost)}
                        </td>

                        <td className={`p-4 font-semibold ${
                          Number(sale.netProfit) >= 0
                            ? "text-green-600"
                            : "text-red-600"
                        }`}>
                          {rupiah(sale.netProfit)}
                        </td>

                        <td className="p-4">

                          <button
                            onClick={() =>
                              openSale(sale)
                            }
                            title="Lihat nota"
                            className="rounded-lg bg-blue-50 p-2 text-blue-600"
                          >
                            <Eye size={18} />
                          </button>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              {/* TAMPILAN HP */}

              <div className="divide-y lg:hidden">

                {filteredSales.map((sale) => (

                  <div
                    key={sale.id}
                    className="space-y-3 p-4"
                  >

                    <div className="flex items-start gap-3">

                      <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                        <Receipt size={24} />
                      </div>

                      <div className="min-w-0 flex-1">

                        <h3 className="font-bold">
                          {sale.customerName || "Umum"}
                        </h3>

                        <p className="break-all text-xs text-slate-500">
                          {sale.invoiceNumber}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {formatDate(sale.createdAt)}
                        </p>

                      </div>

                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">

                      <div>
                        <p className="text-xs text-slate-500">
                          Total
                        </p>

                        <p className="font-bold">
                          {rupiah(sale.totalAmount)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Laba
                        </p>

                        <p className={`font-bold ${
                          Number(sale.netProfit) >= 0
                            ? "text-green-600"
                            : "text-red-600"
                        }`}>
                          {rupiah(sale.netProfit)}
                        </p>
                      </div>

                    </div>

                    <button
                      onClick={() =>
                        openSale(sale)
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-50 py-3 text-sm font-semibold text-blue-600"
                    >
                      <Eye size={18} />
                      Lihat Nota
                    </button>

                  </div>

                ))}

              </div>

            </>

          )}

        </div>

      )}

      {/* MODAL NOTA */}

      {selectedSale && (

        <div className="receipt-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nota penjualan"
            className="receipt-modal max-h-[95dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="no-print flex items-center justify-between border-b p-4">

              <h2 className="font-bold">
                Nota Penjualan
              </h2>

              <button
                aria-label="Tutup nota"
                onClick={() => {
                  setSelectedSale(null);
                  setPayment(null);
                }}
              >
                <X size={22} />
              </button>

            </div>

            {/* ISI NOTA PELANGGAN */}

            <div
              id="print-receipt"
              className="space-y-4 p-5 font-mono text-sm text-black"
            >

              <div className="text-center">

                <h2 className="text-2xl font-bold">
                  STOCKSTORE
                </h2>

                <p>Toko Alat Tulis Kantor</p>

                <p className="mt-2">
                  NOTA PENJUALAN
                </p>

              </div>

              <div className="space-y-1 border-y border-dashed border-slate-400 py-3 text-xs">

                <p className="break-all">
                  Nota: {selectedSale.invoiceNumber}
                </p>

                <p>
                  Tanggal:{" "}
                  {formatDate(selectedSale.createdAt)}
                </p>

                <p>
                  Kasir: {selectedSale.user.name}
                </p>

                <p>
                  Pelanggan:{" "}
                  {selectedSale.customerName || "Umum"}
                </p>

                <p>Status: {selectedSale.status}</p>

              </div>

              <div className="space-y-3">

                {selectedSale.items.map((item) => (

                  <div key={item.id}>

                    <p className="font-bold">
                      {item.product.name}
                    </p>

                    <div className="flex justify-between gap-2 text-xs">

                      <span>
                        {item.quantity}{" "}
                        {item.unitName}
                        {" x "}
                        {rupiah(item.sellingPrice)}
                      </span>

                      <span>
                        {rupiah(item.subtotal)}
                      </span>

                    </div>

                  </div>

                ))}

              </div>

              <div className="space-y-2 border-t border-dashed border-slate-400 pt-3">

                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>
                    {rupiah(selectedSale.subtotal)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>
                    {rupiah(selectedSale.discount)}
                  </span>
                </div>

                <div className="flex justify-between text-base font-bold">
                  <span>TOTAL</span>
                  <span>
                    {rupiah(selectedSale.totalAmount)}
                  </span>
                </div>

                {payment && (
                  <>

                    <div className="flex justify-between">
                      <span>Bayar</span>
                      <span>
                        {rupiah(payment.received)}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span>
                        {payment.change >= 0
                          ? "Kembalian"
                          : "Kekurangan"}
                      </span>

                      <span>
                        {rupiah(
                          Math.abs(payment.change)
                        )}
                      </span>
                    </div>

                  </>
                )}

              </div>

              <div className="border-t border-dashed border-slate-400 pt-4 text-center text-xs">

                <p>Terima kasih telah berbelanja</p>

                <p className="mt-1">
                  Semoga hari Anda menyenangkan!
                </p>

              </div>

            </div>

            {/* TOMBOL CETAK */}

            <div className="no-print grid grid-cols-2 gap-3 border-t p-4">

              <button
                onClick={() => {
                  setSelectedSale(null);
                  setPayment(null);
                }}
                className="rounded-xl border py-3 text-sm font-semibold"
              >
                Tutup
              </button>

              <button
                onClick={() => window.print()}
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white"
              >
                <Printer size={18} />
                Cetak Nota
              </button>

            </div>

          </div>

        </div>

      )}

      {/* CSS KHUSUS CETAK NOTA */}

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          #print-receipt,
          #print-receipt * {
            visibility: visible !important;
          }

          .receipt-overlay {
            position: absolute !important;
            inset: 0 !important;
            display: block !important;
            padding: 0 !important;
            background: white !important;
          }

          .receipt-modal {
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }

          #print-receipt {
            width: 72mm !important;
            max-width: 100% !important;
            margin: 0 auto !important;
            padding: 2mm !important;
            color: black !important;
            background: white !important;
          }

          .no-print {
            display: none !important;
          }

          @page {
            margin: 3mm;
          }
        }
      `}</style>

    </div>
  );
}
