import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { post, put, del } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

const emptyForm = { name: "", phone: "", specialty: "", is_active: true };

export default function TherapistsPage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.THERAPISTS.LIST);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModalOpen(true); };
  const openEdit = (t) => { setForm({ name: t.name, phone: t.phone || "", specialty: t.specialty || "", is_active: !!t.is_active }); setEditId(t.id); setModalOpen(true); };

  const handleSave = async () => {
    if (!form.name) return toast.error("Nama wajib diisi");
    setSaving(true);
    try {
      if (editId) await put(API_ENDPOINTS.THERAPISTS.DETAIL(editId), form);
      else await post(API_ENDPOINTS.THERAPISTS.LIST, form);
      toast.success(editId ? "Terapis diperbarui" : "Terapis ditambahkan");
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    confirmDelete(async () => { await del(API_ENDPOINTS.THERAPISTS.DETAIL(id)); toast.success("Terapis dihapus"); refetch(); });
  };

  return (
    <div>
      <PageHeader title="Manajemen Terapis" description="Kelola data terapis" action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah Terapis</button>} />
      <div className="mb-4"><SearchInput value={search} onChange={setSearch} placeholder="Cari terapis..." /></div>
      {loading ? <Loading /> : !data.length ? <EmptyState title="Belum ada terapis" action={<button onClick={openCreate} className="btn-primary">Tambah Terapis</button>} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((t) => (
              <div key={t.id} className="card">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">{t.name}</h3>
                    <p className="text-sm text-gray-500">{t.specialty || "General"}</p>
                    <p className="text-sm text-gray-400">{t.phone || "-"}</p>
                    <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs ${t.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>{t.is_active ? "Aktif" : "Nonaktif"}</span>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(t)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                    <button onClick={() => handleDelete(t.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
        </>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? "Edit Terapis" : "Tambah Terapis"}>
        <div className="space-y-4">
          <div><label className="label">Nama *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Telepon</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Spesialisasi</label><input className="input" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="Baby Massage, Baby Swim, dll" /></div>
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
