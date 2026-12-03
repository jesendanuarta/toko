
import MasterDataPage from "@/components/MasterDataPage";

export default function UnitsPage() {
  return (
    <MasterDataPage
      title="Satuan"
      description="Kelola satuan barang toko."
      endpoint="/api/units"
    />
  );
}
