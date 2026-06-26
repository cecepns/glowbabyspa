import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { formatCurrency, formatDate } from "./format";

export const exportToPDF = (title, columns, rows, filename) => {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(title, 14, 20);
  doc.setFontSize(10);
  doc.text(`Dicetak: ${new Date().toLocaleString("id-ID")}`, 14, 28);
  autoTable(doc, {
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => row[c.key] ?? "")),
    startY: 35,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [236, 72, 153] },
  });
  doc.save(`${filename}.pdf`);
};

export const exportToExcel = (data, filename, sheetName = "Sheet1") => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

export const formatSalesReportExport = (transactions) =>
  transactions.map((t) => ({
    Invoice: t.invoice_number,
    Tanggal: formatDate(t.created_at),
    Customer: t.customer_name || "Walk-in",
    Subtotal: t.subtotal,
    Diskon: (t.discount_amount || 0) + (t.membership_discount || 0),
    Total: t.total,
    "Metode Bayar": t.payment_method,
  }));

export { formatCurrency, formatDate };
