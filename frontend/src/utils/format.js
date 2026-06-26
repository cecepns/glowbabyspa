export const formatCurrency = (value) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(value || 0);

export const formatDate = (date, options = {}) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  });
};

export const formatDateTime = (date) => {
  if (!date) return "-";
  return new Date(date).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatTime = (time) => (time ? time.slice(0, 5) : "-");

export const toInputDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  return d.toISOString().slice(0, 10);
};

export const BOOKING_STATUS = {
  booked: { label: "Booked", color: "bg-blue-100 text-blue-700" },
  checkin: { label: "Check-in", color: "bg-yellow-100 text-yellow-700" },
  selesai: { label: "Selesai", color: "bg-green-100 text-green-700" },
  batal: { label: "Batal", color: "bg-red-100 text-red-700" },
};

export const ATTENDANCE_STATUS = {
  hadir: { label: "Hadir", color: "bg-green-100 text-green-700" },
  izin: { label: "Izin", color: "bg-yellow-100 text-yellow-700" },
  sakit: { label: "Sakit", color: "bg-orange-100 text-orange-700" },
  alfa: { label: "Alfa", color: "bg-red-100 text-red-700" },
};

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "transfer", label: "Transfer" },
  { value: "qris", label: "QRIS" },
  { value: "other", label: "Lainnya" },
];
