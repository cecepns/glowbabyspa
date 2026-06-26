import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { post, put, del, patch } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatDate, formatTime, BOOKING_STATUS } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import DatePicker, { TimePicker } from "@/components/ui/DatePicker";
import AsyncSelect, { SimpleSelect } from "@/components/ui/AsyncSelect";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

const statusOptions = Object.entries(BOOKING_STATUS).map(([value, { label }]) => ({ value, label }));
const emptyForm = { customer_id: null, service_id: null, therapist_id: null, booking_date: "", booking_time: "", status: "booked", notes: "" };

export default function BookingsPage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.BOOKINGS.LIST);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setForm(emptyForm); setEditId(null); setModalOpen(true); };
  const openEdit = (b) => {
    setForm({
      customer_id: { value: b.customer_id, label: b.customer_name },
      service_id: { value: b.service_id, label: b.service_name },
      therapist_id: b.therapist_id ? { value: b.therapist_id, label: b.therapist_name } : null,
      booking_date: b.booking_date, booking_time: b.booking_time?.slice(0, 5), status: b.status, notes: b.notes || "",
    });
    setEditId(b.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.customer_id || !form.service_id || !form.booking_date || !form.booking_time) return toast.error("Data booking tidak lengkap");
    setSaving(true);
    const payload = {
      customer_id: form.customer_id.value, service_id: form.service_id.value,
      therapist_id: form.therapist_id?.value || null, booking_date: form.booking_date,
      booking_time: form.booking_time, status: form.status, notes: form.notes,
    };
    try {
      if (editId) await put(API_ENDPOINTS.BOOKINGS.DETAIL(editId), payload);
      else await post(API_ENDPOINTS.BOOKINGS.LIST, payload);
      toast.success(editId ? "Booking diperbarui" : "Booking ditambahkan");
      setModalOpen(false);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await patch(API_ENDPOINTS.BOOKINGS.STATUS(id), { status });
      toast.success("Status diperbarui");
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal update status");
    }
  };

  const handleDelete = (id) => {
    confirmDelete(async () => { await del(API_ENDPOINTS.BOOKINGS.DETAIL(id)); toast.success("Booking dihapus"); refetch(); });
  };

  return (
    <div>
      <PageHeader title="Jadwal Booking" description="Kelola jadwal booking customer" action={<button onClick={openCreate} className="btn-primary"><Plus className="h-4 w-4" /> Tambah Booking</button>} />
      <div className="mb-4"><SearchInput value={search} onChange={setSearch} placeholder="Cari customer, layanan..." /></div>
      {loading ? <Loading /> : !data.length ? <EmptyState title="Belum ada booking" action={<button onClick={openCreate} className="btn-primary">Tambah Booking</button>} /> : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Layanan</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Terapis</th>
                  <th className="px-4 py-3 text-left">Tanggal</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3"><p className="font-medium">{b.customer_name}</p><p className="text-xs text-gray-500">{b.customer_phone}</p></td>
                    <td className="px-4 py-3">{b.service_name}</td>
                    <td className="px-4 py-3 hidden md:table-cell">{b.therapist_name || "-"}</td>
                    <td className="px-4 py-3"><p>{formatDate(b.booking_date)}</p><p className="text-xs text-gray-500">{formatTime(b.booking_time)}</p></td>
                    <td className="px-4 py-3">
                      <select value={b.status} onChange={(e) => handleStatusChange(b.id, e.target.value)} className={`rounded-full px-2 py-1 text-xs font-medium border-0 ${BOOKING_STATUS[b.status]?.color}`}>
                        {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openEdit(b)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                      <button onClick={() => handleDelete(b.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
        </>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? "Edit Booking" : "Tambah Booking"} size="lg">
        <div className="space-y-4">
          <AsyncSelect label="Customer *" value={form.customer_id} onChange={(v) => setForm({ ...form, customer_id: v })} endpoint={API_ENDPOINTS.CUSTOMERS.LIST} mapOption={(c) => ({ value: c.id, label: `${c.name} (${c.phone})` })} />
          <AsyncSelect label="Layanan *" value={form.service_id} onChange={(v) => setForm({ ...form, service_id: v })} endpoint={API_ENDPOINTS.SERVICES.LIST} params={{ type: "layanan", is_active: true }} />
          <AsyncSelect label="Terapis" value={form.therapist_id} onChange={(v) => setForm({ ...form, therapist_id: v })} endpoint={API_ENDPOINTS.THERAPISTS.LIST} params={{ is_active: true }} />
          <div className="grid gap-4 sm:grid-cols-2">
            <DatePicker label="Tanggal *" selected={form.booking_date} onChange={(d) => setForm({ ...form, booking_date: d })} />
            <TimePicker label="Waktu *" selected={form.booking_time} onChange={(t) => setForm({ ...form, booking_time: t })} />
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
