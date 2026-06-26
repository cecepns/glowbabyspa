import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { post, put, del } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatDate } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import DatePicker from "@/components/ui/DatePicker";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

const emptyForm = { name: "", phone: "", email: "", address: "", baby_name: "", baby_birth_date: "", notes: "" };

export default function CustomersPage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.CUSTOMERS.LIST);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModalOpen(true); };
  const openEdit = (c) => {
    setForm({ name: c.name, phone: c.phone, email: c.email || "", address: c.address || "", baby_name: c.baby_name || "", baby_birth_date: c.baby_birth_date || "", notes: c.notes || "" });
    setEditId(c.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.phone) return toast.error("Nama dan telepon wajib diisi");
    setSaving(true);
    try {
      if (editId) await put(API_ENDPOINTS.CUSTOMERS.DETAIL(editId), form);
      else await post(API_ENDPOINTS.CUSTOMERS.LIST, form);
      toast.success(editId ? "Customer diperbarui" : "Customer ditambahkan");
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    confirmDelete(async () => {
      await del(API_ENDPOINTS.CUSTOMERS.DETAIL(id));
      toast.success("Customer dihapus");
      refetch();
    });
  };

  return (
    <div>
      <PageHeader title="Customer" description="Kelola data customer" action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah Customer</button>} />
      <div className="mb-4"><SearchInput value={search} onChange={setSearch} placeholder="Cari nama, telepon, email..." /></div>
      {loading ? <Loading /> : !data.length ? <EmptyState title="Belum ada customer" description="Tambahkan customer pertama" action={<button onClick={openCreate} className="btn-primary">Tambah Customer</button>} /> : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Nama</th>
                  <th className="px-4 py-3 text-left font-medium">Telepon</th>
                  <th className="px-4 py-3 text-left font-medium hidden md:table-cell">Email</th>
                  <th className="px-4 py-3 text-left font-medium hidden lg:table-cell">Bayi</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3">{c.phone}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{c.email || "-"}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">{c.baby_name || "-"}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openEdit(c)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                      <button onClick={() => handleDelete(c.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
        </>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? "Edit Customer" : "Tambah Customer"}>
        <div className="space-y-4">
          <div><label className="label">Nama *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Telepon *</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Alamat</label><textarea className="input" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Nama Bayi</label><input className="input" value={form.baby_name} onChange={(e) => setForm({ ...form, baby_name: e.target.value })} /></div>
            <DatePicker label="Tanggal Lahir Bayi" selected={form.baby_birth_date} onChange={(d) => setForm({ ...form, baby_birth_date: d })} />
          </div>
          <div><label className="label">Catatan</label><textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary">Batal</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
