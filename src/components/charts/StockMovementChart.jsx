import { useState } from "react";
import { formatNumber } from "../../utils/formatters";

export default function StockMovementChart({ data = [], height = 220 }) {
  const [activeIndex, setActiveIndex] = useState(null);

  if (!data.length) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-400">
        No movement data available for this period.
      </div>
    );
  }

  const maxValue = Math.max(
    1,
    ...data.map((d) => Math.max(Number(d.incoming || 0), Number(d.outgoing || 0)))
  );

  const inspected =
    activeIndex !== null && data[activeIndex] ? data[activeIndex] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            Incoming (IN)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
            Outgoing / Used
          </span>
        </div>

        <div className="min-h-6 text-xs">
          {inspected ? (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700">
              <span className="font-semibold">{inspected.label}:</span>
              <span className="font-semibold text-emerald-700">
                +{formatNumber(inspected.incoming)} IN
              </span>
              <span>·</span>
              <span className="font-semibold text-rose-700">
                -{formatNumber(inspected.outgoing)} OUT/USED
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-slate-400">
              Tap or hover a bar to inspect quantities
            </span>
          )}
        </div>
      </div>

      <div
        className="relative flex w-full items-stretch rounded-xl border border-slate-100 bg-slate-50/70 pt-4 pr-2 pb-2 pl-2 sm:px-3"
        style={{ height }}
      >
        {/* Left Y-axis labels */}
        <div className="flex flex-col justify-between pr-2 pb-6 text-right text-[10px] font-medium text-slate-400 select-none">
          <span>{formatNumber(maxValue)}</span>
          <span>{formatNumber(Math.round(maxValue / 2))}</span>
          <span>0</span>
        </div>

        {/* Bars container */}
        <div className="relative flex min-w-0 flex-1 items-end gap-1 sm:gap-2">
          {/* Horizontal guide lines */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {[0, 1, 2].map((line) => (
              <div key={line} className="w-full border-b border-dashed border-slate-200/80" />
            ))}
          </div>

          {data.map((bucket, idx) => {
            const inPct = Math.round((Number(bucket.incoming || 0) / maxValue) * 100);
            const outPct = Math.round((Number(bucket.outgoing || 0) / maxValue) * 100);
            const isActive = activeIndex === idx;

            return (
              <button
                key={bucket.key || bucket.label}
                type="button"
                onClick={() => setActiveIndex((prev) => (prev === idx ? null : idx))}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`group relative z-10 flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-lg px-0.5 pt-1 text-center transition focus:outline-none sm:px-1 ${
                  isActive ? "bg-white/95 shadow-xs ring-1 ring-slate-200" : ""
                }`}
              >
                <div className="flex h-full w-full items-end justify-center gap-0.5 pb-1.5 sm:gap-1">
                  <div
                    className="w-2 max-w-4 rounded-t-sm bg-emerald-500 transition-all duration-300 group-hover:bg-emerald-600 sm:w-3.5 sm:rounded-t-md"
                    style={{ height: `${Math.max(inPct, bucket.incoming > 0 ? 5 : 0)}%` }}
                  />
                  <div
                    className="w-2 max-w-4 rounded-t-sm bg-rose-500 transition-all duration-300 group-hover:bg-rose-600 sm:w-3.5 sm:rounded-t-md"
                    style={{ height: `${Math.max(outPct, bucket.outgoing > 0 ? 5 : 0)}%` }}
                  />
                </div>
                <span className="w-full truncate text-[9px] font-medium text-slate-500 sm:text-[10px]">
                  {bucket.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
