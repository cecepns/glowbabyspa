import { useState } from "react";
import { Package, AlertTriangle, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { post } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency, formatDateTime } from "@/utils/format";
import { useDataList } from "@/hooks/useDataList";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import AsyncSelect, { SimpleSelect } from "@/components/ui/AsyncSelect";
import Loading, { EmptyState } from "@/components/ui/Loading";

const typeOptions = [
  { value: "in", label: "Stok Masuk" },
  { value: "out", label: "Stok Keluar" },
  { value: "adjustment", label: "Penyesuaian" },
];

export default function InventoryPage() {
  const { data, pagination, loading, search, setSearch, page, setPage, limit, setLimit, refetch } = useDataList(API_ENDPOINTS.INVENTORY.LIST);
  const { data: movements, pagination: movPag, loading: movLoading, page: movPage, setPage: setMovPage, limit: movLimit, setLimit: setMovLimit, refetch: refetchMov } = useDataList(API_ENDPOINTS.INVENTORY.MOVEMENTS);
  const [tab, setTab] = useState("stock");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ service_id: null, type: "in", quantity: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const handleAdjust = async () => {
    if (!form.service_id || !form.quantity) return toast.error("Produk dan jumlah wajib diisi");
    setSaving(true);
    try {
      await post(API_ENDPOINTS.INVENTORY.ADJUST, {
        service_id: form.service_id.value, type: form.type, quantity: parseInt(form.quantity), notes: form.notes,
      });
      toast.success("Stok berhasil diperbarui");
      setModalOpen(false);
      setForm({ service_id: null, type: "in", quantity: "", notes: "" });
      refetch();
      refetchMov();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gagal update stok");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Inventory & Stok" description="Kelola stok produk" action={
        <button onClick={() => setModalOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> Adjust Stok</button>
      } />
      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab("stock")} className={`rounded-lg px-4 py-2 text-sm ${tab === "stock" ? "bg-primary-500 text-white" : "bg-gray-100"}`}>Stok Produk</button>
        <button onClick={() => setTab("movements")} className={`rounded-lg px-4 py-2 text-sm ${tab === "movements" ? "bg-primary-500 text-white" : "bg-gray-100"}`}>Riwayat Mutasi</button>
      </div>

      {tab === "stock" && (
        <>
          <div className="mb-4"><SearchInput value={search} onChange={setSearch} placeholder="Cari produk..." /></div>
          {loading ? <Loading /> : !data.length ? <EmptyState icon={Package} title="Belum ada produk" /> : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.map((item) => (
                  <div key={item.id} className={`card ${item.is_low_stock ? "border-orange-300 bg-orange-50" : ""}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold">{item.name}</h3>
                        <p className="text-lg font-bold text-primary-600">{item.stock} <span className="text-sm font-normal text-gray-500">unit</span></p>
                        <p className="text-xs text-gray-400">Min: {item.min_stock} | {formatCurrency(item.price)}</p>
                      </div>
                      {item.is_low_stock && <AlertTriangle className="h-5 w-5 text-orange-500" />}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4"><Pagination pagination={pagination} onPageChange={setPage} onLimitChange={(l) => { setLimit(l); setPage(1); }} /></div>
            </>
          )}
        </>
      )}

      {tab === "movements" && (
        movLoading ? <Loading /> : (
          <>
            <div className="card overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left">Tanggal</th>
                    <th className="px-4 py-3 text-left">Produk</th>
                    <th className="px-4 py-3 text-left">Tipe</th>
                    <th className="px-4 py-3 text-left">Qty</th>
                    <th className="px-4 py-3 text-left hidden md:table-cell">Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">{formatDateTime(m.created_at)}</td>
                      <td className="px-4 py-3">{m.service_name}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${m.type === "in" ? "bg-green-100 text-green-700" : m.type === "out" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>{m.type}</span></td>
                      <td className="px-4 py-3">{m.quantity}</td>
                      <td className="px-4 py-3 hidden md:table-cell">{m.stock_before} → {m.stock_after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4"><Pagination pagination={movPag} onPageChange={setMovPage} onLimitChange={(l) => { setMovLimit(l); setMovPage(1); }} /></div>
          </>
        )
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Adjust Stok">
        <div className="space-y-4">
          <AsyncSelect label="Produk *" value={form.service_id} onChange={(v) => setForm({ ...form, service_id: v })} endpoint={API_ENDPOINTS.SERVICES.LIST} params={{ type: "produk", is_active: true }} />
          <SimpleSelect label="Tipe *" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={typeOptions} />
          <div><label className="label">Jumlah *</label><input type="number" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div><label className="label">Catatan</label><textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary">Batal</button>
            <button onClick={handleAdjust} disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
