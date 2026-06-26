import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { post, put, del } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import { SimpleSelect } from "@/components/ui/AsyncSelect";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

const typeOptions = [{ value: "layanan", label: "Layanan" }, { value: "produk", label: "Produk" }];
const emptyForm = { name: "", type: "layanan", price: "", stock: 0, min_stock: 5, duration_minutes: 60, description: "", is_active: true };

export default function ServicesPage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.SERVICES.LIST);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filterType, setFilterType] = useState("");

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModalOpen(true); };
  const openEdit = (s) => {
    setForm({ name: s.name, type: s.type, price: s.price, stock: s.stock, min_stock: s.min_stock, duration_minutes: s.duration_minutes, description: s.description || "", is_active: !!s.is_active });
    setEditId(s.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.price) return toast.error("Nama dan harga wajib diisi");
    setSaving(true);
    try {
      const payload = { ...form, price: parseFloat(form.price), stock: parseInt(form.stock) || 0, min_stock: parseInt(form.min_stock) || 0, duration_minutes: parseInt(form.duration_minutes) || 0 };
      if (editId) await put(API_ENDPOINTS.SERVICES.DETAIL(editId), payload);
      else await post(API_ENDPOINTS.SERVICES.LIST, payload);
      toast.success(editId ? "Data diperbarui" : "Data ditambahkan");
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    confirmDelete(async () => { await del(API_ENDPOINTS.SERVICES.DETAIL(id)); toast.success("Data dihapus"); refetch(); });
  };

  const filtered = filterType ? data.filter((s) => s.type === filterType) : data;

  return (
    <div>
      <PageHeader title="Layanan & Produk" description="Kelola layanan dan produk untuk POS" action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah</button>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1"><SearchInput value={search} onChange={setSearch} placeholder="Cari layanan/produk..." /></div>
        <div className="flex gap-2">
          {["", "layanan", "produk"].map((t) => (
            <button key={t || "all"} onClick={() => setFilterType(t)} className={`rounded-lg px-3 py-2 text-sm capitalize ${filterType === t ? "bg-primary-500 text-white" : "bg-gray-100"}`}>{t || "Semua"}</button>
          ))}
        </div>
      </div>
      {loading ? <Loading /> : !filtered.length ? <EmptyState title="Belum ada data" action={<button onClick={openCreate} className="btn-primary">Tambah</button>} /> : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">Nama</th>
                  <th className="px-4 py-3 text-left">Tipe</th>
                  <th className="px-4 py-3 text-left">Harga</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Stok</th>
                  <th className="px-4 py-3 text-left hidden lg:table-cell">Durasi</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{s.name}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${s.type === "layanan" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>{s.type}</span></td>
                    <td className="px-4 py-3">{formatCurrency(s.price)}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{s.type === "produk" ? s.stock : "-"}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">{s.type === "layanan" ? `${s.duration_minutes} menit` : "-"}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openEdit(s)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                      <button onClick={() => handleDelete(s.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
        </>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? "Edit" : "Tambah Layanan/Produk"}>
        <div className="space-y-4">
          <div><label className="label">Nama *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <SimpleSelect label="Tipe *" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={typeOptions} />
          <div><label className="label">Harga *</label><input type="number" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
          {form.type === "produk" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Stok</label><input type="number" className="input" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
              <div><label className="label">Min. Stok</label><input type="number" className="input" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} /></div>
            </div>
          )}
          {form.type === "layanan" && (
            <div><label className="label">Durasi (menit)</label><input type="number" className="input" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} /></div>
          )}
          <div><label className="label">Deskripsi</label><textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /><span className="text-sm">Aktif</span></label>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary">Batal</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
