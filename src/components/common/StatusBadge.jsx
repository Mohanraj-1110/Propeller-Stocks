const TX_STYLES = {
  IN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  OUT: "bg-rose-50 text-rose-700 border-rose-200",
  USED: "bg-amber-50 text-amber-700 border-amber-200",
  ADJUSTMENT: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

const TX_LABELS = {
  IN: "IN",
  OUT: "OUT",
  USED: "USED",
  ADJUSTMENT: "ADJUST",
};

export function TransactionBadge({ type, adjustmentDirection }) {
  const label =
    type === "ADJUSTMENT"
      ? `ADJUST (${adjustmentDirection === "decrease" ? "-" : "+"})`
      : TX_LABELS[type] || type;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${
        TX_STYLES[type] || "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      {label}
    </span>
  );
}

export function StockLevelBadge({ currentStock, minStockLevel }) {
  const current = Number(currentStock || 0);
  const min = Number(minStockLevel || 0);

  if (current <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Out of Stock
      </span>
    );
  }

  if (current <= min) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Low Stock
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Healthy
    </span>
  );
}
