import { useState } from "react";
import { Truck } from "lucide-react";
import Modal from "../common/Modal";
import ConfirmDialog from "../common/ConfirmDialog";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { dispatchFinishedProduct } from "../../services/inventoryService";
import { formatNumber, toLocalDateTimeInputValue } from "../../utils/formatters";

const FORM_ID = "dispatch-product-form";

function DispatchProductDialogInner({ combination, onClose }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const available = Number(combination.producedStock || 0);
  const [unitsCount, setUnitsCount] = useState("1");
  const [transactionDate, setTransactionDate] = useState(() => toLocalDateTimeInputValue());
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const numericUnits = Number(unitsCount || 0);
  const invalid = !numericUnits || numericUnits <= 0 || numericUnits > available;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await dispatchFinishedProduct({
        combination,
        unitsCount: numericUnits,
        transactionDate,
        notes,
        user,
      });
      showToast({
        type: "success",
        title: "Product Dispatched",
        message: `Dispatched ${formatNumber(numericUnits)} × ${combination.name} from Ready Stock.`,
      });
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: "Dispatch Failed",
        message: err.message || "Could not dispatch product.",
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
        title={`Dispatch / Sell: ${combination.name}`}
        subtitle={`Available in Ready Stock: ${formatNumber(available)} units`}
        size="sm"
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
              disabled={submitting || invalid}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50 sm:min-h-10 sm:w-auto"
            >
              <Truck className="h-4 w-4" />
              Continue to Dispatch
            </button>
          </div>
        }
      >
        <form
          id={FORM_ID}
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) setConfirmOpen(true);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Units to Dispatch / Sell *
            </label>
            <input
              type="number"
              inputMode="numeric"
              required
              min="1"
              max={available}
              step="1"
              value={unitsCount}
              onChange={(e) => setUnitsCount(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:outline-none sm:min-h-10"
            />
            {numericUnits > available && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                Only {formatNumber(available)} ready units available.
              </p>
            )}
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
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Customer / Order Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Sold to Client #104"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-10"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        loading={submitting}
        variant="danger"
        title={`Confirm ${combination.name} Dispatch`}
        message={`Deduct ${formatNumber(numericUnits)} unit(s) from ${combination.name} Ready Stock?`}
        details={
          <p>
            Remaining Ready Stock: <strong>{formatNumber(available - numericUnits)} units</strong>
          </p>
        }
        confirmLabel="Confirm Dispatch"
      />
    </>
  );
}

export default function DispatchProductModal({ isOpen, onClose, combination }) {
  if (!isOpen || !combination) return null;
  return (
    <DispatchProductDialogInner
      key={combination.id}
      combination={combination}
      onClose={onClose}
    />
  );
}
