import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { post, put, del } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency, formatDate } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import DatePicker from "@/components/ui/DatePicker";
import { SimpleSelect } from "@/components/ui/AsyncSelect";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

const typeOptions = [{ value: "percent", label: "Persentase (%)" }, { value: "fixed", label: "Nominal (Rp)" }];
const emptyForm = { name: "", type: "percent", value: "", min_purchase: 0, max_discount: "", start_date: "", end_date: "", is_active: true };

export default function DiscountsPage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.DISCOUNTS.LIST);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModalOpen(true); };
  const openEdit = (d) => {
    setForm({ name: d.name, type: d.type, value: d.value, min_purchase: d.min_purchase, max_discount: d.max_discount || "", start_date: d.start_date || "", end_date: d.end_date || "", is_active: !!d.is_active });
    setEditId(d.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.value) return toast.error("Nama dan nilai diskon wajib diisi");
    setSaving(true);
    try {
      const payload = { ...form, value: parseFloat(form.value), min_purchase: parseFloat(form.min_purchase) || 0, max_discount: form.max_discount ? parseFloat(form.max_discount) : null };
      if (editId) await put(API_ENDPOINTS.DISCOUNTS.DETAIL(editId), payload);
      else await post(API_ENDPOINTS.DISCOUNTS.LIST, payload);
      toast.success(editId ? "Diskon diperbarui" : "Diskon ditambahkan");
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    confirmDelete(async () => { await del(API_ENDPOINTS.DISCOUNTS.DETAIL(id)); toast.success("Diskon dihapus"); refetch(); });
  };

  return (
    <div>
      <PageHeader title="Manajemen Diskon" description="Kelola promo dan diskon" action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah Diskon</button>} />
      <div className="mb-4"><SearchInput value={search} onChange={setSearch} placeholder="Cari diskon..." /></div>
      {loading ? <Loading /> : !data.length ? <EmptyState title="Belum ada diskon" action={<button onClick={openCreate} className="btn-primary">Tambah Diskon</button>} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((d) => (
              <div key={d.id} className="card">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">{d.name}</h3>
                    <p className="text-2xl font-bold text-primary-600">{d.type === "percent" ? `${d.value}%` : formatCurrency(d.value)}</p>
                    <p className="text-xs text-gray-500">Min. belanja: {formatCurrency(d.min_purchase)}</p>
                    {(d.start_date || d.end_date) && <p className="text-xs text-gray-400">{formatDate(d.start_date)} - {formatDate(d.end_date)}</p>}
                    <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs ${d.is_active ? "bg-green-100 text-green-700" : "bg-gray-100"}`}>{d.is_active ? "Aktif" : "Nonaktif"}</span>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(d)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                    <button onClick={() => handleDelete(d.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
        </>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? "Edit Diskon" : "Tambah Diskon"}>
        <div className="space-y-4">
          <div><label className="label">Nama *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <SimpleSelect label="Tipe *" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={typeOptions} />
          <div><label className="label">Nilai *</label><input type="number" className="input" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Min. Pembelian</label><input type="number" className="input" value={form.min_purchase} onChange={(e) => setForm({ ...form, min_purchase: e.target.value })} /></div>
            <div><label className="label">Maks. Diskon</label><input type="number" className="input" value={form.max_discount} onChange={(e) => setForm({ ...form, max_discount: e.target.value })} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <DatePicker label="Mulai" selected={form.start_date} onChange={(d) => setForm({ ...form, start_date: d })} />
            <DatePicker label="Berakhir" selected={form.end_date} onChange={(d) => setForm({ ...form, end_date: d })} />
          </div>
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
