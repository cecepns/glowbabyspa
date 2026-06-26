import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DollarSign, Calendar, Users, AlertTriangle, ShoppingBag } from "lucide-react";
import { get } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency, formatDate, formatTime } from "@/utils/format";
import Loading from "@/components/ui/Loading";
import PageHeader from "@/components/ui/PageHeader";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    get(API_ENDPOINTS.DASHBOARD)
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;
  if (!data) return <div className="text-center text-gray-500">Gagal memuat dashboard</div>;

  const stats = [
    { label: "Penjualan Hari Ini", value: formatCurrency(data.salesToday?.total), sub: `${data.salesToday?.count || 0} transaksi`, icon: DollarSign, color: "bg-green-500" },
    { label: "Booking Hari Ini", value: data.bookingsToday?.count || 0, sub: "jadwal aktif", icon: Calendar, color: "bg-blue-500" },
    { label: "Total Customer", value: data.customers?.count || 0, sub: "terdaftar", icon: Users, color: "bg-purple-500" },
    { label: "Stok Menipis", value: data.lowStock?.count || 0, sub: "produk perlu restock", icon: AlertTriangle, color: "bg-orange-500" },
  ];

  return (
    <div>
      <PageHeader title="Dashboard" description="Ringkasan aktivitas GlowBabySpa hari ini" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card flex items-center gap-4">
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.color} text-white`}>
              <s.icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-gray-500">{s.label}</p>
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-gray-400">{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Transaksi Terbaru</h2>
            <Link to="/pos" className="text-sm text-primary-500 hover:underline">Buka POS</Link>
          </div>
          {data.recentTransactions?.length ? (
            <div className="space-y-3">
              {data.recentTransactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{t.invoice_number}</p>
                    <p className="text-xs text-gray-500">{t.customer_name || "Walk-in"}</p>
                  </div>
                  <p className="font-semibold text-primary-600">{formatCurrency(t.total)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">Belum ada transaksi</p>
          )}
        </div>

        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Booking Mendatang</h2>
            <Link to="/bookings" className="text-sm text-primary-500 hover:underline">Lihat semua</Link>
          </div>
          {data.upcomingBookings?.length ? (
            <div className="space-y-3">
              {data.upcomingBookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{b.customer_name}</p>
                    <p className="text-xs text-gray-500">{b.service_name}</p>
                  </div>
                  <div className="text-right text-xs">
                    <p>{formatDate(b.booking_date)}</p>
                    <p className="text-gray-500">{formatTime(b.booking_time)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">Tidak ada booking</p>
          )}
        </div>

        {data.expiringMemberships?.length > 0 && (
          <div className="card lg:col-span-2">
            <div className="mb-4 flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-orange-500" />
              <h2 className="font-semibold">Membership Akan Berakhir</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.expiringMemberships.map((m) => (
                <div key={m.id} className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2">
                  <p className="text-sm font-medium">{m.customer_name}</p>
                  <p className="text-xs text-gray-600">{m.package_name}</p>
                  <p className="text-xs text-orange-600">Berakhir: {formatDate(m.end_date)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
