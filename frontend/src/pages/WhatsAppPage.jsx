import { useState, useEffect } from "react";
import { MessageCircle, Send, Receipt, Crown, Calendar, Pencil } from "lucide-react";
import toast from "react-hot-toast";
import { get, put } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatDate, formatTime } from "@/utils/format";
import PageHeader from "@/components/ui/PageHeader";
import Modal from "@/components/ui/Modal";
import Loading from "@/components/ui/Loading";

const tabs = [
  { id: "receipt", label: "Kirim Struk", icon: Receipt },
  { id: "membership", label: "Alert Membership", icon: Crown },
  { id: "booking", label: "Pengingat Booking H-1", icon: Calendar },
  { id: "templates", label: "Edit Template", icon: Pencil },
];

export default function WhatsAppPage() {
  const [activeTab, setActiveTab] = useState("receipt");
  const [transactions, setTransactions] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [editTemplate, setEditTemplate] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    const loaders = {
      receipt: () => get(API_ENDPOINTS.TRANSACTIONS.LIST, { limit: 20 }).then((r) => setTransactions(r.data || [])),
      membership: () => get(API_ENDPOINTS.CUSTOMER_MEMBERSHIPS.LIST, { expiring: true, limit: 20 }).then((r) => setMemberships(r.data || [])),
      booking: () => get(API_ENDPOINTS.WHATSAPP.BOOKING_REMINDERS).then((r) => setBookings(r.data || [])),
      templates: () => get(API_ENDPOINTS.WHATSAPP.TEMPLATES).then((r) => setTemplates(r.data || [])),
    };
    loaders[activeTab]?.().finally(() => setLoading(false));
  }, [activeTab]);

  const generateMessage = async (type, id) => {
    try {
      const endpoints = {
        receipt: API_ENDPOINTS.WHATSAPP.RECEIPT(id),
        membership: API_ENDPOINTS.WHATSAPP.MEMBERSHIP_EXPIRY(id),
        booking: API_ENDPOINTS.WHATSAPP.BOOKING_REMINDER(id),
      };
      const res = await get(endpoints[type]);
      setPreview(res.data);
    } catch {
      toast.error("Gagal generate pesan");
    }
  };

  const openWhatsApp = (waUrl) => {
    if (!waUrl) return toast.error("Nomor telepon tidak tersedia");
    window.open(waUrl, "_blank");
    toast.success("Membuka WhatsApp...");
  };

  const handleSaveTemplate = async () => {
    if (!editTemplate) return;
    setSaving(true);
    try {
      await put(API_ENDPOINTS.WHATSAPP.TEMPLATE(editTemplate.id), { name: editTemplate.name, template: editTemplate.template, is_active: editTemplate.is_active });
      toast.success("Template diperbarui");
      setEditTemplate(null);
      const res = await get(API_ENDPOINTS.WHATSAPP.TEMPLATES);
      setTemplates(res.data || []);
    } catch {
      toast.error("Gagal menyimpan template");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Broadcast WhatsApp" description="Kirim pesan manual ke customer via WhatsApp dengan format siap pakai" />
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm ${activeTab === t.id ? "bg-primary-500 text-white" : "bg-gray-100"}`}>
            <t.icon className="h-4 w-4" />{t.label}
          </button>
        ))}
      </div>

      {loading ? <Loading /> : (
        <>
          {activeTab === "receipt" && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Pilih transaksi untuk kirim struk via WhatsApp</p>
              {transactions.map((t) => (
                <div key={t.id} className="card flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t.invoice_number}</p>
                    <p className="text-sm text-gray-500">{t.customer_name || "Walk-in"} | {formatDate(t.created_at)}</p>
                  </div>
                  <button onClick={() => generateMessage("receipt", t.id)} className="btn-primary text-sm"><Send className="h-4 w-4" /> Kirim WA</button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "membership" && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Membership yang akan berakhir dalam 7 hari</p>
              {memberships.length === 0 ? <p className="text-gray-400">Tidak ada membership yang akan berakhir</p> : memberships.map((m) => (
                <div key={m.id} className="card flex items-center justify-between">
                  <div>
                    <p className="font-medium">{m.customer_name}</p>
                    <p className="text-sm text-gray-500">{m.package_name} | Berakhir: {formatDate(m.end_date)}</p>
                  </div>
                  <button onClick={() => generateMessage("membership", m.id)} className="btn-primary text-sm"><Send className="h-4 w-4" /> Kirim WA</button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "booking" && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Booking besok (H-1) yang perlu diingatkan</p>
              {bookings.length === 0 ? <p className="text-gray-400">Tidak ada booking besok</p> : bookings.map((b) => (
                <div key={b.id} className="card flex items-center justify-between">
                  <div>
                    <p className="font-medium">{b.customer_name}</p>
                    <p className="text-sm text-gray-500">{b.service_name} | {formatDate(b.booking_date)} {formatTime(b.booking_time)}</p>
                  </div>
                  <button onClick={() => generateMessage("booking", b.id)} className="btn-primary text-sm"><Send className="h-4 w-4" /> Kirim WA</button>
                </div>
              ))}
            </div>
          )}

          {activeTab === "templates" && (
            <div className="space-y-4">
              {templates.map((t) => (
                <div key={t.id} className="card">
                  <div className="flex items-center justify-between mb-2">
                    <div><h3 className="font-semibold">{t.name}</h3><p className="text-xs text-gray-500 capitalize">{t.type.replace("_", " ")}</p></div>
                    <button onClick={() => setEditTemplate({ ...t })} className="btn-outline text-sm"><Pencil className="h-4 w-4" /> Edit</button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-xs text-gray-600">{t.template}</pre>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Modal isOpen={!!preview} onClose={() => setPreview(null)} title="Preview Pesan WhatsApp" size="lg">
        {preview && (
          <div className="space-y-4">
            <pre className="whitespace-pre-wrap rounded-lg bg-green-50 border border-green-200 p-4 text-sm">{preview.message}</pre>
            <p className="text-sm text-gray-500">Nomor: {preview.phone || "Tidak tersedia"}</p>
            <div className="flex gap-2">
              <button onClick={() => openWhatsApp(preview.waUrl)} className="btn-primary flex-1"><MessageCircle className="h-4 w-4" /> Buka WhatsApp</button>
              <button onClick={() => setPreview(null)} className="btn-secondary">Tutup</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={!!editTemplate} onClose={() => setEditTemplate(null)} title="Edit Template" size="lg">
        {editTemplate && (
          <div className="space-y-4">
            <div><label className="label">Nama</label><input className="input" value={editTemplate.name} onChange={(e) => setEditTemplate({ ...editTemplate, name: e.target.value })} /></div>
            <div><label className="label">Template</label><textarea className="input font-mono text-xs" rows={12} value={editTemplate.template} onChange={(e) => setEditTemplate({ ...editTemplate, template: e.target.value })} /></div>
            <p className="text-xs text-gray-400">Variabel: {"{{customer_name}}"}, {"{{invoice_number}}"}, {"{{date}}"}, {"{{items}}"}, {"{{total}}"}, dll.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditTemplate(null)} className="btn-secondary">Batal</button>
              <button onClick={handleSaveTemplate} disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
