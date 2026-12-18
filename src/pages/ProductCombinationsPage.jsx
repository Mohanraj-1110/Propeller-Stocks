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
import { deleteCombination } from "../services/inventoryService";
import { formatNumber } from "../utils/formatters";

export default function ProductCombinationsPage() {
  const { combinations, stockItemMap, stockItems, loading } = useInventory();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [comboModal, setComboModal] = useState({ open: false, combination: null });
  const [assembleTarget, setAssembleTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const enrichedCombinations = useMemo(() => {
    const q = search.trim().toLowerCase();

    return combinations
      .filter((c) => {
        if (!q) return true;
        return (
          c.name?.toLowerCase().includes(q) ||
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
        title: "Combination Deleted",
        message: `${deleteTarget.name} has been removed.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        type: "error",
        title: "Delete Failed",
        message: err.message || "Could not delete combination.",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading product combinations..." />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Product Combinations (Automater & Motor Mater)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Assembling or using any product combination automatically deducts all linked
              component quantities from Stock Management in a single atomic transaction.
            </p>
          </div>
          <button
            type="button"
            disabled={stockItems.length === 0}
            onClick={() => setComboModal({ open: true, combination: null })}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50 sm:min-h-9 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>New Combination</span>
          </button>
        </div>

        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search combinations or component names..."
            className="min-h-11 w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>
      </div>

      {/* Combinations Grid */}
      {enrichedCombinations.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No product combinations found"
          description={
            stockItems.length === 0
              ? "Add stock components in Stock Management first, or initialize starter inventory from the Dashboard."
              : "Create product combinations like Automater and Motor Mater to link components with live stock."
          }
          action={
            stockItems.length > 0 ? (
              <button
                type="button"
                onClick={() => setComboModal({ open: true, combination: null })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create Product Combination
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:gap-6">
          {enrichedCombinations.map((combo) => {
            const canBuild = combo.maxBuildable > 0;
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
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {combo.category || "Assembly"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {combo.description || "Bill of materials linked to live stock."}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setComboModal({ open: true, combination: combo })}
                      className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 sm:min-h-8 sm:min-w-8"
                      title="Edit combination"
                      aria-label={`Edit ${combo.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(combo)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-rose-600 transition hover:bg-rose-50 sm:min-h-8 sm:min-w-8"
                        title="Delete combination"
                        aria-label={`Delete ${combo.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Capacity Banner + Primary Assemble Button */}
                <div
                  className={`flex flex-col justify-between gap-3 px-4 py-3 text-xs sm:flex-row sm:items-center sm:px-5 ${
                    canBuild
                      ? "bg-emerald-50/70 text-emerald-900"
                      : "bg-rose-50/80 text-rose-900"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {canBuild ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span>
                      Buildable Capacity:{" "}
                      <strong className="text-sm">{formatNumber(combo.maxBuildable)}</strong>{" "}
                      {combo.maxBuildable === 1 ? "unit" : "units"} available
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!canBuild}
                    onClick={() => setAssembleTarget(combo)}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:min-h-9 sm:w-auto"
                  >
                    <Hammer className="h-4 w-4" />
                    <span>Assemble / Use {combo.name}</span>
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
                            <span className="text-slate-500">Required / Unit: </span>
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
                        <th className="px-5 py-2.5 font-semibold">Component</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Required / Unit</th>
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

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete Product Combination"
        message={`Delete "${deleteTarget?.name}"? Individual stock items and historical transactions will remain untouched.`}
        confirmLabel="Delete Combination"
      />
    </div>
  );
}
