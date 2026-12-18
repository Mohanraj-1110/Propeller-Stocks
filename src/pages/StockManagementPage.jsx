import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Pencil,
  Trash2,
  Boxes,
} from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingSpinner from "../components/common/LoadingSpinner";
import EmptyState from "../components/common/EmptyState";
import ImageWithFallback from "../components/common/ImageWithFallback";
import { StockLevelBadge } from "../components/common/StatusBadge";
import ConfirmDialog from "../components/common/ConfirmDialog";
import Pagination from "../components/common/Pagination";
import StockItemModal from "../components/modals/StockItemModal";
import StockOperationModal from "../components/modals/StockOperationModal";
import { deleteStockItem } from "../services/inventoryService";
import { formatCurrency, formatNumber } from "../utils/formatters";

const PAGE_SIZE = 12;

export default function StockManagementPage() {
  const { stockItems, categories, loading } = useInventory();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") || "ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const [itemModal, setItemModal] = useState({ open: false, item: null });
  const [opModal, setOpModal] = useState({ open: false, mode: "IN", itemId: "" });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockItems.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;

      const current = Number(item.currentStock || 0);
      const min = Number(item.minStockLevel || 0);
      if (statusFilter === "low" && current > min) return false;
      if (statusFilter === "out" && current > 0) return false;
      if (statusFilter === "healthy" && current <= min) return false;

      if (!q) return true;
      return (
        item.name?.toLowerCase().includes(q) ||
        item.sku?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        item.supplierName?.toLowerCase().includes(q)
      );
    });
  }, [stockItems, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStockItem(deleteTarget.id);
      showToast({
        type: "success",
        title: "Product Deleted",
        message: `${deleteTarget.name} was removed from Stock Management.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        type: "error",
        title: "Delete Failed",
        message: err.message || "Could not delete stock item.",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading stock items..." />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Action & Filter Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">Stock Inventory</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Manage individual components, supplier links, and transactional IN/OUT/ADJUST
              operations.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => setOpModal({ open: true, mode: "IN", itemId: "" })}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 sm:min-h-9"
            >
              <ArrowDownLeft className="h-4 w-4 shrink-0" />
              <span>Add Stock (IN)</span>
            </button>
            <button
              type="button"
              onClick={() => setOpModal({ open: true, mode: "OUT", itemId: "" })}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 sm:min-h-9"
            >
              <ArrowUpRight className="h-4 w-4 shrink-0" />
              <span>Remove Stock</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setOpModal({ open: true, mode: "ADJUSTMENT", itemId: "" })}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:min-h-9"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                <span>Adjust</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setItemModal({ open: true, item: null })}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:min-h-9"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>New Product</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search product name, SKU, category, or supplier..."
              className="min-h-11 w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-10"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              setCurrentPage(1);
              if (val !== "low" && searchParams.has("status")) {
                searchParams.delete("status");
                setSearchParams(searchParams);
              }
            }}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-10"
          >
            <option value="ALL">All Stock Statuses</option>
            <option value="healthy">Healthy Stock</option>
            <option value="low">Low Stock (≤ Min)</option>
            <option value="out">Out of Stock (0)</option>
          </select>
        </div>
      </div>

      {/* Empty State or Responsive Cards + Table */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No matching stock items"
          description={
            stockItems.length === 0
              ? "Add your first stock product to start tracking inventory."
              : "Try clearing or changing your search and filter criteria."
          }
          action={
            stockItems.length === 0 ? (
              <button
                type="button"
                onClick={() => setItemModal({ open: true, item: null })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add First Product
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {/* Mobile & Large Mobile Product Cards (< md) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden">
            {paginatedItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-14 w-14 rounded-xl"
                      iconClassName="h-6 w-6"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-slate-900">
                          {item.name}
                        </h3>
                      </div>
                      <p className="text-xs font-medium text-slate-500">SKU: {item.sku}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {item.category || "General"}
                        </span>
                        <StockLevelBadge
                          currentStock={item.currentStock}
                          minStockLevel={item.minStockLevel}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-500">Available Stock</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {formatNumber(item.currentStock)}{" "}
                        <span className="text-xs font-medium text-slate-500">{item.unit}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Min Alert Level</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-700">
                        {formatNumber(item.minStockLevel)} {item.unit}
                      </p>
                    </div>
                    <div className="col-span-2 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                      <span className="truncate">
                        Supplier: <strong>{item.supplierName || "—"}</strong>
                      </span>
                      <span className="shrink-0 font-semibold text-slate-800">
                        {item.purchasePrice ? formatCurrency(item.purchasePrice) : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Touch-friendly Action Bar */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOpModal({ open: true, mode: "IN", itemId: item.id })}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                    >
                      <ArrowDownLeft className="h-4 w-4" />
                      Add Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpModal({ open: true, mode: "OUT", itemId: item.id })}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                      Remove Stock
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpModal({ open: true, mode: "ADJUSTMENT", itemId: item.id })
                        }
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Adjust
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setItemModal({ open: true, item })}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Delete ${item.name}`}
                        className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Tablet, Laptop & Desktop Table (md+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold lg:px-5">Product</th>
                    <th className="px-3 py-3 font-semibold">Category</th>
                    <th className="px-3 py-3 text-right font-semibold">Available</th>
                    <th className="px-3 py-3 text-right font-semibold">Min Level</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Supplier & Price</th>
                    <th className="px-4 py-3 text-right font-semibold lg:px-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 lg:px-5">
                        <div className="flex items-center gap-3">
                          <ImageWithFallback
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-11 w-11 rounded-xl"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{item.name}</p>
                            <p className="text-[11px] font-medium text-slate-500">
                              SKU: {item.sku}
                            </p>
                            {item.description && (
                              <p className="mt-0.5 max-w-xs truncate text-[11px] text-slate-400">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                          {item.category || "General"}
                        </span>
                      </td>

                      <td className="px-3 py-3.5 text-right whitespace-nowrap">
                        <span className="text-sm font-bold text-slate-900">
                          {formatNumber(item.currentStock)}
                        </span>{" "}
                        <span className="text-slate-500">{item.unit}</span>
                      </td>

                      <td className="px-3 py-3.5 text-right whitespace-nowrap text-slate-600">
                        {formatNumber(item.minStockLevel)} {item.unit}
                      </td>

                      <td className="px-3 py-3.5">
                        <StockLevelBadge
                          currentStock={item.currentStock}
                          minStockLevel={item.minStockLevel}
                        />
                      </td>

                      <td className="px-3 py-3.5">
                        <p className="font-medium text-slate-800">
                          {item.supplierName || "—"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.purchasePrice ? formatCurrency(item.purchasePrice) : "No unit price"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 lg:px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setOpModal({ open: true, mode: "IN", itemId: item.id })
                            }
                            title="Add Incoming Stock"
                            className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            +IN
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOpModal({ open: true, mode: "OUT", itemId: item.id })
                            }
                            title="Remove Outgoing / Used Stock"
                            className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            -OUT
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() =>
                                setOpModal({ open: true, mode: "ADJUSTMENT", itemId: item.id })
                              }
                              title="Adjust Stock"
                              className="rounded-lg bg-indigo-50 p-1.5 text-indigo-700 hover:bg-indigo-100"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setItemModal({ open: true, item })}
                            title="Edit Product Details"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              title="Delete Product"
                              className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            currentPage={safePage}
            totalItems={filteredItems.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </>
      )}

      <StockItemModal
        isOpen={itemModal.open}
        onClose={() => setItemModal({ open: false, item: null })}
        item={itemModal.item}
      />

      <StockOperationModal
        isOpen={opModal.open}
        onClose={() => setOpModal((s) => ({ ...s, open: false }))}
        initialMode={opModal.mode}
        preselectedItemId={opModal.itemId}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete Stock Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.sku})? Past transaction records will remain intact for auditing.`}
        confirmLabel="Delete Product"
      />
    </div>
  );
}
