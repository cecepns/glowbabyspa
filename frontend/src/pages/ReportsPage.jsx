import { useState, useEffect } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import toast from "react-hot-toast";
import { get } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency, formatDate } from "@/utils/format";
import { exportToPDF, exportToExcel, formatSalesReportExport } from "@/utils/export";
import PageHeader from "@/components/ui/PageHeader";
import DatePicker from "@/components/ui/DatePicker";
import { SimpleSelect } from "@/components/ui/AsyncSelect";
import Loading from "@/components/ui/Loading";

const reportTypes = [
  { value: "sales", label: "Laporan Penjualan" },
  { value: "bookings", label: "Laporan Booking" },
  { value: "memberships", label: "Laporan Membership" },
];

const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: new Date(2000, i).toLocaleString("id-ID", { month: "long" }) }));

export default function ReportsPage() {
  const [reportType, setReportType] = useState("sales");
  const [filterMode, setFilterMode] = useState("date");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const buildParams = () => {
    if (filterMode === "month") return { month, year };
    return { date_from: dateFrom, date_to: dateTo };
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = buildParams();
      const endpoint = reportType === "sales" ? API_ENDPOINTS.REPORTS.SALES : reportType === "bookings" ? API_ENDPOINTS.REPORTS.BOOKINGS : API_ENDPOINTS.REPORTS.MEMBERSHIPS;
      const res = await get(endpoint, params);
      setData(res.data);
    } catch {
      toast.error("Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReport(); }, [reportType]);

  const handleExportPDF = () => {
    if (!data) return;
    if (reportType === "sales") {
      const rows = (data.transactions || []).map((t) => ({
        invoice: t.invoice_number,
        date: formatDate(t.created_at),
        customer: t.customer_name || "Walk-in",
        total: formatCurrency(t.total),
      }));
      exportToPDF("Laporan Penjualan GlowBabySpa", [
        { header: "Invoice", key: "invoice" },
        { header: "Tanggal", key: "date" },
        { header: "Customer", key: "customer" },
        { header: "Total", key: "total" },
      ], rows, `laporan-penjualan-${Date.now()}`);
    } else if (reportType === "bookings") {
      const rows = (data.bookings || []).map((b) => ({
        customer: b.customer_name, service: b.service_name, date: formatDate(b.booking_date), status: b.status,
      }));
      exportToPDF("Laporan Booking GlowBabySpa", [
        { header: "Customer", key: "customer" }, { header: "Layanan", key: "service" },
        { header: "Tanggal", key: "date" }, { header: "Status", key: "status" },
      ], rows, `laporan-booking-${Date.now()}`);
    } else {
      const rows = (data.memberships || []).map((m) => ({
        customer: m.customer_name, package: m.package_name, start: formatDate(m.start_date), end: formatDate(m.end_date), status: m.status,
      }));
      exportToPDF("Laporan Membership GlowBabySpa", [
        { header: "Customer", key: "customer" }, { header: "Paket", key: "package" },
        { header: "Mulai", key: "start" }, { header: "Berakhir", key: "end" }, { header: "Status", key: "status" },
      ], rows, `laporan-membership-${Date.now()}`);
    }
    toast.success("PDF berhasil diunduh");
  };

  const handleExportExcel = () => {
    if (!data) return;
    if (reportType === "sales") {
      exportToExcel(formatSalesReportExport(data.transactions || []), `laporan-penjualan-${Date.now()}`, "Penjualan");
    } else if (reportType === "bookings") {
      exportToExcel((data.bookings || []).map((b) => ({
        Customer: b.customer_name, Layanan: b.service_name, Tanggal: formatDate(b.booking_date),
        Waktu: b.booking_time?.slice(0, 5), Status: b.status, Terapis: b.therapist_name || "-",
      })), `laporan-booking-${Date.now()}`, "Booking");
    } else {
      exportToExcel((data.memberships || []).map((m) => ({
        Customer: m.customer_name, Telepon: m.customer_phone, Paket: m.package_name,
        Mulai: formatDate(m.start_date), Berakhir: formatDate(m.end_date), Status: m.status,
      })), `laporan-membership-${Date.now()}`, "Membership");
    }
    toast.success("Excel berhasil diunduh");
  };

  const years = Array.from({ length: 5 }, (_, i) => ({ value: new Date().getFullYear() - i, label: String(new Date().getFullYear() - i) }));

  return (
    <div>
      <PageHeader title="Laporan" description="Laporan penjualan, booking, dan membership" />
      <div className="card mb-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SimpleSelect label="Jenis Laporan" value={reportType} onChange={setReportType} options={reportTypes} />
          <div>
            <label className="label">Filter</label>
            <div className="flex gap-2">
              <button onClick={() => setFilterMode("date")} className={`flex-1 rounded-lg py-2 text-sm ${filterMode === "date" ? "bg-primary-500 text-white" : "bg-gray-100"}`}>Tanggal</button>
              <button onClick={() => setFilterMode("month")} className={`flex-1 rounded-lg py-2 text-sm ${filterMode === "month" ? "bg-primary-500 text-white" : "bg-gray-100"}`}>Bulan</button>
            </div>
          </div>
          {filterMode === "date" ? (
            <>
              <DatePicker label="Dari Tanggal" selected={dateFrom} onChange={setDateFrom} />
              <DatePicker label="Sampai Tanggal" selected={dateTo} onChange={setDateTo} />
            </>
          ) : (
            <>
              <SimpleSelect label="Bulan" value={month} onChange={setMonth} options={months} />
              <SimpleSelect label="Tahun" value={year} onChange={setYear} options={years} />
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={fetchReport} className="btn-primary">Tampilkan</button>
          <button onClick={handleExportPDF} disabled={!data} className="btn-outline"><FileText className="h-4 w-4" /> Download PDF</button>
          <button onClick={handleExportExcel} disabled={!data} className="btn-outline"><FileSpreadsheet className="h-4 w-4" /> Download Excel</button>
        </div>
      </div>

      {loading ? <Loading /> : data && (
        <>
          {reportType === "sales" && data.summary && (
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card"><p className="text-sm text-gray-500">Total Transaksi</p><p className="text-2xl font-bold">{data.summary.total_transactions}</p></div>
              <div className="card"><p className="text-sm text-gray-500">Total Revenue</p><p className="text-2xl font-bold text-primary-600">{formatCurrency(data.summary.total_revenue)}</p></div>
              <div className="card"><p className="text-sm text-gray-500">Total Diskon</p><p className="text-2xl font-bold text-orange-600">{formatCurrency((data.summary.total_discount || 0) + (data.summary.total_membership_discount || 0))}</p></div>
              <div className="card"><p className="text-sm text-gray-500">Subtotal</p><p className="text-2xl font-bold">{formatCurrency(data.summary.total_subtotal)}</p></div>
            </div>
          )}
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50">
                {reportType === "sales" && (
                  <tr>
                    <th className="px-4 py-3 text-left">Invoice</th>
                    <th className="px-4 py-3 text-left">Tanggal</th>
                    <th className="px-4 py-3 text-left">Customer</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                )}
                {reportType === "bookings" && (
                  <tr>
                    <th className="px-4 py-3 text-left">Customer</th>
                    <th className="px-4 py-3 text-left">Layanan</th>
                    <th className="px-4 py-3 text-left">Tanggal</th>
                    <th className="px-4 py-3 text-left">Status</th>
                  </tr>
                )}
                {reportType === "memberships" && (
                  <tr>
                    <th className="px-4 py-3 text-left">Customer</th>
                    <th className="px-4 py-3 text-left">Paket</th>
                    <th className="px-4 py-3 text-left">Periode</th>
                    <th className="px-4 py-3 text-left">Status</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y">
                {reportType === "sales" && (data.transactions || []).map((t) => (
                  <tr key={t.id}><td className="px-4 py-3">{t.invoice_number}</td><td className="px-4 py-3">{formatDate(t.created_at)}</td><td className="px-4 py-3">{t.customer_name || "Walk-in"}</td><td className="px-4 py-3 text-right font-medium">{formatCurrency(t.total)}</td></tr>
                ))}
                {reportType === "bookings" && (data.bookings || []).map((b) => (
                  <tr key={b.id}><td className="px-4 py-3">{b.customer_name}</td><td className="px-4 py-3">{b.service_name}</td><td className="px-4 py-3">{formatDate(b.booking_date)}</td><td className="px-4 py-3">{b.status}</td></tr>
                ))}
                {reportType === "memberships" && (data.memberships || []).map((m) => (
                  <tr key={m.id}><td className="px-4 py-3">{m.customer_name}</td><td className="px-4 py-3">{m.package_name}</td><td className="px-4 py-3">{formatDate(m.start_date)} - {formatDate(m.end_date)}</td><td className="px-4 py-3">{m.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
