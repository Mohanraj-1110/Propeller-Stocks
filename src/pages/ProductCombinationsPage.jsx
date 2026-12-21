import { useMemo, useState } from "react";
import {
  Layers,
  Plus,
  Pencil,
  Trash2,
  Hammer,
  AlertTriangle,
  CheckCircle2,
  Search,
  Truck,
  PackageCheck,
} from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingSpinner from "../components/common/LoadingSpinner";
import EmptyState from "../components/common/EmptyState";
import ImageWithFallback from "../components/common/ImageWithFallback";
import ConfirmDialog from "../components/common/ConfirmDialog";
import CombinationModal from "../components/modals/CombinationModal";
import AssembleCombinationModal from "../components/modals/AssembleCombinationModal";
import DispatchProductModal from "../components/modals/DispatchProductModal";
import { deleteCombination } from "../services/inventoryService";
import { formatNumber } from "../utils/formatters";

export default function ProductCombinationsPage() {
  const { combinations, stockItemMap, stockItems, loading } = useInventory();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [comboModal, setComboModal] = useState({ open: false, combination: null });
  const [assembleTarget, setAssembleTarget] = useState(null);
  const [dispatchTarget, setDispatchTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const enrichedCombinations = useMemo(() => {
    const q = search.trim().toLowerCase();

    return combinations
      .filter((c) => {
        if (!q) return true;
        return (
          c.name?.toLowerCase().includes(q) ||
          c.sku?.toLowerCase().includes(q) ||
          c.category?.toLowerCase().includes(q) ||
          c.components?.some((comp) => comp.componentName?.toLowerCase().includes(q))
        );
      })
      .map((combo) => {
        const reqMap = new Map();
        const resolvedComponents = (combo.components || []).map((comp) => {
          const liveItem = stockItemMap.get(comp.stockItemId);
          const req = Number(comp.quantityRequired || 0);
          reqMap.set(comp.stockItemId, (reqMap.get(comp.stockItemId) || 0) + req);

          return {
            ...comp,
            liveName: liveItem?.name || comp.componentName || "Missing Item",
            liveSku: liveItem?.sku || comp.sku || "—",
            liveUnit: liveItem?.unit || comp.unit || "Pieces",
            liveImage: comp.imageUrl || liveItem?.imageUrl || "",
            availableStock: Number(liveItem?.currentStock ?? 0),
            exists: Boolean(liveItem),
          };
        });

        let maxBuildable = resolvedComponents.length > 0 ? Infinity : 0;
        for (const [itemId, totalReq] of reqMap.entries()) {
          const liveItem = stockItemMap.get(itemId);
          if (!liveItem || totalReq <= 0) {
            maxBuildable = 0;
            break;
          }
          const canBuild = Math.floor(Number(liveItem.currentStock || 0) / totalReq);
          if (canBuild < maxBuildable) maxBuildable = canBuild;
        }
        if (maxBuildable === Infinity) maxBuildable = 0;

        return {
          ...combo,
          producedStock: Number(combo.producedStock || 0),
          resolvedComponents,
          maxBuildable,
        };
      });
  }, [combinations, stockItemMap, search]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCombination(deleteTarget.id);
      showToast({
        type: "success",
        title: "Product Deleted",
        message: `${deleteTarget.name} has been removed.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        type: "error",
        title: "Delete Failed",
        message: err.message || "Could not delete product.",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading products & recipes..." />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Products & Combinations (Finished Goods)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Store finished products (like Automater & Motor Mater), link every stock item used to
              produce 1 unit, and track Ready Stock automatically when producing or dispatching.
            </p>
          </div>
          <button
            type="button"
            disabled={stockItems.length === 0}
            onClick={() => setComboModal({ open: true, combination: null })}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50 sm:min-h-9 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Store New Product</span>
          </button>
        </div>

        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, SKU, or used component names..."
            className="min-h-11 w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>
      </div>

      {/* Combinations Grid */}
      {enrichedCombinations.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No products stored yet"
          description={
            stockItems.length === 0
              ? "First add your raw materials / components (like MDF Sheet, Screws, Nuts) in Stock Management, then store finished products here."
              : "Store your finished products (e.g., Automater, Motor Mater) and link the stock items used to produce each unit."
          }
          action={
            stockItems.length > 0 ? (
              <button
                type="button"
                onClick={() => setComboModal({ open: true, combination: null })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Store First Product
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:gap-6">
          {enrichedCombinations.map((combo) => {
            const canBuild = combo.maxBuildable > 0;
            const hasReadyStock = combo.producedStock > 0;

            return (
              <div
                key={combo.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <ImageWithFallback
                      src={combo.imageUrl}
                      alt={combo.name}
                      className="h-14 w-14 rounded-xl"
                      iconClassName="h-6 w-6"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{combo.name}</h3>
                        {combo.sku && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            {combo.sku}
                          </span>
                        )}
                        <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          {combo.category || "Finished Product"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {combo.description || "Finished product linked to raw stock components."}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setComboModal({ open: true, combination: combo })}
                      className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 sm:min-h-8 sm:min-w-8"
                      title="Edit product & recipe"
                      aria-label={`Edit ${combo.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(combo)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-rose-600 transition hover:bg-rose-50 sm:min-h-8 sm:min-w-8"
                        title="Delete product"
                        aria-label={`Delete ${combo.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Ready Stock + Buildable Capacity Strip */}
                <div className="grid grid-cols-2 gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-xs sm:px-5">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500 uppercase">
                        Ready Stock
                      </p>
                      <p className="text-sm font-bold text-slate-900">
                        {formatNumber(combo.producedStock)} units
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 text-right">
                    <div>
                      <p className="text-[10px] font-semibold text-slate-500 uppercase">
                        Can Produce
                      </p>
                      <p
                        className={`text-sm font-bold ${
                          canBuild ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {formatNumber(combo.maxBuildable)} units
                      </p>
                    </div>
                    {canBuild ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <button
                    type="button"
                    disabled={!canBuild}
                    onClick={() => setAssembleTarget(combo)}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:min-h-9"
                  >
                    <Hammer className="h-4 w-4" />
                    <span>Produce / Assemble</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasReadyStock}
                    onClick={() => setDispatchTarget(combo)}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9"
                  >
                    <Truck className="h-4 w-4 text-rose-600" />
                    <span>Dispatch Ready ({formatNumber(combo.producedStock)})</span>
                  </button>
                </div>

                {/* Mobile Component Cards (< sm) */}
                <div className="divide-y divide-slate-100 sm:hidden">
                  {combo.resolvedComponents.map((comp, idx) => {
                    const supportedUnits =
                      comp.exists && comp.quantityRequired > 0
                        ? Math.floor(comp.availableStock / Number(comp.quantityRequired))
                        : 0;
                    const isBottleneck = supportedUnits === 0;

                    return (
                      <div key={`${comp.stockItemId}-${idx}`} className="space-y-2 p-4">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ImageWithFallback
                              src={comp.liveImage}
                              alt={comp.liveName}
                              className="h-10 w-10 rounded-lg"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-900">
                                {comp.liveName}
                              </p>
                              <p className="text-[11px] text-slate-500">{comp.liveSku}</p>
                            </div>
                          </div>
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isBottleneck
                                ? "bg-rose-50 text-rose-700"
                                : supportedUnits < 5
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            Max {formatNumber(supportedUnits)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
                          <div>
                            <span className="text-slate-500">Used / Unit: </span>
                            <strong className="text-slate-900">
                              {formatNumber(comp.quantityRequired)} {comp.liveUnit}
                            </strong>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-500">In Stock: </span>
                            <strong className="text-slate-900">
                              {comp.exists
                                ? `${formatNumber(comp.availableStock)} ${comp.liveUnit}`
                                : "Missing"}
                            </strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Components Table (sm+) */}
                <div className="hidden flex-1 overflow-x-auto sm:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                      <tr>
                        <th className="px-5 py-2.5 font-semibold">Used Product</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Used / Unit</th>
                        <th className="px-3 py-2.5 text-right font-semibold">In Stock</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Max Units</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {combo.resolvedComponents.map((comp, idx) => {
                        const supportedUnits =
                          comp.exists && comp.quantityRequired > 0
                            ? Math.floor(comp.availableStock / Number(comp.quantityRequired))
                            : 0;
                        const isBottleneck = supportedUnits === 0;

                        return (
                          <tr key={`${comp.stockItemId}-${idx}`} className="hover:bg-slate-50/60">
                            <td className="px-5 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <ImageWithFallback
                                  src={comp.liveImage}
                                  alt={comp.liveName}
                                  className="h-8 w-8 rounded-lg"
                                />
                                <div>
                                  <p className="font-semibold text-slate-900">{comp.liveName}</p>
                                  <p className="text-[11px] text-slate-500">{comp.liveSku}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                              {formatNumber(comp.quantityRequired)} {comp.liveUnit}
                            </td>
                            <td className="px-3 py-2.5 text-right text-slate-600">
                              {comp.exists
                                ? `${formatNumber(comp.availableStock)} ${comp.liveUnit}`
                                : "Missing"}
                            </td>
                            <td className="px-5 py-2.5 text-right">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  isBottleneck
                                    ? "bg-rose-50 text-rose-700"
                                    : supportedUnits < 5
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {formatNumber(supportedUnits)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CombinationModal
        isOpen={comboModal.open}
        onClose={() => setComboModal({ open: false, combination: null })}
        combination={comboModal.combination}
      />

      <AssembleCombinationModal
        isOpen={Boolean(assembleTarget)}
        onClose={() => setAssembleTarget(null)}
        combination={assembleTarget}
      />

      <DispatchProductModal
        isOpen={Boolean(dispatchTarget)}
        onClose={() => setDispatchTarget(null)}
        combination={dispatchTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete Stored Product"
        message={`Delete "${deleteTarget?.name}"? Individual raw stock items and historical transactions will remain untouched.`}
        confirmLabel="Delete Product"
      />
    </div>
  );
}
