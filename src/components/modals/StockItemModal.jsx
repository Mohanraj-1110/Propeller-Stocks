import { useState } from "react";
import { Link } from "react-router-dom";
import Modal from "../common/Modal";
import ImageWithFallback from "../common/ImageWithFallback";
import { useInventory } from "../../context/InventoryContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { createStockItem, updateStockItem } from "../../services/inventoryService";

const UNITS = ["Pieces", "Boxes", "Sets", "Kg", "Meters", "Liters", "Packs"];
const COMMON_CATEGORIES = [
  "Fasteners",
  "Motor Parts",
  "Electronics",
  "Propellers",
  "Bearings",
  "Hardware",
  "General",
];

const FORM_ID = "stock-item-form";

function StockItemForm({ item, onClose, submitting, onSubmittingChange }) {
  const isEditing = Boolean(item);
  const { sellers, appSettings } = useInventory();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState(() =>
    item
      ? {
          name: item.name || "",
          sku: item.sku || "",
          imageUrl: item.imageUrl || "",
          category: item.category || "Fasteners",
          currentStock: String(item.currentStock ?? 0),
          minStockLevel: String(item.minStockLevel ?? 10),
          unit: item.unit || "Pieces",
          supplierId: item.supplierId || "",
          purchasePrice: item.purchasePrice ? String(item.purchasePrice) : "",
          description: item.description || "",
        }
      : {
          name: "",
          sku: "",
          imageUrl: "",
          category: "Fasteners",
          currentStock: "0",
          minStockLevel: String(appSettings.defaultMinStockLevel || 10),
          unit: "Pieces",
          supplierId: "",
          purchasePrice: "",
          description: "",
        }
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim()) {
      showToast({
        type: "warning",
        title: "Missing Required Fields",
        message: "Please provide both Product Name and SKU / Product ID.",
      });
      return;
    }

    const selectedSeller = sellers.find((s) => s.id === form.supplierId);
    const payload = {
      ...form,
      supplierName: selectedSeller?.name || "",
    };

    onSubmittingChange(true);
    try {
      if (isEditing) {
        await updateStockItem(item.id, payload);
        showToast({
          type: "success",
          title: "Product Updated",
          message: `${form.name.trim()} details were updated.`,
        });
      } else {
        await createStockItem(payload, user);
        showToast({
          type: "success",
          title: "Product Added",
          message: `${form.name.trim()} has been added to inventory.`,
        });
      }
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: isEditing ? "Update Failed" : "Create Failed",
        message: err.message || "Could not save stock item.",
      });
    } finally {
      onSubmittingChange(false);
    }
  };

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
      {!isEditing && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900">
          <span>
            Want to store a finished product made from other stock items?
          </span>
          <Link
            to="/combinations"
            onClick={onClose}
            className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-800"
          >
            Go to Product Combinations →
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
        <ImageWithFallback
          src={form.imageUrl}
          alt={form.name || "Preview"}
          className="h-20 w-20 rounded-xl"
          iconClassName="h-8 w-8"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Product Image URL
          </label>
          <input
            type="url"
            value={form.imageUrl}
            onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
            placeholder="https://example.com/images/screw.jpg"
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
          <p className="text-[11px] text-slate-500">
            Paste any direct image URL for live thumbnail preview.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Product Name *
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g., M6 Stainless Steel Screw"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Product ID / SKU *
          </label>
          <input
            type="text"
            required
            value={form.sku}
            onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
            placeholder="e.g., SCR-M6-SS"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
          <input
            type="text"
            list="stock-categories"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            placeholder="Fasteners"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
          <datalist id="stock-categories">
            {COMMON_CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Unit</label>
          <select
            value={form.unit}
            onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {isEditing ? "Current Stock (Read-Only)" : "Opening Stock Quantity"}
          </label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            disabled={isEditing}
            value={form.currentStock}
            onChange={(e) => setForm((f) => ({ ...f, currentStock: e.target.value }))}
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Minimum Stock Level (Alert Threshold)
          </label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={form.minStockLevel}
            onChange={(e) => setForm((f) => ({ ...f, minStockLevel: e.target.value }))}
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Preferred Supplier / Seller
          </label>
          <select
            value={form.supplierId}
            onChange={(e) => setForm((f) => ({ ...f, supplierId: e.target.value }))}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          >
            <option value="">— Select Seller (Optional) —</option>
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
            Purchase Price per Unit (Optional)
          </label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={form.purchasePrice}
            onChange={(e) => setForm((f) => ({ ...f, purchasePrice: e.target.value }))}
            placeholder="0.00"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Technical specs, storage bin location, or usage notes..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <input type="submit" className="hidden" disabled={submitting} />
    </form>
  );
}

export default function StockItemModal({ isOpen, onClose, item = null }) {
  const [submitting, setSubmitting] = useState(false);
  const isEditing = Boolean(item);

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title={isEditing ? "Edit Stock Product" : "Add New Stock Product"}
      subtitle={
        isEditing
          ? "Update product metadata. Use Stock Operations to modify stock quantities."
          : "Create a new inventory item. Initial stock > 0 automatically records an IN transaction."
      }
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
            disabled={submitting}
            className="min-h-11 w-full rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            {submitting ? "Saving..." : isEditing ? "Save Changes" : "Add Product"}
          </button>
        </div>
      }
    >
      {isOpen && (
        <StockItemForm
          key={item?.id || "new-item"}
          item={item}
          onClose={onClose}
          submitting={submitting}
          onSubmittingChange={setSubmitting}
        />
      )}
    </Modal>
  );
}
