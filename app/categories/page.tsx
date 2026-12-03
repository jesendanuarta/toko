
import MasterDataPage from "@/components/MasterDataPage";

export default function CategoriesPage() {
  return (
    <MasterDataPage
      title="Kategori"
      description="Kelola kategori barang toko."
      endpoint="/api/categories"
    />
  );
}
