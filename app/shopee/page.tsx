
"use client";

import {
  useState,
  useEffect,
  useCallback,
} from "react";

import {
  ShoppingBag,
  Search,
  Package,
  Plus,
  Trash2,
  Wallet,
  TrendingUp,
  Receipt,
  History,
  Eye,
  X,
  LoaderCircle,
  Save,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

// ==============================
// TYPE DATA
// ==============================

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
  costPrice: string | number;
  sellingPrice: string | number;
  shopeePrice: string | number;
  baseUnitId: number;
  baseUnit: Unit;
  isActive: boolean;
};

type ProductUnit = {
  unitId: number;
  conversion: number;
  sellingPrice: string | number;
  shopeePrice: string | number;
  unit: Unit;
};

type UnitOption = {
  id: number;
  name: string;
  conversion: number;
  sellingPrice: number;
  shopeePrice: number;
};

type CartItem = {
  key: string;
  productId: number;
  unitId: number;
  quantity: string;
  price: string;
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
  orderNumber: string | null;
  customerName: string | null;
  status: string;

  subtotal: string | number;
  discount: string | number;
  adminFee: string | number;
  serviceFee: string | number;
  otherFee: string | number;
  totalAmount: string | number;
  totalCost: string | number;
  netProfit: string | number;

  notes: string | null;
  createdAt: string;

  user: {
    id: number;
    name: string;
  };

  items: SaleItem[];
};

// ==============================
// HELPER
// ==============================

function rupiah(value: number | string) {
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

function toCents(value: number | string) {
  return Math.round(Number(value) * 100);
}

function getUnit(item: CartItem) {
  return item.units.find(
    (unit) => unit.id === item.unitId
  );
}

function getTotalFees(sale: Sale) {
  return (
    toCents(sale.adminFee) +
    toCents(sale.serviceFee) +
    toCents(sale.otherFee)
  ) / 100;
}

function getNetRevenue(sale: Sale) {
  return (
    toCents(sale.totalAmount) -
    toCents(getTotalFees(sale))
  ) / 100;
}

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

// ==============================
// HALAMAN SHOPEE
// ==============================

export default function ShopeePage() {

  const [products, setProducts] =
    useState<Product[]>([]);

  const [sales, setSales] =
    useState<Sale[]>([]);

  const [cart, setCart] =
    useState<CartItem[]>([]);

  const [search, setSearch] =
    useState("");

  const [historySearch, setHistorySearch] =
    useState("");

  const [orderNumber, setOrderNumber] =
    useState("");

  const [customerName, setCustomerName] =
    useState("");

  const [discount, setDiscount] =
    useState("0");

  const [adminFee, setAdminFee] =
    useState("0");

  const [serviceFee, setServiceFee] =
    useState("0");

  const [otherFee, setOtherFee] =
    useState("0");

  const [notes, setNotes] =
    useState("");

  const [tab, setTab] =
    useState<"new" | "history">("new");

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

  const [unitCache, setUnitCache] =
    useState<Record<number, UnitOption[]>>({});

  const disabled = adding || saving;

  // ==============================
  // LOAD DATA
  // ==============================

  const loadData = useCallback(async () => {

    setLoading(true);

    try {

      const [productResponse, saleResponse] =
        await Promise.all([

          fetch("/api/products", {
            cache: "no-store",
          }),

          fetch("/api/shopee", {
            cache: "no-store",
          }),

        ]);

      if (
        !productResponse.ok ||
        !saleResponse.ok
      ) {
        throw new Error(
          "Gagal mengambil data Shopee"
        );
      }

      const productData: Product[] =
        await productResponse.json();

      const saleData: Sale[] =
        await saleResponse.json();

      if (
        !Array.isArray(productData) ||
        !Array.isArray(saleData)
      ) {
        throw new Error(
          "Format data API tidak sesuai"
        );
      }

      setProducts(
        productData.filter(
          (product) => product.isActive !== false
        )
      );

      setSales(saleData);

      setUnitCache({});

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data"
      );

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

  // ==============================
  // AMBIL SATUAN BARANG
  // ==============================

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

        sellingPrice:
          Number(product.sellingPrice),

        shopeePrice:
          Number(product.shopeePrice),
      },

      ...data.map((item) => ({

        id: item.unitId,

        name: item.unit.name,

        conversion: item.conversion,

        sellingPrice:
          Number(item.sellingPrice),

        shopeePrice:
          Number(item.shopeePrice),

      })),

    ];

    setUnitCache((previous) => ({
      ...previous,
      [product.id]: units,
    }));

    return units;
  }

  // ==============================
  // HITUNG STOK KERANJANG
  // ==============================

  function reservedStock(
    productId: number,
    items: CartItem[] = cart
  ) {

    return items
      .filter(
        (item) => item.productId === productId
      )
      .reduce((total, item) => {

        const unit = getUnit(item);

        return (
          total +
          Number(item.quantity || 0) *
            (unit?.conversion || 1)
        );

      }, 0);

  }

  // ==============================
  // TAMBAH BARANG
  // ==============================

  async function addProduct(
    product: Product
  ) {

    if (disabled) return;

    setAdding(true);
    setError("");
    setSuccess("");

    try {

      const units =
        await getProductUnits(product);

      const availableStock =
        product.stock -
        reservedStock(product.id);

      const availableUnit = units.find(
        (unit) =>
          unit.conversion > 0 &&
          unit.conversion <= availableStock
      );

      if (!availableUnit) {
        throw new Error(
          `Stok ${product.name} tidak mencukupi`
        );
      }

      setCart((previous) => [

        ...previous,

        {
          key: crypto.randomUUID(),

          productId: product.id,

          unitId: availableUnit.id,

          quantity: "1",

          price: String(
            availableUnit.shopeePrice
          ),

          units,
        },

      ]);

      setSearch("");

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Gagal menambahkan barang"
      );

    } finally {

      setAdding(false);

    }

  }

  // ==============================
  // UBAH SATUAN
  // ==============================

  function changeUnit(
    key: string,
    unitId: number
  ) {

    if (disabled) return;

    setCart((previous) =>
      previous.map((item) => {

        if (item.key !== key) {
          return item;
        }

        const unit = item.units.find(
          (option) => option.id === unitId
        );

        return {

          ...item,

          unitId,

          price: String(
            unit?.shopeePrice || 0
          ),

        };

      })
    );

    setError("");

  }

  // ==============================
  // UBAH JUMLAH DAN HARGA
  // ==============================

  function updateItem(
    key: string,
    field: "quantity" | "price",
    value: string
  ) {

    if (disabled) return;

    setCart((previous) =>
      previous.map((item) =>
        item.key === key
          ? {
              ...item,
              [field]: value,
            }
          : item
      )
    );

    setError("");

  }

  function removeItem(key: string) {

    if (disabled) return;

    setCart((previous) =>
      previous.filter(
        (item) => item.key !== key
      )
    );

    setError("");

  }

  // ==============================
  // RESET FORM
  // ==============================

  function clearForm() {

    setCart([]);
    setOrderNumber("");
    setCustomerName("");
    setDiscount("0");
    setAdminFee("0");
    setServiceFee("0");
    setOtherFee("0");
    setNotes("");
    setSearch("");

  }

  function resetForm() {

    if (disabled) return;

    if (
      !confirm("Kosongkan pesanan ini?")
    ) {
      return;
    }

    clearForm();

    setError("");
    setSuccess("");

  }

  // ==============================
  // PENCARIAN BARANG
  // ==============================

  const filteredProducts =
    products.filter((product) => {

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

    });

  // ==============================
  // PENCARIAN RIWAYAT
  // ==============================

  const filteredSales =
    sales.filter((sale) => {

      const keyword =
        historySearch.toLowerCase().trim();

      return (

        (sale.orderNumber || "")
          .toLowerCase()
          .includes(keyword) ||

        sale.invoiceNumber
          .toLowerCase()
          .includes(keyword) ||

        (sale.customerName || "")
          .toLowerCase()
          .includes(keyword)

      );

    });

  // ==============================
  // HITUNG SUBTOTAL
  // ==============================

  const subtotalCents = cart.reduce(
    (total, item) => {

      return (
        total +
        toCents(item.price || 0) *
          Number(item.quantity || 0)
      );

    },
    0
  );

  const subtotal =
    subtotalCents / 100;

  // ==============================
  // HITUNG MODAL
  // ==============================

  const totalCostCents = cart.reduce(
    (total, item) => {

      const product = products.find(
        (p) => p.id === item.productId
      );

      const unit = getUnit(item);

      const costPerUnit =
        Number(product?.costPrice || 0) *
        (unit?.conversion || 1);

      return (
        total +
        toCents(costPerUnit) *
          Number(item.quantity || 0)
      );

    },
    0
  );

  const totalCost =
    totalCostCents / 100;

  // ==============================
  // HITUNG BIAYA SHOPEE
  // ==============================

  const discountValue =
    toCents(discount || 0) / 100;

  const adminFeeValue =
    toCents(adminFee || 0) / 100;

  const serviceFeeValue =
    toCents(serviceFee || 0) / 100;

  const otherFeeValue =
    toCents(otherFee || 0) / 100;

  const totalFeesCents =

    toCents(adminFee || 0) +

    toCents(serviceFee || 0) +

    toCents(otherFee || 0);

  const totalFees =
    totalFeesCents / 100;

  const totalAmount =

    (
      subtotalCents -
      toCents(discount || 0)
    ) / 100;

  const netRevenue =

    (
      subtotalCents -
      toCents(discount || 0) -
      totalFeesCents
    ) / 100;

  const netProfit =

    (
      subtotalCents -
      toCents(discount || 0) -
      totalFeesCents -
      totalCostCents
    ) / 100;

  const margin =
    totalAmount > 0
      ? (netProfit / totalAmount) * 100
      : 0;

  // ==============================
  // STATISTIK PENJUALAN
  // ==============================

  const completedSales = sales.filter(
    (sale) => sale.status === "COMPLETED"
  );

  const totalSales =
    completedSales.reduce(
      (total, sale) =>
        total + Number(sale.totalAmount),
      0
    );

  const totalRevenue =
    completedSales.reduce(
      (total, sale) =>
        total + getNetRevenue(sale),
      0
    );

  const totalProfit =
    completedSales.reduce(
      (total, sale) =>
        total + Number(sale.netProfit),
      0
    );

  // ==============================
  // VALIDASI TRANSAKSI
  // ==============================

  function validateOrder() {

    if (!orderNumber.trim()) {
      return "Nomor pesanan wajib diisi";
    }

    if (orderNumber.trim().length > 100) {
      return "Nomor pesanan terlalu panjang";
    }

    if (cart.length === 0) {
      return "Minimal satu barang";
    }

    if (cart.length > 100) {
      return "Maksimal 100 baris barang";
    }

    const duplicate = sales.some(
      (sale) =>
        sale.orderNumber?.toUpperCase() ===
        orderNumber.trim().toUpperCase()
    );

    if (duplicate) {
      return "Nomor pesanan sudah terdaftar";
    }

    for (const item of cart) {

      const product = products.find(
        (p) => p.id === item.productId
      );

      const unit = getUnit(item);

      const quantity =
        Number(item.quantity);

      const price =
        Number(item.price);

      if (!product || !unit) {
        return "Barang atau satuan tidak ditemukan";
      }

      if (
        !Number.isInteger(unit.conversion) ||
        unit.conversion <= 0
      ) {
        return "Konversi satuan tidak valid";
      }

      if (
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 1000000
      ) {
        return `Jumlah ${product.name} tidak valid`;
      }

      if (
        !Number.isFinite(price) ||
        price <= 0 ||
        price > 1000000000000 ||
        toCents(price) <= 0
      ) {
        return `Harga ${product.name} tidak valid`;
      }

      if (
        reservedStock(product.id) >
        product.stock
      ) {
        return `Stok ${product.name} tidak mencukupi`;
      }

    }

    const moneyValues = [

      Number(discount || 0),

      Number(adminFee || 0),

      Number(serviceFee || 0),

      Number(otherFee || 0),

    ];

    if (
      moneyValues.some(
        (value) =>
          !Number.isFinite(value) ||
          value < 0 ||
          value > 1000000000000
      )
    ) {
      return "Nominal biaya atau diskon tidak valid";
    }

    if (
      !Number.isSafeInteger(subtotalCents) ||
      !Number.isSafeInteger(totalCostCents) ||
      !Number.isSafeInteger(totalFeesCents)
    ) {
      return "Nominal transaksi terlalu besar";
    }

    if (discountValue > subtotal) {
      return "Diskon melebihi subtotal";
    }

    return "";

  }

  // ==============================
  // SIMPAN PESANAN
  // ==============================

  async function handleSave() {

    if (disabled) return;

    setError("");
    setSuccess("");

    const validation = validateOrder();

    if (validation) {
      setError(validation);
      return;
    }

    if (
      netProfit < 0 &&
      !confirm(
        "Pesanan ini mengalami kerugian. Tetap lanjutkan?"
      )
    ) {
      return;
    }

    if (
      !confirm(
        `Simpan pesanan ${orderNumber}? Stok akan langsung dikurangi. Pastikan pesanan sudah selesai dan belum pernah dicatat.`
      )
    ) {
      return;
    }

    setSaving(true);

    try {

      const response = await fetch(
        "/api/shopee",
        {

          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({

            orderNumber:
              orderNumber.trim().toUpperCase(),

            customerName,

            discount: discountValue,

            adminFee: adminFeeValue,

            serviceFee: serviceFeeValue,

            otherFee: otherFeeValue,

            notes,

            items: cart.map((item) => ({

              productId: item.productId,

              unitId: item.unitId,

              quantity: Number(item.quantity),

              specialPrice: Number(item.price),

            })),

          }),

        }
      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(
          data.message ||
          "Gagal menyimpan pesanan"
        );

      }

      setSelectedSale(data.data);

      clearForm();

      setSuccess(
        data.message ||
        "Pesanan berhasil disimpan"
      );

      await loadData();

    } catch (err) {

      setError(

        (
          err instanceof Error
            ? err.message
            : "Gagal menyimpan pesanan"
        ) +

        ". Periksa riwayat sebelum mencoba kembali."

      );

    } finally {

      setSaving(false);

    }

  }

  // ==============================
  // TAMPILAN HALAMAN
  // ==============================

  return (

    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div className="flex items-center gap-3">

          <div className="rounded-2xl bg-orange-100 p-3 text-orange-600">

            <ShoppingBag size={30} />

          </div>

          <div>

            <h1 className="text-2xl font-bold md:text-3xl">
              Penjualan Shopee
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Kelola pesanan dan keuntungan marketplace.
            </p>

          </div>

        </div>

        <button
          disabled={
            loading ||
            disabled ||
            cart.length > 0
          }
          onClick={() => void loadData()}
          className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-sm font-semibold disabled:opacity-40"
        >

          <RefreshCw size={18} />

          Refresh

        </button>

      </div>

      {/* NOTIFIKASI */}

      {error && (

        <div className="flex items-start justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">

          <span>{error}</span>

          <button onClick={() => setError("")}>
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

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        {[

          {
            label: "Total Pesanan",
            value: completedSales.length,
            icon: ShoppingBag,
            color: "bg-orange-100 text-orange-600",
          },

          {
            label: "Total Penjualan",
            value: rupiah(totalSales),
            icon: Receipt,
            color: "bg-blue-100 text-blue-600",
          },

          {
            label: "Dana Bersih",
            value: rupiah(totalRevenue),
            icon: Wallet,
            color: "bg-purple-100 text-purple-600",
          },

          {
            label: "Total Keuntungan",
            value: rupiah(totalProfit),
            icon: TrendingUp,
            color: "bg-green-100 text-green-600",
          },

        ].map((stat) => {

          const Icon = stat.icon;

          return (

            <div
              key={stat.label}
              className={cardClass}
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

      {/* TAB */}

      <div className="flex gap-2 rounded-xl bg-slate-200 p-1">

        <button
          disabled={disabled}
          onClick={() => setTab("new")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold ${
            tab === "new"
              ? "bg-white text-orange-600 shadow-sm"
              : "text-slate-500"
          }`}
        >

          <Plus size={18} />

          Pesanan Baru

        </button>

        <button
          disabled={disabled}
          onClick={() => setTab("history")}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold ${
            tab === "history"
              ? "bg-white text-orange-600 shadow-sm"
              : "text-slate-500"
          }`}
        >

          <History size={18} />

          Riwayat Pesanan

        </button>

      </div>

      {loading ? (

        <div className="flex min-h-60 items-center justify-center gap-2 text-slate-500">

          <LoaderCircle className="animate-spin" />

          Memuat data Shopee...

        </div>

      ) : tab === "new" ? (

        <>

          {/* INFORMASI PESANAN */}

          <div className={`${cardClass} space-y-4`}>

            <h2 className="text-lg font-bold">
              Informasi Pesanan
            </h2>

            <div className="rounded-xl bg-orange-50 p-3 text-xs text-orange-700">

              Catat hanya pesanan yang sudah selesai
              dan belum pernah dikurangi stoknya.

            </div>

            <fieldset
              disabled={disabled}
              className="grid gap-4 md:grid-cols-2"
            >

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Nomor Pesanan Shopee *
                </label>

                <input
                  value={orderNumber}
                  maxLength={100}
                  onChange={(e) =>
                    setOrderNumber(
                      e.target.value.toUpperCase()
                    )
                  }
                  placeholder="Masukkan nomor pesanan"
                  className={inputClass}
                />

              </div>

              <div>

                <label className="mb-2 block text-sm font-semibold">
                  Nama Pembeli
                </label>

                <input
                  value={customerName}
                  maxLength={150}
                  onChange={(e) =>
                    setCustomerName(e.target.value)
                  }
                  placeholder="Username Shopee (opsional)"
                  className={inputClass}
                />

              </div>

            </fieldset>

          </div>

          <div className="grid items-start gap-5 xl:grid-cols-5">

            {/* DAFTAR BARANG */}

            <div className={`${cardClass} space-y-4 xl:col-span-2`}>

              <h2 className="text-lg font-bold">
                Pilih Barang
              </h2>

              <div className="flex items-center gap-2 rounded-xl border border-slate-300 px-3">

                <Search
                  size={20}
                  className="shrink-0 text-slate-400"
                />

                <input
                  value={search}
                  disabled={disabled}
                  onChange={(e) =>
                    setSearch(e.target.value)
                  }
                  placeholder="Nama, SKU, atau barcode..."
                  className="min-w-0 flex-1 py-3 text-sm outline-none"
                />

              </div>

              {adding && (

                <div className="flex items-center gap-2 text-sm text-orange-600">

                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />

                  Mengambil satuan barang...

                </div>

              )}

              <div className="max-h-[750px] space-y-3 overflow-y-auto">

                {filteredProducts
                  .slice(0, 60)
                  .map((product) => {

                    const available =
                      product.stock -
                      reservedStock(product.id);

                    return (

                      <div
                        key={product.id}
                        className="rounded-xl border border-slate-200 p-3"
                      >

                        <div className="flex items-start gap-3">

                          <div className="rounded-xl bg-slate-100 p-3 text-slate-400">

                            <Package size={26} />

                          </div>

                          <div className="min-w-0 flex-1">

                            <h3 className="text-sm font-bold">
                              {product.name}
                            </h3>

                            <p className="text-xs text-slate-400">
                              {product.sku}
                            </p>

                            <p className={`mt-1 text-xs font-semibold ${
                              available > 0
                                ? "text-green-600"
                                : "text-red-600"
                            }`}>

                              Stok: {available}{" "}
                              {product.baseUnit.name}

                            </p>

                          </div>

                        </div>

                        <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3 text-xs">

                          <div className="flex justify-between">

                            <span>Harga Modal</span>

                            <span>
                              {rupiah(product.costPrice)}
                            </span>

                          </div>

                          <div className="flex justify-between">

                            <span>Harga Normal</span>

                            <span>
                              {rupiah(product.sellingPrice)}
                            </span>

                          </div>

                          <div className="flex justify-between">

                            <span>Harga Shopee</span>

                            <span className="font-bold text-orange-600">
                              {rupiah(product.shopeePrice)}
                            </span>

                          </div>

                        </div>

                        <button
                          disabled={
                            disabled ||
                            available <= 0
                          }
                          onClick={() =>
                            void addProduct(product)
                          }
                          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-orange-50 py-2 text-sm font-semibold text-orange-600 hover:bg-orange-100 disabled:opacity-40"
                        >

                          <Plus size={17} />

                          Tambah Barang

                        </button>

                      </div>

                    );

                  })}

              </div>

              {filteredProducts.length === 0 && (

                <div className="py-10 text-center text-sm text-slate-400">
                  Barang tidak ditemukan
                </div>

              )}

              {filteredProducts.length > 60 && (

                <p className="text-xs text-slate-500">

                  Menampilkan 60 barang pertama.
                  Gunakan pencarian untuk barang lainnya.

                </p>

              )}

            </div>

            {/* DETAIL PESANAN */}

            <div className={`${cardClass} space-y-4 xl:col-span-3`}>

              <div className="flex items-center justify-between gap-2">

                <h2 className="text-lg font-bold">
                  Detail Pesanan
                </h2>

                <button
                  disabled={disabled}
                  onClick={resetForm}
                  className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600"
                >
                  Kosongkan
                </button>

              </div>

              {cart.length === 0 && (

                <div className="flex flex-col items-center rounded-xl border-2 border-dashed py-10 text-slate-400">

                  <ShoppingBag size={42} />

                  <p className="mt-3 text-sm">
                    Belum ada barang dalam pesanan
                  </p>

                </div>

              )}

              <div className="space-y-3">

                {cart.map((item) => {

                  const product = products.find(
                    (p) => p.id === item.productId
                  );

                  const unit = getUnit(item);

                  const quantity =
                    Number(item.quantity || 0);

                  const price =
                    Number(item.price || 0);

                  const costPerUnit =
                    Number(product?.costPrice || 0) *
                    (unit?.conversion || 1);

                  const itemSubtotal =
                    toCents(price) *
                    quantity / 100;

                  const itemProfit =
                    (
                      toCents(price) -
                      toCents(costPerUnit)
                    ) *
                    quantity / 100;

                  const remainingStock =
                    (product?.stock || 0) -
                    reservedStock(item.productId);

                  return (

                    <div
                      key={item.key}
                      className="space-y-3 rounded-xl border border-slate-200 p-3"
                    >

                      <div className="flex items-start justify-between gap-2">

                        <div>

                          <h3 className="font-bold">
                            {product?.name}
                          </h3>

                          <p className="text-xs text-slate-500">
                            {product?.sku}
                          </p>

                          <p className="mt-1 text-xs text-green-600">

                            Stok: {product?.stock}{" "}
                            {product?.baseUnit.name}

                          </p>

                        </div>

                        <button
                          disabled={disabled}
                          onClick={() =>
                            removeItem(item.key)
                          }
                          className="rounded-lg bg-red-50 p-2 text-red-600"
                        >

                          <Trash2 size={17} />

                        </button>

                      </div>

                      {/* SATUAN */}

                      <div>

                        <label className="mb-1 block text-xs font-semibold">
                          Satuan
                        </label>

                        <select
                          disabled={disabled}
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
                            >

                              {option.name}
                              {" ("}
                              {option.conversion}
                              {" "}
                              {product?.baseUnit.name}
                              {")"}

                            </option>

                          ))}

                        </select>

                      </div>

                      {/* INFORMASI HARGA */}

                      <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs">

                        <div className="flex justify-between">

                          <span>Harga Modal</span>

                          <span className="font-semibold">
                            {rupiah(costPerUnit)}
                          </span>

                        </div>

                        <div className="flex justify-between">

                          <span>Harga Normal</span>

                          <span className="font-semibold">
                            {rupiah(unit?.sellingPrice || 0)}
                          </span>

                        </div>

                        <div className="flex justify-between">

                          <span>Harga Shopee</span>

                          <span className="font-bold text-orange-600">
                            {rupiah(unit?.shopeePrice || 0)}
                          </span>

                        </div>

                      </div>

                      {/* JUMLAH DAN HARGA TRANSAKSI */}

                      <div className="grid grid-cols-2 gap-3">

                        <div>

                          <label className="mb-1 block text-xs font-semibold">
                            Jumlah
                          </label>

                          <input
                            type="number"
                            min="1"
                            max="1000000"
                            step="1"
                            disabled={disabled}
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

                        <div>

                          <label className="mb-1 block text-xs font-semibold">
                            Harga Transaksi / {unit?.name}
                          </label>

                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            max="1000000000000"
                            disabled={disabled}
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

                      <button
                        disabled={disabled}
                        onClick={() =>
                          updateItem(
                            item.key,
                            "price",
                            String(unit?.shopeePrice || 0)
                          )
                        }
                        className="text-xs font-semibold text-orange-600"
                      >
                        Gunakan kembali harga Shopee
                      </button>

                      {price <= 0 && (

                        <p className="rounded-lg bg-red-50 p-2 text-xs text-red-600">
                          Harga transaksi harus lebih dari Rp0.
                        </p>

                      )}

                      {price > 0 &&
                        price < costPerUnit && (

                        <div className="flex items-center gap-2 rounded-lg bg-red-50 p-2 text-xs text-red-600">

                          <AlertTriangle size={16} />

                          Harga jual di bawah modal!

                        </div>

                      )}

                      {remainingStock < 0 && (

                        <p className="rounded-lg bg-red-50 p-2 text-xs text-red-600">
                          Stok barang tidak mencukupi!
                        </p>

                      )}

                      <div className="space-y-2 border-t pt-3 text-xs">

                        <div className="flex justify-between">

                          <span className="text-slate-500">
                            Stok Keluar
                          </span>

                          <span>

                            {quantity *
                              (unit?.conversion || 1)}

                            {" "}
                            {product?.baseUnit.name}

                          </span>

                        </div>

                        <div className="flex justify-between">

                          <span className="text-slate-500">
                            Sisa Stok
                          </span>

                          <span className={
                            remainingStock < 0
                              ? "text-red-600"
                              : ""
                          }>

                            {remainingStock}{" "}
                            {product?.baseUnit.name}

                          </span>

                        </div>

                        <div className="flex justify-between">

                          <span className="text-slate-500">
                            Laba Sebelum Potongan
                          </span>

                          <span className={`font-bold ${
                            itemProfit >= 0
                              ? "text-green-600"
                              : "text-red-600"
                          }`}>

                            {rupiah(itemProfit)}

                          </span>

                        </div>

                        <div className="flex justify-between text-sm">

                          <span className="font-semibold">
                            Subtotal
                          </span>

                          <span className="font-bold text-orange-600">
                            {rupiah(itemSubtotal)}
                          </span>

                        </div>

                      </div>

                    </div>

                  );

                })}

              </div>

              {/* BIAYA SHOPEE */}

              <fieldset
                disabled={disabled}
                className="space-y-4 border-t pt-4"
              >

                <h2 className="text-lg font-bold">
                  Potongan Shopee
                </h2>

                <p className="text-xs text-slate-500">

                  Masukkan biaya aktual pesanan dalam
                  rupiah, bukan persentase.

                </p>

                <div className="grid grid-cols-2 gap-3">

                  {[

                    {
                      label: "Diskon Penjual",
                      value: discount,
                      setter: setDiscount,
                    },

                    {
                      label: "Biaya Admin",
                      value: adminFee,
                      setter: setAdminFee,
                    },

                    {
                      label: "Biaya Layanan",
                      value: serviceFee,
                      setter: setServiceFee,
                    },

                    {
                      label: "Biaya Lainnya",
                      value: otherFee,
                      setter: setOtherFee,
                    },

                  ].map((field) => (

                    <div key={field.label}>

                      <label className="mb-2 block text-xs font-semibold">
                        {field.label} (Rp)
                      </label>

                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        max="1000000000000"
                        value={field.value}
                        onChange={(e) =>
                          field.setter(e.target.value)
                        }
                        className={inputClass}
                      />

                    </div>

                  ))}

                </div>

                <div>

                  <label className="mb-2 block text-sm font-semibold">
                    Catatan Pesanan
                  </label>

                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(e) =>
                      setNotes(e.target.value)
                    }
                    placeholder="Catatan tambahan (opsional)"
                    className={inputClass}
                  />

                </div>

              </fieldset>

              {/* RINGKASAN KEUANGAN */}

              <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">

                <h3 className="font-bold">
                  Ringkasan Keuangan
                </h3>

                <div className="flex justify-between">

                  <span>Subtotal Penjualan</span>

                  <span className="font-semibold">
                    {rupiah(subtotal)}
                  </span>

                </div>

                <div className="flex justify-between">

                  <span>Diskon Penjual</span>

                  <span className="text-red-600">
                    - {rupiah(discountValue)}
                  </span>

                </div>

                <div className="flex justify-between">

                  <span>Total Penjualan</span>

                  <span className="font-semibold">
                    {rupiah(totalAmount)}
                  </span>

                </div>

                <div className="flex justify-between">

                  <span>Total Biaya Shopee</span>

                  <span className="text-red-600">
                    - {rupiah(totalFees)}
                  </span>

                </div>

                <div className="flex justify-between">

                  <span>Total Modal</span>

                  <span>
                    {rupiah(totalCost)}
                  </span>

                </div>

                <div className="border-t pt-3">

                  <p className="text-xs text-slate-500">
                    Estimasi Dana Bersih Diterima
                  </p>

                  <h3 className="mt-1 break-words text-2xl font-bold text-orange-600">
                    {rupiah(netRevenue)}
                  </h3>

                </div>

              </div>

              {/* LABA */}

              <div className={`rounded-xl p-4 ${
                netProfit >= 0
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}>

                <div className="flex items-center gap-2">

                  <TrendingUp size={20} />

                  <p className="text-sm font-semibold">
                    Estimasi Keuntungan
                  </p>

                </div>

                <h3 className="mt-2 break-words text-3xl font-bold">
                  {rupiah(netProfit)}
                </h3>

                <p className="mt-1 text-xs">
                  Margin: {margin.toFixed(2)}%
                </p>

              </div>

              {/* SIMPAN */}

              <button
                disabled={
                  disabled ||
                  cart.length === 0 ||
                  !orderNumber.trim()
                }
                onClick={() => void handleSave()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-4 font-bold text-white hover:bg-orange-700 disabled:opacity-40"
              >

                {saving ? (

                  <>

                    <LoaderCircle
                      size={20}
                      className="animate-spin"
                    />

                    Menyimpan Pesanan...

                  </>

                ) : (

                  <>

                    <Save size={20} />

                    Simpan Pesanan Shopee

                  </>

                )}

              </button>

            </div>

          </div>

        </>

      ) : (

        /* ==============================
           RIWAYAT PESANAN
        ============================== */

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          <div className="space-y-4 border-b p-4">

            <h2 className="text-lg font-bold">
              Riwayat Pesanan Shopee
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
                placeholder="Cari nomor pesanan atau pembeli..."
                className="w-full py-3 text-sm outline-none"
              />

            </div>

          </div>

          {filteredSales.length === 0 ? (

            <div className="flex min-h-60 flex-col items-center justify-center text-slate-400">

              <ShoppingBag size={48} />

              <p className="mt-3 text-sm">
                Belum ada pesanan
              </p>

            </div>

          ) : (

            <>

              {/* TABEL DESKTOP */}

              <div className="hidden overflow-x-auto lg:block">

                <table className="w-full text-left text-sm">

                  <thead className="bg-slate-50">

                    <tr>

                      <th className="p-4">
                        Nomor Pesanan
                      </th>

                      <th className="p-4">
                        Tanggal
                      </th>

                      <th className="p-4">
                        Pembeli
                      </th>

                      <th className="p-4">
                        Penjualan
                      </th>

                      <th className="p-4">
                        Biaya
                      </th>

                      <th className="p-4">
                        Dana Bersih
                      </th>

                      <th className="p-4">
                        Laba
                      </th>

                      <th className="p-4">
                        Status
                      </th>

                      <th className="p-4">
                        Aksi
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {filteredSales.map((sale) => (

                      <tr
                        key={sale.id}
                        className="border-t hover:bg-slate-50"
                      >

                        <td className="p-4 font-semibold">
                          {sale.orderNumber || "-"}
                        </td>

                        <td className="p-4">
                          {formatDate(sale.createdAt)}
                        </td>

                        <td className="p-4">
                          {sale.customerName || "-"}
                        </td>

                        <td className="p-4">
                          {rupiah(sale.totalAmount)}
                        </td>

                        <td className="p-4 text-red-600">
                          {rupiah(getTotalFees(sale))}
                        </td>

                        <td className="p-4 font-semibold">
                          {rupiah(getNetRevenue(sale))}
                        </td>

                        <td className={`p-4 font-bold ${
                          Number(sale.netProfit) >= 0
                            ? "text-green-600"
                            : "text-red-600"
                        }`}>

                          {rupiah(sale.netProfit)}

                        </td>

                        <td className="p-4">

                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            sale.status === "COMPLETED"
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}>

                            {sale.status === "COMPLETED"
                              ? "Selesai"
                              : sale.status}

                          </span>

                        </td>

                        <td className="p-4">

                          <button
                            onClick={() =>
                              setSelectedSale(sale)
                            }
                            className="rounded-lg bg-orange-50 p-2 text-orange-600"
                          >

                            <Eye size={18} />

                          </button>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              {/* TAMPILAN MOBILE */}

              <div className="divide-y lg:hidden">

                {filteredSales.map((sale) => (

                  <div
                    key={sale.id}
                    className="space-y-3 p-4"
                  >

                    <div className="flex items-start gap-3">

                      <div className="rounded-xl bg-orange-100 p-3 text-orange-600">

                        <ShoppingBag size={24} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <h3 className="break-all font-bold">
                          {sale.orderNumber || "-"}
                        </h3>

                        <p className="text-xs text-slate-500">
                          {sale.customerName || "Pembeli Shopee"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {formatDate(sale.createdAt)}
                        </p>

                        <p className="mt-1 text-xs font-semibold">

                          {sale.status === "COMPLETED"
                            ? "Selesai"
                            : sale.status}

                        </p>

                      </div>

                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">

                      <div>

                        <p className="text-xs text-slate-500">
                          Penjualan
                        </p>

                        <p className="font-bold">
                          {rupiah(sale.totalAmount)}
                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-slate-500">
                          Biaya Shopee
                        </p>

                        <p className="font-semibold text-red-600">
                          {rupiah(getTotalFees(sale))}
                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-slate-500">
                          Dana Bersih
                        </p>

                        <p className="font-bold">
                          {rupiah(getNetRevenue(sale))}
                        </p>

                      </div>

                      <div>

                        <p className="text-xs text-slate-500">
                          Keuntungan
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
                        setSelectedSale(sale)
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-50 py-3 text-sm font-semibold text-orange-600"
                    >

                      <Eye size={18} />

                      Lihat Detail

                    </button>

                  </div>

                ))}

              </div>

            </>

          )}

        </div>

      )}

      {/* ==============================
          MODAL DETAIL PESANAN
      ============================== */}

      {selectedSale && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Pesanan Shopee"
            className="max-h-[95dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            <div className="sticky top-0 flex items-center justify-between border-b bg-white p-4">

              <h2 className="font-bold">
                Detail Pesanan Shopee
              </h2>

              <button
                onClick={() =>
                  setSelectedSale(null)
                }
              >

                <X size={22} />

              </button>

            </div>

            <div className="space-y-5 p-4">

              <div className="rounded-xl bg-orange-50 p-4">

                <p className="text-xs text-orange-600">
                  Nomor Pesanan
                </p>

                <h3 className="mt-1 break-all text-lg font-bold text-orange-700">
                  {selectedSale.orderNumber}
                </h3>

                <p className="mt-2 text-xs text-slate-500">
                  {formatDate(selectedSale.createdAt)}
                </p>

              </div>

              <div className="space-y-2 text-sm">

                <div className="flex justify-between gap-3">

                  <span className="text-slate-500">
                    Pembeli
                  </span>

                  <span>
                    {selectedSale.customerName || "-"}
                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-slate-500">
                    Dicatat oleh
                  </span>

                  <span>
                    {selectedSale.user.name}
                  </span>

                </div>

                <div className="flex justify-between gap-3">

                  <span className="text-slate-500">
                    Status
                  </span>

                  <span>
                    {selectedSale.status === "COMPLETED"
                      ? "Selesai"
                      : selectedSale.status}
                  </span>

                </div>

              </div>

              {/* BARANG PESANAN */}

              <div className="space-y-3">

                <h3 className="font-bold">
                  Daftar Barang
                </h3>

                {selectedSale.items.map((item) => (

                  <div
                    key={item.id}
                    className="space-y-2 rounded-xl border p-3 text-sm"
                  >

                    <h4 className="font-semibold">
                      {item.product.name}
                    </h4>

                    <p className="text-xs text-slate-500">
                      {item.product.sku}
                    </p>

                    <div className="flex justify-between gap-2">

                      <span>

                        {item.quantity}{" "}
                        {item.unitName}{" x "}
                        {rupiah(item.sellingPrice)}

                      </span>

                      <span className="font-bold">
                        {rupiah(item.subtotal)}
                      </span>

                    </div>

                    <div className="flex justify-between text-xs text-slate-500">

                      <span>Modal Barang</span>

                      <span>

                        {rupiah(
                          Number(item.costPrice) *
                          item.quantity
                        )}

                      </span>

                    </div>

                    <p className="text-xs text-slate-500">

                      Stok keluar:
                      {" "}
                      {item.baseQuantity}
                      {" satuan dasar"}

                    </p>

                  </div>

                ))}

              </div>

              {/* DETAIL KEUANGAN */}

              <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">

                {[

                  {
                    label: "Subtotal",
                    value: selectedSale.subtotal,
                  },

                  {
                    label: "Diskon Penjual",
                    value: selectedSale.discount,
                  },

                  {
                    label: "Total Penjualan",
                    value: selectedSale.totalAmount,
                  },

                  {
                    label: "Biaya Admin",
                    value: selectedSale.adminFee,
                  },

                  {
                    label: "Biaya Layanan",
                    value: selectedSale.serviceFee,
                  },

                  {
                    label: "Biaya Lainnya",
                    value: selectedSale.otherFee,
                  },

                  {
                    label: "Total Biaya Shopee",
                    value: getTotalFees(selectedSale),
                  },

                  {
                    label: "Total Modal",
                    value: selectedSale.totalCost,
                  },

                ].map((field) => (

                  <div
                    key={field.label}
                    className="flex justify-between gap-3"
                  >

                    <span className="text-slate-500">
                      {field.label}
                    </span>

                    <span className="font-semibold">
                      {rupiah(field.value)}
                    </span>

                  </div>

                ))}

                <div className="flex justify-between border-t pt-3 font-bold">

                  <span>Dana Bersih</span>

                  <span className="text-orange-600">
                    {rupiah(getNetRevenue(selectedSale))}
                  </span>

                </div>

                <div className="flex justify-between font-bold">

                  <span>Keuntungan</span>

                  <span className={
                    Number(selectedSale.netProfit) >= 0
                      ? "text-green-600"
                      : "text-red-600"
                  }>

                    {rupiah(selectedSale.netProfit)}

                  </span>

                </div>

              </div>

              {selectedSale.notes && (

                <div className="rounded-xl border p-3">

                  <p className="text-xs font-semibold">
                    Catatan
                  </p>

                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                    {selectedSale.notes}
                  </p>

                </div>

              )}

              <button
                onClick={() =>
                  setSelectedSale(null)
                }
                className="w-full rounded-xl bg-orange-600 py-3 font-semibold text-white"
              >
                Tutup Detail
              </button>

            </div>

          </div>

        </div>

      )}

    </div>

  );

}
