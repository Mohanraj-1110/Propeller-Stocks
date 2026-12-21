import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Layers } from "lucide-react";
import Modal from "../common/Modal";
import ConfirmDialog from "../common/ConfirmDialog";
import ImageWithFallback from "../common/ImageWithFallback";
import { useInventory } from "../../context/InventoryContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { assembleCombination } from "../../services/inventoryService";
import { formatNumber, toLocalDateTimeInputValue } from "../../utils/formatters";

const FORM_ID = "assemble-combination-form";

function AssembleDialogInner({ combination, onClose }) {
  const { stockItemMap } = useInventory();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [unitsCount, setUnitsCount] = useState("1");
  const [productionMode, setProductionMode] = useState("STORE");
  const [transactionDate, setTransactionDate] = useState(() => toLocalDateTimeInputValue());
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const numericUnits = Math.max(0, Number(unitsCount || 0));

  const componentCheckList = useMemo(() => {
    if (!combination?.components) return [];
    const grouped = new Map();

    for (const comp of combination.components) {
      const liveItem = stockItemMap.get(comp.stockItemId);
      const reqPerUnit = Number(comp.quantityRequired || 0);
      const existing = grouped.get(comp.stockItemId);
      if (existing) {
        existing.reqPerUnit += reqPerUnit;
      } else {
        grouped.set(comp.stockItemId, {
          stockItemId: comp.stockItemId,
          name: liveItem?.name || comp.componentName || "Unknown Item",
          sku: liveItem?.sku || comp.sku || "",
          unit: liveItem?.unit || comp.unit || "Pieces",
          imageUrl: comp.imageUrl || liveItem?.imageUrl || "",
          available: Number(liveItem?.currentStock ?? 0),
          exists: Boolean(liveItem),
          reqPerUnit,
        });
      }
    }

    return Array.from(grouped.values()).map((row) => {
      const totalNeeded = row.reqPerUnit * numericUnits;
      const remaining = row.available - totalNeeded;
      const sufficient = row.exists && totalNeeded > 0 && remaining >= 0;
      return {
        ...row,
        totalNeeded,
        remaining,
        sufficient,
      };
    });
  }, [combination, stockItemMap, numericUnits]);

  const maxBuildable = useMemo(() => {
    if (!componentCheckList.length) return 0;
    return Math.min(
      ...componentCheckList.map((c) =>
        c.exists && c.reqPerUnit > 0 ? Math.floor(c.available / c.reqPerUnit) : 0
      )
    );
  }, [componentCheckList]);

  const hasShortage =
    numericUnits <= 0 || componentCheckList.some((c) => !c.exists || c.remaining < 0);

  const addToReadyStock = productionMode === "STORE";
  const transactionType = addToReadyStock ? "USED" : "OUT";

  const handleConfirmExecute = async () => {
    setSubmitting(true);
    try {
      await assembleCombination({
        combination,
        unitsCount: numericUnits,
        transactionType,
        addToReadyStock,
        transactionDate,
        notes,
        user,
      });
      showToast({
        type: "success",
        title: `${combination.name} Produced`,
        message: addToReadyStock
          ? `Deducted used components and added +${formatNumber(numericUnits)} to Ready Stock.`
          : `Deducted used components and dispatched ${formatNumber(numericUnits)} × ${combination.name}.`,
      });
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: "Production Blocked",
        message: err.message || "Insufficient stock or transaction failed.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen
        onClose={submitting ? undefined : onClose}
        title={`Produce / Assemble: ${combination.name}`}
        subtitle={`Buildable from components: ${formatNumber(maxBuildable)} units · Ready stock: ${formatNumber(
          combination.producedStock || 0
        )}`}
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:min-h-10 sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              form={FORM_ID}
              disabled={submitting || hasShortage}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:w-auto"
            >
              <Layers className="h-4 w-4" />
              Proceed to Confirm Production
            </button>
          </div>
        }
      >
        <form
          id={FORM_ID}
          onSubmit={(e) => {
            e.preventDefault();
            if (hasShortage) {
              showToast({
                type: "error",
                title: "Insufficient Component Stock",
                message: "Cannot proceed while one or more used products lack sufficient stock.",
              });
              return;
            }
            setConfirmOpen(true);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Units to Produce *
              </label>
              <input
                type="number"
                inputMode="numeric"
                required
                min="1"
                step="1"
                value={unitsCount}
                onChange={(e) => setUnitsCount(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                After Production
              </label>
              <select
                value={productionMode}
                onChange={(e) => setProductionMode(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
              >
                <option value="STORE">Store in Ready Product Stock (USED)</option>
                <option value="DISPATCH">Dispatch / Sell Immediately (OUT)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
              />
            </div>
          </div>

          {hasShortage && numericUnits > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Insufficient Stock Warning</p>
                <p className="mt-0.5">
                  One or more used products do not have enough stock to produce{" "}
                  {formatNumber(numericUnits)} × {combination.name}. Reduce the quantity to{" "}
                  <strong>{formatNumber(maxBuildable)}</strong> or restock missing items first.
                </p>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
              Used Products Deduction Preview
            </div>

            <div className="divide-y divide-slate-100 bg-white sm:hidden">
              {componentCheckList.map((row) => (
                <div key={row.stockItemId} className="space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ImageWithFallback
                        src={row.imageUrl}
                        alt={row.name}
                        className="h-9 w-9 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {row.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{row.sku}</p>
                      </div>
                    </div>
                    {row.sufficient ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                        <AlertTriangle className="h-3 w-3" />
                        Short
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px]">
                    <div>
                      <span className="text-slate-500">Deduct</span>
                      <p className="font-bold text-slate-900">
                        -{formatNumber(row.totalNeeded)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Avail</span>
                      <p className="font-semibold text-slate-700">
                        {formatNumber(row.available)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">After</span>
                      <p
                        className={`font-bold ${
                          row.remaining < 0 ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {formatNumber(row.remaining)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-white text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Used Product</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Per Unit</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Total Deducted</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Available</th>
                    <th className="px-3 py-2.5 text-right font-semibold">After</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {componentCheckList.map((row) => (
                    <tr key={row.stockItemId}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <ImageWithFallback
                            src={row.imageUrl}
                            alt={row.name}
                            className="h-8 w-8 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">{row.name}</p>
                            <p className="text-[11px] text-slate-500">{row.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-slate-700">
                        {formatNumber(row.reqPerUnit)} {row.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        -{formatNumber(row.totalNeeded)} {row.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        {formatNumber(row.available)} {row.unit}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-bold ${
                          row.remaining < 0 ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {formatNumber(row.remaining)} {row.unit}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {row.sufficient ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                            <AlertTriangle className="h-3 w-3" />
                            Short
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Production Batch / Reason Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={`e.g., Production batch for ${combination.name}`}
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmExecute}
        loading={submitting}
        variant="warning"
        title={`Confirm ${combination.name} Production`}
        message={
          addToReadyStock
            ? `This will deduct all used components for ${formatNumber(numericUnits)} × ${
                combination.name
              } and add +${formatNumber(numericUnits)} to Ready Product Stock.`
            : `This will deduct all used components for ${formatNumber(numericUnits)} × ${
                combination.name
              } and mark them as dispatched.`
        }
        details={
          <ul className="space-y-1">
            {componentCheckList.map((c) => (
              <li key={c.stockItemId} className="flex justify-between gap-4">
                <span>{c.name}</span>
                <span className="font-semibold text-rose-700">
                  -{formatNumber(c.totalNeeded)} {c.unit}
                </span>
              </li>
            ))}
          </ul>
        }
        confirmLabel="Confirm & Deduct Stock"
      />
    </>
  );
}

export default function AssembleCombinationModal({ isOpen, onClose, combination }) {
  if (!isOpen || !combination) return null;
  return (
    <AssembleDialogInner key={combination.id} combination={combination} onClose={onClose} />
  );
}
