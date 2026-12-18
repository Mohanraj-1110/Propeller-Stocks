import { formatNumber } from "../../utils/formatters";

const BAR_COLORS = [
  "bg-indigo-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
];

export default function CategoryBreakdownChart({ items = [] }) {
  const categoryMap = new Map();
  for (const item of items) {
    const cat = item.category || "General";
    const prev = categoryMap.get(cat) || { category: cat, totalQty: 0, count: 0 };
    prev.totalQty += Number(item.currentStock || 0);
    prev.count += 1;
    categoryMap.set(cat, prev);
  }

  const rows = Array.from(categoryMap.values()).sort((a, b) => b.totalQty - a.totalQty);
  const maxQty = Math.max(1, ...rows.map((r) => r.totalQty));

  if (!rows.length) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-400">
        Add stock items to view category distribution.
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {rows.slice(0, 6).map((row, idx) => {
        const pct = Math.round((row.totalQty / maxQty) * 100);
        return (
          <div key={row.category} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">{row.category}</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  {row.count} {row.count === 1 ? "item" : "items"}
                </span>
              </div>
              <span className="font-semibold text-slate-700">{formatNumber(row.totalQty)} units</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  BAR_COLORS[idx % BAR_COLORS.length]
                }`}
                style={{ width: `${Math.max(pct, row.totalQty > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
