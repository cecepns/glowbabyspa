import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { post, put, del } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatDate, ATTENDANCE_STATUS } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import DatePicker from "@/components/ui/DatePicker";
import AsyncSelect, { SimpleSelect } from "@/components/ui/AsyncSelect";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

const statusOptions = Object.entries(ATTENDANCE_STATUS).map(([value, { label }]) => ({ value, label }));
const emptyForm = { therapist_id: null, attendance_date: "", check_in: "", check_out: "", status: "hadir", notes: "" };

export default function AttendancePage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.THERAPIST_ATTENDANCE.LIST);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModalOpen(true); };
  const openEdit = (a) => {
    setForm({
      therapist_id: { value: a.therapist_id, label: a.therapist_name },
      attendance_date: a.attendance_date, check_in: a.check_in?.slice(0, 5) || "", check_out: a.check_out?.slice(0, 5) || "",
      status: a.status, notes: a.notes || "",
    });
    setEditId(a.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.therapist_id || !form.attendance_date) return toast.error("Terapis dan tanggal wajib diisi");
    setSaving(true);
    const payload = {
      therapist_id: form.therapist_id.value, attendance_date: form.attendance_date,
      check_in: form.check_in || null, check_out: form.check_out || null, status: form.status, notes: form.notes,
    };
    try {
      if (editId) await put(API_ENDPOINTS.THERAPIST_ATTENDANCE.DETAIL(editId), payload);
      else await post(API_ENDPOINTS.THERAPIST_ATTENDANCE.LIST, payload);
      toast.success(editId ? "Absensi diperbarui" : "Absensi ditambahkan");
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    confirmDelete(async () => { await del(API_ENDPOINTS.THERAPIST_ATTENDANCE.DETAIL(id)); toast.success("Absensi dihapus"); refetch(); });
  };

  return (
    <div>
      <PageHeader title="Absensi Terapis" description="Catat kehadiran terapis" action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah Absensi</button>} />
      <div className="mb-4"><SearchInput value={search} onChange={setSearch} placeholder="Cari terapis..." /></div>
      {loading ? <Loading /> : !data.length ? <EmptyState title="Belum ada data absensi" action={<button onClick={openCreate} className="btn-primary">Tambah Absensi</button>} /> : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">Terapis</th>
                  <th className="px-4 py-3 text-left">Tanggal</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Check In</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Check Out</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{a.therapist_name}</td>
                    <td className="px-4 py-3">{formatDate(a.attendance_date)}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{a.check_in?.slice(0, 5) || "-"}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{a.check_out?.slice(0, 5) || "-"}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${ATTENDANCE_STATUS[a.status]?.color}`}>{ATTENDANCE_STATUS[a.status]?.label}</span></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openEdit(a)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                      <button onClick={() => handleDelete(a.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
        </>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? "Edit Absensi" : "Tambah Absensi"}>
        <div className="space-y-4">
          <AsyncSelect label="Terapis *" value={form.therapist_id} onChange={(v) => setForm({ ...form, therapist_id: v })} endpoint={API_ENDPOINTS.THERAPISTS.LIST} params={{ is_active: true }} />
          <DatePicker label="Tanggal *" selected={form.attendance_date} onChange={(d) => setForm({ ...form, attendance_date: d })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Check In</label><input type="time" className="input" value={form.check_in} onChange={(e) => setForm({ ...form, check_in: e.target.value })} /></div>
            <div><label className="label">Check Out</label><input type="time" className="input" value={form.check_out} onChange={(e) => setForm({ ...form, check_out: e.target.value })} /></div>
          </div>
          <SimpleSelect label="Status" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={statusOptions} />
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
