import { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  FileDown,
  BarChart3,
  ArrowDownLeft,
  ArrowUpRight,
  Hammer,
  SlidersHorizontal,
} from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import LoadingSpinner from "../components/common/LoadingSpinner";
import Pagination from "../components/common/Pagination";
import StockMovementChart from "../components/charts/StockMovementChart";
import { TransactionBadge } from "../components/common/StatusBadge";
import { exportReportToPDF, exportTransactionsToCSV } from "../utils/exportReports";
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toJsDate,
  toLocalDateInputValue,
} from "../utils/formatters";

const REPORT_MODES = [
  { id: "daily", label: "Daily Report" },
  { id: "weekly", label: "Weekly Report" },
  { id: "monthly", label: "Monthly Report" },
  { id: "custom", label: "Custom Range" },
];

const PAGE_SIZE = 15;

export default function ReportsPage() {
  const { transactions, stockItems, sellers, appSettings, loading } = useInventory();

  const [reportMode, setReportMode] = useState("daily");
  const [anchorDate, setAnchorDate] = useState(() => toLocalDateInputValue(new Date()));
  const [customStart, setCustomStart] = useState(() =>
    toLocalDateInputValue(startOfMonth(new Date()))
  );
  const [customEnd, setCustomEnd] = useState(() => toLocalDateInputValue(new Date()));
  const [fallbackDate] = useState(() => new Date());

  const [productFilter, setProductFilter] = useState("ALL");
  const [sellerFilter, setSellerFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const activeRange = useMemo(() => {
    const base = anchorDate ? new Date(`${anchorDate}T00:00:00`) : fallbackDate;
    if (reportMode === "daily") {
      return {
        start: startOfDay(base),
        end: endOfDay(base),
        label: `Daily Report — ${formatDate(base)}`,
      };
    }
    if (reportMode === "weekly") {
      const start = startOfWeek(base);
      const end = endOfWeek(base);
      return {
        start,
        end,
        label: `Weekly Report — ${formatDate(start)} to ${formatDate(end)}`,
      };
    }
    if (reportMode === "monthly") {
      const start = startOfMonth(base);
      const end = endOfMonth(base);
      const monthName = new Intl.DateTimeFormat("en-IN", {
        month: "long",
        year: "numeric",
      }).format(base);
      return {
        start,
        end,
        label: `Monthly Report — ${monthName}`,
      };
    }
    const start = customStart
      ? startOfDay(new Date(`${customStart}T00:00:00`))
      : startOfMonth(fallbackDate);
    const end = customEnd
      ? endOfDay(new Date(`${customEnd}T00:00:00`))
      : endOfDay(fallbackDate);
    return {
      start,
      end,
      label: `Custom Report — ${formatDate(start)} to ${formatDate(end)}`,
    };
  }, [reportMode, anchorDate, customStart, customEnd, fallbackDate]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const d = toJsDate(tx.transactionDate || tx.createdAt);
      if (!d || d < activeRange.start || d > activeRange.end) return false;
      if (productFilter !== "ALL" && tx.stockItemId !== productFilter) return false;
      if (sellerFilter !== "ALL" && tx.sellerId !== sellerFilter) return false;
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      return true;
    });
  }, [transactions, activeRange, productFilter, sellerFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, safePage]);

  const summary = useMemo(() => {
    let incomingQty = 0;
    let soldQty = 0;
    let usedQty = 0;
    let adjustmentCount = 0;
    let purchaseAmount = 0;

    for (const tx of filteredTransactions) {
      const qty = Number(tx.quantity || 0);
      if (tx.type === "IN") {
        incomingQty += qty;
        purchaseAmount += Number(tx.totalAmount || 0);
      } else if (tx.type === "OUT") {
        soldQty += qty;
      } else if (tx.type === "USED") {
        usedQty += qty;
      } else if (tx.type === "ADJUSTMENT") {
        adjustmentCount += 1;
      }
    }

    return {
      incomingQty,
      soldQty,
      usedQty,
      totalOutgoing: soldQty + usedQty,
      adjustmentCount,
      purchaseAmount,
      txCount: filteredTransactions.length,
    };
  }, [filteredTransactions]);

  const productSummaryRows = useMemo(() => {
    const map = new Map();
    for (const tx of filteredTransactions) {
      const key = tx.stockItemId || tx.productName;
      const prev = map.get(key) || {
        id: key,
        name: tx.productName || "Unknown",
        sku: tx.productSku || "",
        unit: tx.unit || "Pieces",
        inQty: 0,
        outQty: 0,
        usedQty: 0,
        adjCount: 0,
        purchaseValue: 0,
      };
      const qty = Number(tx.quantity || 0);
      if (tx.type === "IN") {
        prev.inQty += qty;
        prev.purchaseValue += Number(tx.totalAmount || 0);
      } else if (tx.type === "OUT") {
        prev.outQty += qty;
      } else if (tx.type === "USED") {
        prev.usedQty += qty;
      } else if (tx.type === "ADJUSTMENT") {
        prev.adjCount += 1;
      }
      map.set(key, prev);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.inQty + b.outQty + b.usedQty - (a.inQty + a.outQty + a.usedQty)
    );
  }, [filteredTransactions]);

  const sellerSummaryRows = useMemo(() => {
    const map = new Map();
    for (const tx of filteredTransactions) {
      if (tx.type !== "IN" || !tx.sellerId) continue;
      const prev = map.get(tx.sellerId) || {
        id: tx.sellerId,
        name: tx.sellerName || "Unknown Seller",
        companyName: tx.sellerCompany || "",
        orders: 0,
        totalQty: 0,
        totalAmount: 0,
      };
      prev.orders += 1;
      prev.totalQty += Number(tx.quantity || 0);
      prev.totalAmount += Number(tx.totalAmount || 0);
      map.set(tx.sellerId, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [filteredTransactions]);

  const chartData = useMemo(() => {
    const buckets = [];
    const totalDays =
      Math.round((activeRange.end - activeRange.start) / (1000 * 60 * 60 * 24)) + 1;

    if (reportMode === "daily" || totalDays <= 1) {
      for (let h = 0; h < 24; h += 4) {
        const bStart = new Date(activeRange.start);
        bStart.setHours(h, 0, 0, 0);
        const bEnd = new Date(activeRange.start);
        bEnd.setHours(h + 3, 59, 59, 999);
        buckets.push({
          key: `h-${h}`,
          label: `${String(h).padStart(2, "0")}:00`,
          start: bStart,
          end: bEnd,
          incoming: 0,
          outgoing: 0,
        });
      }
    } else if (totalDays <= 14) {
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(activeRange.start);
        d.setDate(d.getDate() + i);
        buckets.push({
          key: d.toISOString(),
          label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(d),
          start: startOfDay(d),
          end: endOfDay(d),
          incoming: 0,
          outgoing: 0,
        });
      }
    } else {
      let cursor = new Date(activeRange.start);
      let weekIdx = 1;
      while (cursor <= activeRange.end) {
        const wStart = startOfDay(cursor);
        const wEndDate = new Date(cursor);
        wEndDate.setDate(wEndDate.getDate() + 6);
        const wEnd = wEndDate > activeRange.end ? activeRange.end : endOfDay(wEndDate);
        buckets.push({
          key: `w-${weekIdx}`,
          label: `W${weekIdx} (${wStart.getDate()}/${wStart.getMonth() + 1})`,
          start: wStart,
          end: wEnd,
          incoming: 0,
          outgoing: 0,
        });
        cursor.setDate(cursor.getDate() + 7);
        weekIdx += 1;
      }
    }

    for (const tx of filteredTransactions) {
      const d = toJsDate(tx.transactionDate || tx.createdAt);
      if (!d) continue;
      const bucket = buckets.find((b) => d >= b.start && d <= b.end);
      if (!bucket) continue;
      const qty = Number(tx.quantity || 0);
      if (tx.type === "IN") bucket.incoming += qty;
      if (tx.type === "OUT" || tx.type === "USED") bucket.outgoing += qty;
    }

    return buckets;
  }, [activeRange, reportMode, filteredTransactions]);

  const handleExportPDF = () => {
    exportReportToPDF({
      title: REPORT_MODES.find((m) => m.id === reportMode)?.label || "Inventory Report",
      subtitle: activeRange.label,
      companyName: appSettings.companyName,
      summaryCards: [
        { label: "Incoming Stock (IN)", value: `${formatNumber(summary.incomingQty)} units` },
        { label: "Sold Stock (OUT)", value: `${formatNumber(summary.soldQty)} units` },
        { label: "Used / Assembled (USED)", value: `${formatNumber(summary.usedQty)} units` },
        { label: "Purchase Value", value: formatCurrency(summary.purchaseAmount) },
        { label: "Transactions", value: formatNumber(summary.txCount) },
      ],
      transactions: filteredTransactions,
      filename: `propeller-${reportMode}-report-${anchorDate || "export"}.pdf`,
    });
  };

  if (loading) {
    return <LoadingSpinner label="Generating dynamic analytics..." />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Controls & Export Header */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">Reports & Analytics</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Dynamic daily, weekly, and monthly stock reports computed directly from real
              transactions.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() =>
                exportTransactionsToCSV(
                  filteredTransactions,
                  `propeller-${reportMode}-report-${anchorDate || "export"}.csv`
                )
              }
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:min-h-10"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:min-h-10"
            >
              <FileDown className="h-4 w-4 shrink-0" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:flex sm:flex-wrap sm:items-center">
          {REPORT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setReportMode(m.id);
                setCurrentPage(1);
              }}
              className={`min-h-10 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:min-h-9 ${
                reportMode === m.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Date + Entity Filters */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {reportMode !== "custom" ? (
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                {reportMode === "daily"
                  ? "Select Date"
                  : reportMode === "weekly"
                  ? "Any Date in Week"
                  : "Any Date in Month"}
              </label>
              <input
                type="date"
                value={anchorDate}
                onChange={(e) => {
                  setAnchorDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => {
                    setCustomStart(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => {
                    setCustomEnd(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Filter by Product
            </label>
            <select
              value={productFilter}
              onChange={(e) => {
                setProductFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
            >
              <option value="ALL">All Products</option>
              {stockItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Filter by Seller
            </label>
            <select
              value={sellerFilter}
              onChange={(e) => {
                setSellerFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
            >
              <option value="ALL">All Sellers</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Transaction Type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
            >
              <option value="ALL">All Types</option>
              <option value="IN">Incoming (IN)</option>
              <option value="OUT">Sold (OUT)</option>
              <option value="USED">Used / Assembled (USED)</option>
              <option value="ADJUSTMENT">Adjustments</option>
            </select>
          </div>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Incoming Stock</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-emerald-700 sm:text-2xl">
            +{formatNumber(summary.incomingQty)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Purchase total: {formatCurrency(summary.purchaseAmount)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Sold Stock (OUT)</span>
            <ArrowUpRight className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-rose-700 sm:text-2xl">
            {formatNumber(summary.soldQty)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Dispatched / sold units</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Used / Consumed</span>
            <Hammer className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-amber-700 sm:text-2xl">
            {formatNumber(summary.usedQty)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Assembled & internal use</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Outgoing</span>
            <BarChart3 className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
            {formatNumber(summary.totalOutgoing)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Combined OUT + USED</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs min-[370px]:col-span-2 lg:col-span-4 xl:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Adjustments</span>
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-indigo-700 sm:text-2xl">
            {formatNumber(summary.adjustmentCount)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Out of {summary.txCount} total records
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900">{activeRange.label}</h3>
          <p className="text-xs text-slate-500">
            Incoming vs outgoing/used stock movement over the selected timeframe
          </p>
        </div>
        <StockMovementChart data={chartData} height={240} />
      </div>

      {/* Product-wise & Seller-wise Summaries */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:gap-6">
        {/* Product-wise Summary */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
            <h3 className="text-sm font-bold text-slate-900">
              Product-wise Movement & Usage Summary
            </h3>
          </div>

          {productSummaryRows.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              No product movements in this period.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="divide-y divide-slate-100 sm:hidden">
                {productSummaryRows.map((row) => (
                  <div key={row.id} className="space-y-2 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{row.name}</p>
                        <p className="text-[11px] text-slate-500">{row.sku}</p>
                      </div>
                      <span className="shrink-0 font-semibold text-slate-900">
                        {row.purchaseValue > 0 ? formatCurrency(row.purchaseValue) : "—"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center text-[11px]">
                      <div>
                        <span className="text-slate-500">IN</span>
                        <p className="font-bold text-emerald-700">+{formatNumber(row.inQty)}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">OUT</span>
                        <p className="font-bold text-rose-700">{formatNumber(row.outQty)}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">USED</span>
                        <p className="font-bold text-amber-700">{formatNumber(row.usedQty)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Product</th>
                      <th className="px-3 py-2.5 text-right font-semibold">IN</th>
                      <th className="px-3 py-2.5 text-right font-semibold">OUT</th>
                      <th className="px-3 py-2.5 text-right font-semibold">USED</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Purchase Amt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productSummaryRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">{row.name}</p>
                          <p className="text-[11px] text-slate-500">{row.sku}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                          +{formatNumber(row.inQty)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-rose-700">
                          {formatNumber(row.outQty)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-amber-700">
                          {formatNumber(row.usedQty)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                          {row.purchaseValue > 0 ? formatCurrency(row.purchaseValue) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Seller-wise Purchase Summary */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
            <h3 className="text-sm font-bold text-slate-900">Seller-wise Purchase Summary</h3>
          </div>

          {sellerSummaryRows.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              No seller purchases recorded in this period.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="divide-y divide-slate-100 sm:hidden">
                {sellerSummaryRows.map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{row.name}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {row.companyName || `${row.orders} orders`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold text-slate-900">{formatCurrency(row.totalAmount)}</p>
                      <p className="text-[11px] font-semibold text-emerald-700">
                        +{formatNumber(row.totalQty)} units ({row.orders} orders)
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Seller / Supplier</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Orders</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Purchased Qty</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sellerSummaryRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">{row.name}</p>
                          {row.companyName && (
                            <p className="text-[11px] text-slate-500">{row.companyName}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">{row.orders}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                          +{formatNumber(row.totalQty)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                          {formatCurrency(row.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Detailed Period Transactions */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <h3 className="text-sm font-bold text-slate-900">
            Detailed Period Transactions ({filteredTransactions.length})
          </h3>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-400">
            No transactions match the active report filters.
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {paginatedTransactions.map((tx) => (
                <div key={tx.id} className="space-y-1.5 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{tx.productName}</p>
                      <p className="text-[11px] text-slate-500">{tx.productSku}</p>
                    </div>
                    <TransactionBadge
                      type={tx.type}
                      adjustmentDirection={tx.adjustmentDirection}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">
                      {formatNumber(tx.quantity)} {tx.unit}
                    </span>
                    <span className="text-slate-600">
                      {formatNumber(tx.previousStock)} → {formatNumber(tx.updatedStock)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {tx.relatedCombinationName
                      ? `${tx.relatedCombinationName}${
                          tx.unitsAssembled ? ` (×${tx.unitsAssembled})` : ""
                        } — `
                      : tx.sellerName
                      ? `${tx.sellerName} — `
                      : ""}
                    {tx.reason || "—"}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {formatDateTime(tx.transactionDate || tx.createdAt)}
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date & Time</th>
                    <th className="px-3 py-2.5 font-semibold">Product</th>
                    <th className="px-3 py-2.5 font-semibold">Type</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Prev → Updated</th>
                    <th className="px-4 py-2.5 font-semibold">Context / Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                        {formatDateTime(tx.transactionDate || tx.createdAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-slate-900">{tx.productName}</span>{" "}
                        <span className="text-[11px] text-slate-500">({tx.productSku})</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <TransactionBadge
                          type={tx.type}
                          adjustmentDirection={tx.adjustmentDirection}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {formatNumber(tx.quantity)} {tx.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        {formatNumber(tx.previousStock)} → {formatNumber(tx.updatedStock)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {tx.relatedCombinationName
                          ? `${tx.relatedCombinationName}${
                              tx.unitsAssembled ? ` (×${tx.unitsAssembled})` : ""
                            } — `
                          : tx.sellerName
                          ? `${tx.sellerName} — `
                          : ""}
                        {tx.reason || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Pagination
        currentPage={safePage}
        totalItems={filteredTransactions.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
      />
    </div>
  );
}
