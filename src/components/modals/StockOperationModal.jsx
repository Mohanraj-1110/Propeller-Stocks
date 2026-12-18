import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal, AlertCircle } from "lucide-react";
import Modal from "../common/Modal";
import ConfirmDialog from "../common/ConfirmDialog";
import { useInventory } from "../../context/InventoryContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import {
  addIncomingStock,
  adjustStock,
  removeOutgoingStock,
} from "../../services/inventoryService";
import {
  formatCurrency,
  formatNumber,
  toLocalDateTimeInputValue,
} from "../../utils/formatters";

const MODES = [
  { id: "IN", label: "Add Stock (IN)", icon: ArrowDownLeft },
  { id: "OUT", label: "Remove (OUT/USED)", icon: ArrowUpRight },
  { id: "ADJUSTMENT", label: "Adjust Stock", icon: SlidersHorizontal },
];

const FORM_ID = "stock-operation-form";

function StockOperationDialogInner({ initialMode, preselectedItemId, onClose }) {
  const { stockItems, sellers, combinations } = useInventory();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const defaultItemId = preselectedItemId || stockItems[0]?.id || "";
  const defaultItem = stockItems.find((i) => i.id === defaultItemId) || null;

  const [mode, setMode] = useState(() =>
    initialMode === "ADJUSTMENT" && !isAdmin ? "IN" : initialMode
  );
  const [stockItemId, setStockItemId] = useState(defaultItemId);
  const [quantity, setQuantity] = useState("");
  const [transactionDate, setTransactionDate] = useState(() => toLocalDateTimeInputValue());

  const [sellerId, setSellerId] = useState(() => defaultItem?.supplierId || "");
  const [purchasePrice, setPurchasePrice] = useState(() =>
    defaultItem?.purchasePrice ? String(defaultItem.purchasePrice) : ""
  );

  const [outType, setOutType] = useState("OUT");
  const [relatedCombinationId, setRelatedCombinationId] = useState("");
  const [customProject, setCustomProject] = useState("");

  const [adjustDirection, setAdjustDirection] = useState("increase");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selectedItem = useMemo(
    () => stockItems.find((i) => i.id === stockItemId) || null,
    [stockItems, stockItemId]
  );

  const handleSelectItem = (nextId) => {
    setStockItemId(nextId);
    const nextItem = stockItems.find((i) => i.id === nextId);
    if (nextItem) {
      setSellerId(nextItem.supplierId || "");
      setPurchasePrice(nextItem.purchasePrice ? String(nextItem.purchasePrice) : "");
    }
  };

  const numericQty = Number(quantity || 0);
  const currentStock = Number(selectedItem?.currentStock || 0);

  const projectedStock = useMemo(() => {
    if (!selectedItem || Number.isNaN(numericQty)) return currentStock;
    if (mode === "IN") return currentStock + numericQty;
    if (mode === "OUT") return currentStock - numericQty;
    return adjustDirection === "increase"
      ? currentStock + numericQty
      : currentStock - numericQty;
  }, [selectedItem, currentStock, numericQty, mode, adjustDirection]);

  const hasInsufficientStock =
    (mode === "OUT" || (mode === "ADJUSTMENT" && adjustDirection === "decrease")) &&
    numericQty > currentStock;

  const executeOperation = async () => {
    setSubmitting(true);
    try {
      if (mode === "IN") {
        const seller = sellers.find((s) => s.id === sellerId) || null;
        await addIncomingStock({
          stockItemId,
          quantity: numericQty,
          purchasePrice,
          seller,
          transactionDate,
          notes: reason,
          user,
        });
        showToast({
          type: "success",
          title: "Incoming Stock Recorded",
          message: `Added ${formatNumber(numericQty)} ${selectedItem?.unit || ""} to ${selectedItem?.name}.`,
        });
      } else if (mode === "OUT") {
        const combo = combinations.find((c) => c.id === relatedCombinationId);
        await removeOutgoingStock({
          stockItemId,
          quantity: numericQty,
          operationType: outType,
          transactionDate,
          reason,
          relatedCombinationId: combo?.id || "",
          relatedCombinationName: combo?.name || customProject.trim(),
          user,
        });
        showToast({
          type: "success",
          title: "Stock Deducted",
          message: `Removed ${formatNumber(numericQty)} ${selectedItem?.unit || ""} from ${selectedItem?.name}.`,
        });
      } else {
        await adjustStock({
          stockItemId,
          direction: adjustDirection,
          quantity: numericQty,
          transactionDate,
          reason,
          user,
        });
        showToast({
          type: "success",
          title: "Stock Adjusted",
          message: `Adjusted ${selectedItem?.name} (${
            adjustDirection === "increase" ? "+" : "-"
          }${formatNumber(numericQty)}).`,
        });
      }
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: "Operation Failed",
        message: err.message || "Unable to complete stock operation.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedItem) {
      showToast({ type: "warning", title: "Select Product", message: "Choose a stock item." });
      return;
    }
    if (!numericQty || numericQty <= 0) {
      showToast({
        type: "warning",
        title: "Invalid Quantity",
        message: "Quantity must be greater than 0.",
      });
      return;
    }
    if (hasInsufficientStock) {
      showToast({
        type: "error",
        title: "Insufficient Stock",
        message: `Available stock is ${currentStock} ${selectedItem.unit || ""}. Negative stock is not allowed.`,
      });
      return;
    }
    if ((mode === "OUT" || mode === "ADJUSTMENT") && !reason.trim()) {
      showToast({
        type: "warning",
        title: "Reason Required",
        message: "Please provide a reason for this stock movement.",
      });
      return;
    }

    if (mode === "OUT" || mode === "ADJUSTMENT") {
      setConfirmOpen(true);
    } else {
      executeOperation();
    }
  };

  return (
    <>
      <Modal
        isOpen
        onClose={submitting ? undefined : onClose}
        title="Stock Operation"
        subtitle="Transactional inventory updates with immutable history tracking"
        size="md"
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
              disabled={submitting || hasInsufficientStock || !selectedItem}
              className={`min-h-11 w-full rounded-xl px-5 py-2 text-sm font-semibold text-white shadow-xs transition disabled:opacity-60 sm:min-h-10 sm:w-auto ${
                mode === "IN"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : mode === "OUT"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {submitting
                ? "Processing..."
                : mode === "IN"
                ? "Add Incoming Stock"
                : mode === "OUT"
                ? "Continue to Confirm"
                : "Review Adjustment"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-1.5 rounded-xl bg-slate-100 p-1 min-[420px]:grid-cols-3">
            {MODES.map((m) => {
              if (m.id === "ADJUSTMENT" && !isAdmin) return null;
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Select Product *
              </label>
              <select
                required
                value={stockItemId}
                onChange={(e) => handleSelectItem(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
              >
                <option value="">— Choose Stock Item —</option>
                {stockItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.sku}) — Avail: {formatNumber(item.currentStock)} {item.unit}
                  </option>
                ))}
              </select>
            </div>

            {selectedItem && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <p className="text-slate-500">Current Stock</p>
                  <p className="text-sm font-bold text-slate-900">
                    {formatNumber(currentStock)} {selectedItem.unit}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-slate-500">After Operation</p>
                  <p
                    className={`text-sm font-bold ${
                      projectedStock < 0
                        ? "text-rose-600"
                        : mode === "IN"
                        ? "text-emerald-600"
                        : "text-indigo-600"
                    }`}
                  >
                    {formatNumber(projectedStock)} {selectedItem.unit}
                  </p>
                </div>
              </div>
            )}

            {hasInsufficientStock && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  Insufficient stock! Available: {formatNumber(currentStock)}{" "}
                  {selectedItem?.unit}. Stock cannot go below 0.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quantity ({selectedItem?.unit || "Units"}) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min="0.01"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Enter quantity"
                  className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
                />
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

            {mode === "IN" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Seller / Supplier
                  </label>
                  <select
                    value={sellerId}
                    onChange={(e) => setSellerId(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
                  >
                    <option value="">— Select Seller —</option>
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.companyName ? ` (${s.companyName})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Purchase Price / Unit
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="0.00"
                    className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
                  />
                  {numericQty > 0 && Number(purchasePrice) > 0 && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      Total: {formatCurrency(numericQty * Number(purchasePrice))}
                    </p>
                  )}
                </div>
              </div>
            )}

            {mode === "OUT" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Removal Type *
                  </label>
                  <select
                    value={outType}
                    onChange={(e) => setOutType(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
                  >
                    <option value="OUT">OUT — Sold / Dispatched</option>
                    <option value="USED">USED — Consumed / Production</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Related Product / Combination
                  </label>
                  <select
                    value={relatedCombinationId}
                    onChange={(e) => setRelatedCombinationId(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
                  >
                    <option value="">— None / Custom Project —</option>
                    {combinations.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {!relatedCombinationId && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Project / Order Reference (Optional)
                    </label>
                    <input
                      type="text"
                      value={customProject}
                      onChange={(e) => setCustomProject(e.target.value)}
                      placeholder="e.g., Client Order #1042 or Workshop Maintenance"
                      className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
                    />
                  </div>
                )}
              </div>
            )}

            {mode === "ADJUSTMENT" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Adjustment Direction *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustDirection("increase")}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:min-h-10 ${
                      adjustDirection === "increase"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    + Increase Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustDirection("decrease")}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:min-h-10 ${
                      adjustDirection === "decrease"
                        ? "border-rose-500 bg-rose-50 text-rose-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    - Decrease Stock
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {mode === "IN" ? "Notes / Invoice Reference" : "Reason for Movement *"}
              </label>
              <textarea
                rows={2}
                required={mode !== "IN"}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  mode === "IN"
                    ? "e.g., Invoice #INV-2026-88"
                    : mode === "OUT"
                    ? "e.g., Sold to customer or used in workshop repair"
                    : "e.g., Physical stock count reconciliation / damaged items"
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </form>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={executeOperation}
        loading={submitting}
        variant={mode === "OUT" || adjustDirection === "decrease" ? "danger" : "warning"}
        title={mode === "OUT" ? "Confirm Stock Deduction" : "Confirm Stock Adjustment"}
        message={
          mode === "OUT"
            ? `Are you sure you want to deduct ${formatNumber(numericQty)} ${
                selectedItem?.unit || ""
              } of ${selectedItem?.name || ""}?`
            : `Confirm ${adjustDirection} of ${formatNumber(numericQty)} ${
                selectedItem?.unit || ""
              } for ${selectedItem?.name || ""}?`
        }
        details={
          <div className="space-y-1">
            <p>
              <strong>Previous Stock:</strong> {formatNumber(currentStock)} {selectedItem?.unit}
            </p>
            <p>
              <strong>Updated Stock:</strong> {formatNumber(projectedStock)} {selectedItem?.unit}
            </p>
            <p>
              <strong>Reason:</strong> {reason}
            </p>
          </div>
        }
        confirmLabel={mode === "OUT" ? "Confirm Deduction" : "Apply Adjustment"}
      />
    </>
  );
}

export default function StockOperationModal({
  isOpen,
  onClose,
  initialMode = "IN",
  preselectedItemId = "",
}) {
  if (!isOpen) return null;

  return (
    <StockOperationDialogInner
      key={`${initialMode}-${preselectedItemId}`}
      initialMode={initialMode}
      preselectedItemId={preselectedItemId}
      onClose={onClose}
    />
  );
}
