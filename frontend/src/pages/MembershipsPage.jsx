import { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, Crown, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import { get, post, put, del } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency, formatDate } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import DatePicker from "@/components/ui/DatePicker";
import AsyncSelect from "@/components/ui/AsyncSelect";
import Loading, { EmptyState } from "@/components/ui/Loading";
import { confirmDelete } from "@/utils/confirm";

export default function MembershipsPage() {
  const [tab, setTab] = useState("packages");
  const { data: packages, pagination: pkgPag, loading: pkgLoading, search: pkgSearch, setSearch: setPkgSearch, page: pkgPage, setPage: setPkgPage, limit: pkgLimit, setLimit: setPkgLimit, refetch: refetchPkg } = useDataList(API_ENDPOINTS.MEMBERSHIP_PACKAGES.LIST);
  const { data: memberships, pagination: memPag, loading: memLoading, search: memSearch, setSearch: setMemSearch, page: memPage, setPage: setMemPage, limit: memLimit, setLimit: setMemLimit, refetch: refetchMem } = useDataList(API_ENDPOINTS.CUSTOMER_MEMBERSHIPS.LIST);
  const [services, setServices] = useState([]);
  const [pkgModal, setPkgModal] = useState(false);
  const [memModal, setMemModal] = useState(false);
  const [pkgForm, setPkgForm] = useState({ name: "", price: "", duration_days: 30, description: "", is_active: true, items: [] });
  const [memForm, setMemForm] = useState({ customer_id: null, package_id: null, start_date: "" });
  const [editPkgId, setEditPkgId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    get(API_ENDPOINTS.SERVICES.LIST, { limit: 100, is_active: true }).then((res) => setServices(res.data || []));
  }, []);

  const openPkgCreate = () => { setPkgForm({ name: "", price: "", duration_days: 30, description: "", is_active: true, items: [] }); setEditPkgId(null); setPkgModal(true); };
  const openPkgEdit = async (pkg) => {
    const res = await get(API_ENDPOINTS.MEMBERSHIP_PACKAGES.DETAIL(pkg.id));
    const p = res.data;
    setPkgForm({ name: p.name, price: p.price, duration_days: p.duration_days, description: p.description || "", is_active: !!p.is_active, items: (p.items || []).map((i) => ({ service_id: i.service_id, quantity: i.quantity, service_name: i.service_name })) });
    setEditPkgId(pkg.id);
    setPkgModal(true);
  };

  const addPkgItem = () => setPkgForm({ ...pkgForm, items: [...pkgForm.items, { service_id: "", quantity: 1 }] });
  const updatePkgItem = (idx, field, value) => {
    const items = [...pkgForm.items];
    items[idx] = { ...items[idx], [field]: value };
    setPkgForm({ ...pkgForm, items });
  };
  const removePkgItem = (idx) => setPkgForm({ ...pkgForm, items: pkgForm.items.filter((_, i) => i !== idx) });

  const handlePkgSave = async () => {
    if (!pkgForm.name) return toast.error("Nama paket wajib diisi");
    setSaving(true);
    try {
      const payload = { ...pkgForm, price: parseFloat(pkgForm.price) || 0, duration_days: parseInt(pkgForm.duration_days), items: pkgForm.items.filter((i) => i.service_id).map((i) => ({ service_id: parseInt(i.service_id), quantity: parseInt(i.quantity) || 1 })) };
      if (editPkgId) await put(API_ENDPOINTS.MEMBERSHIP_PACKAGES.DETAIL(editPkgId), payload);
      else await post(API_ENDPOINTS.MEMBERSHIP_PACKAGES.LIST, payload);
      toast.success(editPkgId ? "Paket diperbarui" : "Paket ditambahkan");
      setPkgModal(false);
      refetchPkg();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleMemSave = async () => {
    if (!memForm.customer_id || !memForm.package_id || !memForm.start_date) return toast.error("Data membership tidak lengkap");
    setSaving(true);
    try {
      await post(API_ENDPOINTS.CUSTOMER_MEMBERSHIPS.LIST, {
        customer_id: memForm.customer_id.value, package_id: memForm.package_id.value, start_date: memForm.start_date,
      });
      toast.success("Membership ditambahkan");
      setMemModal(false);
      refetchMem();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handlePkgDelete = (id) => {
    confirmDelete(async () => { await del(API_ENDPOINTS.MEMBERSHIP_PACKAGES.DETAIL(id)); toast.success("Paket dihapus"); refetchPkg(); });
  };

  return (
    <div>
      <PageHeader title="Membership" description="Kelola paket dan membership customer" />
      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab("packages")} className={`rounded-lg px-4 py-2 text-sm ${tab === "packages" ? "bg-primary-500 text-white" : "bg-gray-100"}`}>Paket Membership</button>
        <button onClick={() => setTab("members")} className={`rounded-lg px-4 py-2 text-sm ${tab === "members" ? "bg-primary-500 text-white" : "bg-gray-100"}`}>Membership Customer</button>
      </div>

      {tab === "packages" && (
        <>
          <div className="mb-4 flex justify-between gap-4">
            <SearchInput value={pkgSearch} onChange={setPkgSearch} placeholder="Cari paket..." />
            <button onClick={openPkgCreate} className="btn-primary flex-shrink-0"><Plus className="h-4 w-4" /> Tambah Paket</button>
          </div>
          {pkgLoading ? <Loading /> : !packages.length ? <EmptyState icon={Crown} title="Belum ada paket" action={<button onClick={openPkgCreate} className="btn-primary">Tambah Paket</button>} /> : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {packages.map((pkg) => (
                  <div key={pkg.id} className="card">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2"><Crown className="h-5 w-5 text-amber-500" /><h3 className="font-semibold">{pkg.name}</h3></div>
                        <p className="text-xl font-bold text-primary-600">{formatCurrency(pkg.price)}</p>
                        <p className="text-sm text-gray-500">{pkg.duration_days} hari</p>
                        {pkg.items?.length > 0 && (
                          <ul className="mt-2 space-y-1 text-xs text-gray-600">
                            {pkg.items.map((i) => <li key={i.id}>• {i.service_name} x{i.quantity}</li>)}
                          </ul>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => openPkgEdit(pkg)} className="rounded p-1 hover:bg-gray-100"><Pencil className="h-4 w-4 text-gray-500" /></button>
                        <button onClick={() => handlePkgDelete(pkg.id)} className="rounded p-1 hover:bg-red-50"><Trash2 className="h-4 w-4 text-red-500" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4"><Pagination pagination={pkgPag} onPageChange={setPkgPage} onLimitChange={(l) => { setPkgLimit(l); setPkgPage(1); }} /></div>
            </>
          )}
        </>
      )}

      {tab === "members" && (
        <>
          <div className="mb-4 flex justify-between gap-4">
            <SearchInput value={memSearch} onChange={setMemSearch} placeholder="Cari customer..." />
            <button onClick={() => { setMemForm({ customer_id: null, package_id: null, start_date: "" }); setMemModal(true); }} className="btn-primary flex-shrink-0"><UserPlus className="h-4 w-4" /> Tambah Membership</button>
          </div>
          {memLoading ? <Loading /> : !memberships.length ? <EmptyState title="Belum ada membership customer" /> : (
            <>
              <div className="card overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead className="border-b bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left">Customer</th>
                      <th className="px-4 py-3 text-left">Paket</th>
                      <th className="px-4 py-3 text-left">Periode</th>
                      <th className="px-4 py-3 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {memberships.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3"><p className="font-medium">{m.customer_name}</p><p className="text-xs text-gray-500">{m.customer_phone}</p></td>
                        <td className="px-4 py-3">{m.package_name}</td>
                        <td className="px-4 py-3"><p>{formatDate(m.start_date)} - {formatDate(m.end_date)}</p></td>
                        <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${m.status === "active" ? "bg-green-100 text-green-700" : m.status === "expired" ? "bg-red-100 text-red-700" : "bg-gray-100"}`}>{m.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4"><Pagination pagination={memPag} onPageChange={setMemPage} onLimitChange={(l) => { setMemLimit(l); setMemPage(1); }} /></div>
            </>
          )}
        </>
      )}

      <Modal isOpen={pkgModal} onClose={() => setPkgModal(false)} title={editPkgId ? "Edit Paket" : "Tambah Paket Membership"} size="lg">
        <div className="space-y-4">
          <div><label className="label">Nama Paket *</label><input className="input" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Harga</label><input type="number" className="input" value={pkgForm.price} onChange={(e) => setPkgForm({ ...pkgForm, price: e.target.value })} /></div>
            <div><label className="label">Durasi (hari)</label><input type="number" className="input" value={pkgForm.duration_days} onChange={(e) => setPkgForm({ ...pkgForm, duration_days: e.target.value })} /></div>
          </div>
          <div><label className="label">Deskripsi</label><textarea className="input" rows={2} value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} /></div>
          <div>
            <div className="mb-2 flex items-center justify-between"><label className="label mb-0">Benefit (Layanan/Produk)</label><button onClick={addPkgItem} className="text-sm text-primary-500">+ Tambah Item</button></div>
            {pkgForm.items.map((item, idx) => (
              <div key={idx} className="mb-2 flex gap-2">
                <select className="input flex-1" value={item.service_id} onChange={(e) => updatePkgItem(idx, "service_id", e.target.value)}>
                  <option value="">Pilih layanan/produk</option>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.type})</option>)}
                </select>
                <input type="number" className="input w-20" value={item.quantity} onChange={(e) => updatePkgItem(idx, "quantity", e.target.value)} min={1} />
                <button onClick={() => removePkgItem(idx)} className="text-red-500"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setPkgModal(false)} className="btn-secondary">Batal</button>
            <button onClick={handlePkgSave} disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={memModal} onClose={() => setMemModal(false)} title="Tambah Membership Customer">
        <div className="space-y-4">
          <AsyncSelect label="Customer *" value={memForm.customer_id} onChange={(v) => setMemForm({ ...memForm, customer_id: v })} endpoint={API_ENDPOINTS.CUSTOMERS.LIST} mapOption={(c) => ({ value: c.id, label: `${c.name} (${c.phone})` })} />
          <AsyncSelect label="Paket *" value={memForm.package_id} onChange={(v) => setMemForm({ ...memForm, package_id: v })} endpoint={API_ENDPOINTS.MEMBERSHIP_PACKAGES.LIST} mapOption={(p) => ({ value: p.id, label: `${p.name} - ${formatCurrency(p.price)}` })} />
          <DatePicker label="Tanggal Mulai *" selected={memForm.start_date} onChange={(d) => setMemForm({ ...memForm, start_date: d })} />
          <div className="flex justify-end gap-2">
            <button onClick={() => setMemModal(false)} className="btn-secondary">Batal</button>
            <button onClick={handleMemSave} disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
