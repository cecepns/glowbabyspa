import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ pagination, onPageChange, onLimitChange }) {
  if (!pagination) return null;
  const { page, totalPages, limit, total } = pagination;
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span>Total: {total}</span>
        <select value={limit} onChange={(e) => onLimitChange(Number(e.target.value))} className="input w-auto py-1">
          {[10, 25, 50, 100].map((n) => (
            <option key={n} value={n}>{n} / halaman</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1">
        <button onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="btn-outline px-2 py-1">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`min-w-[36px] rounded-lg px-3 py-1 text-sm ${p === page ? "bg-primary-500 text-white" : "hover:bg-gray-100"}`}
          >
            {p}
          </button>
        ))}
        <button onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} className="btn-outline px-2 py-1">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
