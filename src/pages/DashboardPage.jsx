import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  Boxes,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Plus,
  Sparkles,
  ArrowRight,
  Layers,
} from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ImageWithFallback from "../components/common/ImageWithFallback";
import { StockLevelBadge, TransactionBadge } from "../components/common/StatusBadge";
import StockMovementChart from "../components/charts/StockMovementChart";
import CategoryBreakdownChart from "../components/charts/CategoryBreakdownChart";
import StockItemModal from "../components/modals/StockItemModal";
import StockOperationModal from "../components/modals/StockOperationModal";
import { seedStarterInventory } from "../services/inventoryService";
import {
  endOfDay,
  formatDateTime,
  formatNumber,
  startOfDay,
  toJsDate,
} from "../utils/formatters";

export default function DashboardPage() {
  const { stockItems, lowStockItems, transactions, combinations, loading } = useInventory();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [opModalState, setOpModalState] = useState({
    open: false,
    mode: "IN",
    itemId: "",
  });
  const [seeding, setSeeding] = useState(false);
  const [todayDate] = useState(() => new Date());

  const metrics = useMemo(() => {
    const todayStart = startOfDay(todayDate);
    const todayEnd = endOfDay(todayDate);

    const totalStockAvailable = stockItems.reduce(
      (sum, item) => sum + Number(item.currentStock || 0),
      0
    );

    let todayIncoming = 0;
    let todayOutgoing = 0;

    for (const tx of transactions) {
      const txDate = toJsDate(tx.transactionDate || tx.createdAt);
      if (!txDate || txDate < todayStart || txDate > todayEnd) continue;
      const qty = Number(tx.quantity || 0);
      if (tx.type === "IN") todayIncoming += qty;
      if (tx.type === "OUT" || tx.type === "USED") todayOutgoing += qty;
    }

    return {
      totalProducts: stockItems.length,
      totalStockAvailable,
      todayIncoming,
      todayOutgoing,
      lowStockCount: lowStockItems.length,
    };
  }, [stockItems, lowStockItems, transactions, todayDate]);

  const last7DaysChartData = useMemo(() => {
    const buckets = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(todayDate);
      day.setDate(todayDate.getDate() - i);
      const dayStart = startOfDay(day);
      const dayEnd = endOfDay(day);
      const label = new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
      }).format(day);

      buckets.push({
        key: dayStart.toISOString(),
        label,
        start: dayStart,
        end: dayEnd,
        incoming: 0,
        outgoing: 0,
      });
    }

    for (const tx of transactions) {
      const d = toJsDate(tx.transactionDate || tx.createdAt);
      if (!d) continue;
      const bucket = buckets.find((b) => d >= b.start && d <= b.end);
      if (!bucket) continue;
      const qty = Number(tx.quantity || 0);
      if (tx.type === "IN") bucket.incoming += qty;
      if (tx.type === "OUT" || tx.type === "USED") bucket.outgoing += qty;
    }

    return buckets;
  }, [transactions, todayDate]);

  const recentTransactions = useMemo(() => transactions.slice(0, 8), [transactions]);

  const handleSeedStarter = async () => {
    setSeeding(true);
    try {
      await seedStarterInventory(user);
      showToast({
        type: "success",
        title: "Starter Inventory Loaded",
        message: "Created Automater, Motor Mater, component stock items, and sample sellers.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Seed Failed",
        message: err.message || "Could not initialize starter inventory.",
      });
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Syncing live inventory dashboard..." />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:flex-row lg:items-center">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">Inventory Overview</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Real-time stock levels, daily movements, and {combinations.length} active product
            combinations.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => setOpModalState({ open: true, mode: "IN", itemId: "" })}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 sm:min-h-9"
          >
            <ArrowDownLeft className="h-4 w-4 shrink-0" />
            <span>Add Stock</span>
          </button>
          <button
            type="button"
            onClick={() => setOpModalState({ open: true, mode: "OUT", itemId: "" })}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 sm:min-h-9"
          >
            <ArrowUpRight className="h-4 w-4 shrink-0" />
            <span>Remove Stock</span>
          </button>
          <button
            type="button"
            onClick={() => setItemModalOpen(true)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:min-h-9"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add Stock Item</span>
          </button>
          <Link
            to="/combinations"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:min-h-9"
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span>Products & Recipes</span>
          </Link>
        </div>
      </div>

      {/* Empty DB onboarding helper */}
      {stockItems.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-indigo-950">
                Your Firestore inventory is currently empty
              </h3>
              <p className="mt-0.5 text-xs text-indigo-800">
                Add your own products above, or initialize starter data (Automater, Motor Mater,
                Screws, Nuts, Bolts, Washers, and Sellers) directly into Firestore.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedStarter}
            className="min-h-11 w-full shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 sm:min-h-9 sm:w-auto"
          >
            {seeding ? "Initializing..." : "Initialize Starter Inventory"}
          </button>
        </div>
      )}

      {/* KPI Cards: 1-col @320px, 2-col @375px+, 4-col @laptop, 5-col @xl */}
      <div className="grid grid-cols-1 gap-3 min-[370px]:grid-cols-2 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Total Products</span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 sm:h-9 sm:w-9">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-xl font-bold text-slate-900 sm:mt-3 sm:text-2xl">
            {formatNumber(metrics.totalProducts)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">Unique SKUs tracked</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Stock Available</span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 sm:h-9 sm:w-9">
              <Boxes className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-xl font-bold text-slate-900 sm:mt-3 sm:text-2xl">
            {formatNumber(metrics.totalStockAvailable)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">Units across all items</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Today&apos;s Incoming</span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:h-9 sm:w-9">
              <ArrowDownLeft className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-xl font-bold text-emerald-700 sm:mt-3 sm:text-2xl">
            +{formatNumber(metrics.todayIncoming)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">Units received today</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Today&apos;s Out / Used</span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 sm:h-9 sm:w-9">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-xl font-bold text-rose-700 sm:mt-3 sm:text-2xl">
            -{formatNumber(metrics.todayOutgoing)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">Sold or assembled today</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs min-[370px]:col-span-2 sm:p-5 lg:col-span-4 xl:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Low-Stock Products</span>
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${
                metrics.lowStockCount > 0
                  ? "bg-amber-50 text-amber-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2 sm:mt-3 xl:block">
            <p
              className={`text-xl font-bold sm:text-2xl ${
                metrics.lowStockCount > 0 ? "text-amber-600" : "text-slate-900"
              }`}
            >
              {formatNumber(metrics.lowStockCount)}
            </p>
            <p className="text-[11px] text-slate-500 sm:mt-1 sm:text-xs">
              {metrics.lowStockCount > 0 ? "Needs restocking" : "All levels healthy"}
            </p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">7-Day Stock Movement</h3>
              <p className="text-xs text-slate-500">
                Daily incoming vs outgoing/used stock volume
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <span>Reports</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <StockMovementChart data={last7DaysChartData} />
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">Stock by Category</h3>
            <p className="text-xs text-slate-500">Available units grouped by category</p>
          </div>
          <CategoryBreakdownChart items={stockItems} />
        </div>
      </div>

      {/* Low Stock & Recent Transactions */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5 xl:gap-6">
        {/* Low Stock Products */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-xs xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">Low-Stock Alerts</h3>
              <p className="text-xs text-slate-500">Items at or below minimum threshold</p>
            </div>
            <Link
              to="/stock?status=low"
              className="shrink-0 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View All
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              All inventory items are currently above minimum stock thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockItems.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 sm:flex-nowrap sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-10 w-10 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatNumber(item.currentStock)} / Min {formatNumber(item.minStockLevel)}{" "}
                        {item.unit}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StockLevelBadge
                      currentStock={item.currentStock}
                      minStockLevel={item.minStockLevel}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setOpModalState({ open: true, mode: "IN", itemId: item.id })
                      }
                      className="min-h-9 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 sm:min-h-0"
                    >
                      +Restock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-xs xl:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">Recent Stock Transactions</h3>
              <p className="text-xs text-slate-500">Latest real-time inventory ledger activity</p>
            </div>
            <Link
              to="/transactions"
              className="shrink-0 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Full History
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No stock transactions recorded yet.
            </div>
          ) : (
            <>
              {/* Mobile Transaction Cards */}
              <div className="divide-y divide-slate-100 md:hidden">
                {recentTransactions.map((tx) => (
                  <div key={tx.id} className="space-y-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {tx.productName}
                        </p>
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
                        {formatNumber(tx.previousStock)} →{" "}
                        <strong className="text-slate-900">
                          {formatNumber(tx.updatedStock)}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">
                        {tx.relatedCombinationName
                          ? `${tx.relatedCombinationName}${
                              tx.unitsAssembled ? ` (×${tx.unitsAssembled})` : ""
                            }`
                          : tx.sellerName || tx.reason || "—"}
                      </span>
                      <span className="shrink-0">
                        {formatDateTime(tx.transactionDate || tx.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet / Laptop / Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Product</th>
                      <th className="px-3 py-2.5 font-semibold">Type</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Stock Change</th>
                      <th className="px-4 py-2.5 font-semibold">Date & Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">{tx.productName}</p>
                          <p className="text-[11px] text-slate-500">{tx.productSku}</p>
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
                          {formatNumber(tx.previousStock)} →{" "}
                          <span className="font-semibold text-slate-900">
                            {formatNumber(tx.updatedStock)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="text-slate-700">
                            {formatDateTime(tx.transactionDate || tx.createdAt)}
                          </p>
                          <p className="max-w-52 truncate text-[11px] text-slate-500">
                            {tx.relatedCombinationName
                              ? `${tx.relatedCombinationName}${
                                  tx.unitsAssembled ? ` (×${tx.unitsAssembled})` : ""
                                }`
                              : tx.sellerName || tx.reason || "—"}
                          </p>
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

      {/* Modals */}
      <StockItemModal isOpen={itemModalOpen} onClose={() => setItemModalOpen(false)} />
      <StockOperationModal
        isOpen={opModalState.open}
        onClose={() => setOpModalState((s) => ({ ...s, open: false }))}
        initialMode={opModalState.mode}
        preselectedItemId={opModalState.itemId}
      />
    </div>
  );
}
