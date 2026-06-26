import { useState, useEffect } from "react";
import { Plus, Minus, Trash2, ShoppingCart, User, Percent, Crown } from "lucide-react";
import toast from "react-hot-toast";
import { get, post } from "@/utils/request";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { formatCurrency } from "@/utils/format";
import { PAYMENT_METHODS } from "@/utils/format";
import PageHeader from "@/components/ui/PageHeader";
import AsyncSelect, { SimpleSelect } from "@/components/ui/AsyncSelect";
import Modal from "@/components/ui/Modal";
import Loading from "@/components/ui/Loading";

export default function POSPage() {
  const [services, setServices] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [membership, setMembership] = useState(null);
  const [discountId, setDiscountId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [filterType, setFilterType] = useState("all");
  const [receipt, setReceipt] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    Promise.all([
      get(API_ENDPOINTS.SERVICES.LIST, { limit: 100, is_active: true }),
      get(API_ENDPOINTS.DISCOUNTS.LIST, { limit: 100, is_active: true }),
    ]).then(([svcRes, discRes]) => {
      setServices(svcRes.data || []);
      setDiscounts(discRes.data || []);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!customer?.value) { setMembership(null); return; }
    get(API_ENDPOINTS.CUSTOMERS.ACTIVE_MEMBERSHIP(customer.value))
      .then((res) => setMembership(res.data))
      .catch(() => setMembership(null));
  }, [customer]);

  const getMembershipBenefit = (serviceId) => {
    if (!membership?.benefits) return null;
    const benefit = membership.benefits.find((b) => b.service_id === serviceId);
    return benefit?.remaining_quantity > 0 ? benefit : null;
  };

  const addToCart = (service) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.service_id === service.id);
      if (existing) {
        return prev.map((i) => i.service_id === service.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { service_id: service.id, service, quantity: 1, therapist_id: null }];
    });
  };

  const updateQty = (serviceId, delta) => {
    setCart((prev) =>
      prev.map((i) => i.service_id === serviceId ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)
        .filter((i) => i.quantity > 0)
    );
  };

  const removeFromCart = (serviceId) => setCart((prev) => prev.filter((i) => i.service_id !== serviceId));

  const calcLinePrice = (item) => {
    const price = parseFloat(item.service.price);
    const benefit = getMembershipBenefit(item.service_id);
    if (benefit) {
      const freeQty = Math.min(item.quantity, benefit.remaining_quantity);
      const paidQty = item.quantity - freeQty;
      return { original: price * item.quantity, final: paidQty * price, freeQty, isFree: freeQty > 0 };
    }
    return { original: price * item.quantity, final: price * item.quantity, freeQty: 0, isFree: false };
  };

  const subtotal = cart.reduce((sum, item) => sum + calcLinePrice(item).original, 0);
  const membershipDiscount = cart.reduce((sum, item) => {
    const { original, final } = calcLinePrice(item);
    return sum + (original - final);
  }, 0);

  const payableSubtotal = subtotal - membershipDiscount;
  let discountAmount = 0;
  if (discountId) {
    const disc = discounts.find((d) => d.id === discountId);
    if (disc && payableSubtotal >= (disc.min_purchase || 0)) {
      if (disc.type === "percent") {
        discountAmount = payableSubtotal * (disc.value / 100);
        if (disc.max_discount) discountAmount = Math.min(discountAmount, disc.max_discount);
      } else {
        discountAmount = parseFloat(disc.value);
      }
    }
  }
  const total = Math.max(0, payableSubtotal - discountAmount);

  const handleCheckout = async () => {
    if (!cart.length) return toast.error("Keranjang kosong");
    setProcessing(true);
    try {
      const res = await post(API_ENDPOINTS.TRANSACTIONS.LIST, {
        customer_id: customer?.value || null,
        items: cart.map((i) => ({ service_id: i.service_id, quantity: i.quantity, therapist_id: i.therapist_id })),
        discount_id: discountId,
        payment_method: paymentMethod,
        notes,
      });
      toast.success("Transaksi berhasil!");
      setReceipt(res.data);
      setShowReceipt(true);
      setCart([]);
      setCustomer(null);
      setMembership(null);
      setDiscountId(null);
      setNotes("");
      const svcRes = await get(API_ENDPOINTS.SERVICES.LIST, { limit: 100, is_active: true });
      setServices(svcRes.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Transaksi gagal");
    } finally {
      setProcessing(false);
    }
  };

  const filteredServices = services.filter((s) => filterType === "all" || s.type === filterType);
  const discountOptions = discounts.map((d) => ({
    value: d.id,
    label: `${d.name} (${d.type === "percent" ? d.value + "%" : formatCurrency(d.value)})`,
  }));

  if (loading) return <Loading />;

  return (
    <div>
      <PageHeader title="Kasir / POS" description="Point of Sale GlowBabySpa" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex gap-2">
            {["all", "layanan", "produk"].map((t) => (
              <button key={t} onClick={() => setFilterType(t)} className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${filterType === t ? "bg-primary-500 text-white" : "bg-gray-100 text-gray-600"}`}>
                {t === "all" ? "Semua" : t}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredServices.map((s) => (
              <button key={s.id} onClick={() => addToCart(s)} className="card text-left transition hover:border-primary-300 hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${s.type === "layanan" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>{s.type}</span>
                    <h3 className="mt-1 font-medium">{s.name}</h3>
                    <p className="text-lg font-bold text-primary-600">{formatCurrency(s.price)}</p>
                  </div>
                  <Plus className="h-5 w-5 text-primary-500" />
                </div>
                {s.type === "produk" && <p className="mt-1 text-xs text-gray-400">Stok: {s.stock}</p>}
              </button>
            ))}
          </div>
        </div>

        <div className="card sticky top-20 h-fit space-y-4">
          <div className="flex items-center gap-2 border-b pb-3">
            <ShoppingCart className="h-5 w-5 text-primary-500" />
            <h2 className="font-semibold">Keranjang</h2>
            <span className="ml-auto rounded-full bg-primary-100 px-2 py-0.5 text-xs text-primary-700">{cart.length}</span>
          </div>

          <AsyncSelect
            label="Customer"
            value={customer}
            onChange={setCustomer}
            endpoint={API_ENDPOINTS.CUSTOMERS.LIST}
            mapOption={(c) => ({ value: c.id, label: `${c.name} (${c.phone})`, ...c })}
            placeholder="Pilih customer (opsional)"
          />

          {membership && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
              <div className="flex items-center gap-2 text-amber-700">
                <Crown className="h-4 w-4" />
                <span className="text-sm font-medium">{membership.membership.package_name}</span>
              </div>
              <p className="mt-1 text-xs text-amber-600">Benefit aktif tersedia</p>
            </div>
          )}

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="py-4 text-center text-sm text-gray-400">Keranjang kosong</p>
            ) : cart.map((item) => {
              const line = calcLinePrice(item);
              return (
                <div key={item.service_id} className="rounded-lg bg-gray-50 p-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{item.service.name}</p>
                      {line.isFree ? (
                        <p className="text-sm">
                          <span className="text-gray-400 line-through">{formatCurrency(line.original)}</span>{" "}
                          <span className="font-semibold text-green-600">{formatCurrency(line.final)}</span>
                          {line.freeQty > 0 && <span className="ml-1 text-xs text-green-600">({line.freeQty}x gratis)</span>}
                        </p>
                      ) : (
                        <p className="text-sm font-semibold text-primary-600">{formatCurrency(line.final)}</p>
                      )}
                    </div>
                    <button onClick={() => removeFromCart(item.service_id)} className="text-red-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button onClick={() => updateQty(item.service_id, -1)} className="rounded bg-gray-200 p-1"><Minus className="h-3 w-3" /></button>
                    <span className="w-8 text-center text-sm">{item.quantity}</span>
                    <button onClick={() => updateQty(item.service_id, 1)} className="rounded bg-gray-200 p-1"><Plus className="h-3 w-3" /></button>
                  </div>
                </div>
              );
            })}
          </div>

          <SimpleSelect
            label="Diskon (opsional)"
            value={discountId}
            onChange={setDiscountId}
            options={discountOptions}
            isClearable
            placeholder="Pilih diskon"
          />

          <SimpleSelect label="Metode Pembayaran" value={paymentMethod} onChange={setPaymentMethod} options={PAYMENT_METHODS} />

          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input" rows={2} placeholder="Catatan (opsional)" />

          <div className="space-y-1 border-t pt-3 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
            {membershipDiscount > 0 && (
              <div className="flex justify-between text-green-600"><span>Diskon Membership</span><span>-{formatCurrency(membershipDiscount)}</span></div>
            )}
            {discountAmount > 0 && (
              <div className="flex justify-between text-orange-600"><span>Diskon</span><span>-{formatCurrency(discountAmount)}</span></div>
            )}
            <div className="flex justify-between text-lg font-bold"><span>Total</span><span className="text-primary-600">{formatCurrency(total)}</span></div>
          </div>

          <button onClick={handleCheckout} disabled={processing || !cart.length} className="btn-primary w-full py-3">
            {processing ? "Memproses..." : "Bayar"}
          </button>
        </div>
      </div>

      <Modal isOpen={showReceipt} onClose={() => setShowReceipt(false)} title="Struk Pembayaran" size="md">
        {receipt && (
          <div className="space-y-4 text-center">
            <div>
              <h3 className="text-lg font-bold">GlowBabySpa</h3>
              <p className="text-sm text-gray-500">{receipt.invoice_number}</p>
              <p className="text-xs text-gray-400">{new Date(receipt.created_at).toLocaleString("id-ID")}</p>
            </div>
            {receipt.customer_name && <p className="text-sm"><User className="inline h-4 w-4" /> {receipt.customer_name}</p>}
            <div className="border-t border-b py-3 text-left text-sm space-y-2">
              {receipt.items?.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.service_name} x{item.quantity}</span>
                  <span>
                    {item.is_membership_free ? (
                      <><span className="line-through text-gray-400">{formatCurrency(item.original_price * item.quantity)}</span> <span className="text-green-600">GRATIS</span></>
                    ) : formatCurrency(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="text-sm space-y-1">
              <div className="flex justify-between font-bold text-lg"><span>Total</span><span>{formatCurrency(receipt.total)}</span></div>
            </div>
            <button onClick={() => setShowReceipt(false)} className="btn-primary w-full">Tutup</button>
          </div>
        )}
      </Modal>
    </div>
  );
}
