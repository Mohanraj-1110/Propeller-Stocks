import { useMemo, useState } from "react";
import { Download, History, Search, ArrowUpDown } from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import LoadingSpinner from "../components/common/LoadingSpinner";
import EmptyState from "../components/common/EmptyState";
import Pagination from "../components/common/Pagination";
import { TransactionBadge } from "../components/common/StatusBadge";
import { exportTransactionsToCSV } from "../utils/exportReports";
import {
  endOfDay,
  formatCurrency,
  formatDateTime,
  formatNumber,
  startOfDay,
  toJsDate,
} from "../utils/formatters";

const PAGE_SIZE = 15;

export default function TransactionHistoryPage() {
  const { transactions, stockItems, sellers, loading } = useInventory();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [productFilter, setProductFilter] = useState("ALL");
  const [sellerFilter, setSellerFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("date_desc");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const start = startDate ? startOfDay(new Date(startDate)) : null;
    const end = endDate ? endOfDay(new Date(endDate)) : null;

    const list = transactions.filter((tx) => {
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (productFilter !== "ALL" && tx.stockItemId !== productFilter) return false;
      if (sellerFilter !== "ALL" && tx.sellerId !== sellerFilter) return false;

      const txDate = toJsDate(tx.transactionDate || tx.createdAt);
      if (start && (!txDate || txDate < start)) return false;
      if (end && (!txDate || txDate > end)) return false;

      if (!q) return true;
      return (
        tx.txCode?.toLowerCase().includes(q) ||
        tx.id?.toLowerCase().includes(q) ||
        tx.productName?.toLowerCase().includes(q) ||
        tx.productSku?.toLowerCase().includes(q) ||
        tx.sellerName?.toLowerCase().includes(q) ||
        tx.relatedCombinationName?.toLowerCase().includes(q) ||
        tx.reason?.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      const da = toJsDate(a.transactionDate || a.createdAt)?.getTime() || 0;
      const db = toJsDate(b.transactionDate || b.createdAt)?.getTime() || 0;
      if (sortBy === "date_asc") return da - db;
      if (sortBy === "qty_desc") return Number(b.quantity || 0) - Number(a.quantity || 0);
      if (sortBy === "qty_asc") return Number(a.quantity || 0) - Number(b.quantity || 0);
      if (sortBy === "product_asc") return (a.productName || "").localeCompare(b.productName || "");
      return db - da;
    });
  }, [
    transactions,
    search,
    typeFilter,
    productFilter,
    sellerFilter,
    startDate,
    endDate,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTransactions.slice(start, start + PAGE_SIZE);
  }, [filteredTransactions, safePage]);

  if (loading) {
    return <LoadingSpinner label="Loading transaction ledger..." />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Stock Transaction History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Immutable audit log of all incoming purchases, sales, product assembly usage, and
              adjustments.
            </p>
          </div>

          <button
            type="button"
            disabled={filteredTransactions.length === 0}
            onClick={() =>
              exportTransactionsToCSV(
                filteredTransactions,
                `propeller-transactions-${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50 sm:min-h-10 sm:w-auto"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV ({filteredTransactions.length})</span>
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search Tx ID, product, SKU, seller, combination..."
              className="min-h-11 w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
          >
            <option value="ALL">All Types</option>
            <option value="IN">IN (Incoming)</option>
            <option value="OUT">OUT (Sold / Dispatched)</option>
            <option value="USED">USED (Assembled / Used)</option>
            <option value="ADJUSTMENT">ADJUSTMENT</option>
          </select>

          <select
            value={productFilter}
            onChange={(e) => {
              setProductFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
          >
            <option value="ALL">All Products</option>
            {stockItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          <select
            value={sellerFilter}
            onChange={(e) => {
              setSellerFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
          >
            <option value="ALL">All Sellers</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-10"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="qty_desc">Highest Quantity</option>
              <option value="qty_asc">Lowest Quantity</option>
              <option value="product_asc">Product A–Z</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <span className="font-medium text-slate-500">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-10 flex-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-9 sm:flex-initial"
            />
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <span className="font-medium text-slate-500">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-10 flex-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none sm:min-h-9 sm:flex-initial"
            />
          </div>
          {(search ||
            typeFilter !== "ALL" ||
            productFilter !== "ALL" ||
            sellerFilter !== "ALL" ||
            startDate ||
            endDate) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setTypeFilter("ALL");
                setProductFilter("ALL");
                setSellerFilter("ALL");
                setStartDate("");
                setEndDate("");
                setCurrentPage(1);
              }}
              className="min-h-9 text-left font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {filteredTransactions.length === 0 ? (
        <EmptyState
          icon={History}
          title="No transactions found"
          description="Stock movements from incoming purchases, outgoing sales, adjustments, and product assemblies appear here automatically."
        />
      ) : (
        <>
          {/* Mobile Transaction Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {paginatedTransactions.map((tx) => (
              <div
                key={tx.id}
                className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-semibold text-slate-500">
                      {tx.txCode || tx.id.slice(0, 10)}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                      {tx.productName}
                    </p>
                    <p className="text-[11px] text-slate-500">{tx.productSku}</p>
                  </div>
                  <TransactionBadge
                    type={tx.type}
                    adjustmentDirection={tx.adjustmentDirection}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500">Quantity</span>
                    <p className="font-bold text-slate-900">
                      {formatNumber(tx.quantity)} {tx.unit}
                    </p>
                    {tx.totalAmount > 0 && (
                      <p className="text-[11px] text-slate-500">
                        {formatCurrency(tx.totalAmount)}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500">Stock Change</span>
                    <p className="font-semibold text-slate-700">
                      {formatNumber(tx.previousStock)} →{" "}
                      <strong className="text-slate-900">{formatNumber(tx.updatedStock)}</strong>
                    </p>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-slate-600">
                  {(tx.sellerName || tx.relatedCombinationName) && (
                    <p className="font-medium text-indigo-700">
                      {tx.sellerName
                        ? `Seller: ${tx.sellerName}${tx.sellerCompany ? ` (${tx.sellerCompany})` : ""}`
                        : `Combination: ${tx.relatedCombinationName}${
                            tx.unitsAssembled ? ` (×${tx.unitsAssembled})` : ""
                          }`}
                    </p>
                  )}
                  <p className="text-slate-700">{tx.reason || "—"}</p>
                  <div className="flex items-center justify-between pt-1 text-slate-400">
                    <span>By {tx.performedByName || tx.performedByEmail || "System"}</span>
                    <span>{formatDateTime(tx.transactionDate || tx.createdAt)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Tablet / Laptop / Desktop Table (md+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Transaction ID</th>
                    <th className="px-3 py-3 font-semibold">Date & Time</th>
                    <th className="px-3 py-3 font-semibold">Product</th>
                    <th className="px-3 py-3 font-semibold">Type</th>
                    <th className="px-3 py-3 text-right font-semibold">Quantity</th>
                    <th className="px-3 py-3 text-right font-semibold">Prev → Updated</th>
                    <th className="px-3 py-3 font-semibold">Seller / Combination</th>
                    <th className="px-4 py-3 font-semibold">Reason & User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700">
                        {tx.txCode || tx.id.slice(0, 10)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                        {formatDateTime(tx.transactionDate || tx.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-900">{tx.productName}</p>
                        <p className="text-[11px] text-slate-500">{tx.productSku}</p>
                      </td>
                      <td className="px-3 py-3">
                        <TransactionBadge
                          type={tx.type}
                          adjustmentDirection={tx.adjustmentDirection}
                        />
                      </td>
                      <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-slate-900">
                        {formatNumber(tx.quantity)} {tx.unit}
                        {tx.totalAmount > 0 && (
                          <p className="text-[11px] font-normal text-slate-500">
                            {formatCurrency(tx.totalAmount)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap text-slate-600">
                        {formatNumber(tx.previousStock)} →{" "}
                        <span className="font-semibold text-slate-900">
                          {formatNumber(tx.updatedStock)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {tx.sellerName ? (
                          <div>
                            <p className="font-medium text-emerald-700">{tx.sellerName}</p>
                            {tx.sellerCompany && (
                              <p className="text-[11px] text-slate-500">{tx.sellerCompany}</p>
                            )}
                          </div>
                        ) : tx.relatedCombinationName ? (
                          <div>
                            <p className="font-medium text-indigo-700">
                              {tx.relatedCombinationName}
                            </p>
                            {tx.unitsAssembled && (
                              <p className="text-[11px] text-slate-500">
                                {tx.unitsAssembled} units assembled
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="max-w-xs text-slate-700">{tx.reason || "—"}</p>
                        <p className="text-[11px] text-slate-400">
                          By {tx.performedByName || tx.performedByEmail || "System"}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            currentPage={safePage}
            totalItems={filteredTransactions.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </>
      )}
    </div>
  );
}
