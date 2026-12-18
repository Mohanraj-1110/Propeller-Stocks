import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Modal from "../common/Modal";
import ImageWithFallback from "../common/ImageWithFallback";
import { useInventory } from "../../context/InventoryContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { createCombination, updateCombination } from "../../services/inventoryService";

const FORM_ID = "combination-form";

function CombinationDialogInner({ combination, onClose }) {
  const isEditing = Boolean(combination);
  const { stockItems, stockItemMap } = useInventory();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(() => combination?.name || "");
  const [category, setCategory] = useState(() => combination?.category || "Core Product");
  const [imageUrl, setImageUrl] = useState(() => combination?.imageUrl || "");
  const [description, setDescription] = useState(() => combination?.description || "");
  const [components, setComponents] = useState(() => {
    if (combination?.components) {
      return combination.components.map((c) => ({
        stockItemId: c.stockItemId || "",
        componentName: c.componentName || "",
        sku: c.sku || "",
        unit: c.unit || "Pieces",
        imageUrl: c.imageUrl || "",
        quantityRequired: String(c.quantityRequired ?? 1),
      }));
    }
    const firstItem = stockItems[0];
    return firstItem
      ? [
          {
            stockItemId: firstItem.id,
            componentName: firstItem.name,
            sku: firstItem.sku,
            unit: firstItem.unit || "Pieces",
            imageUrl: firstItem.imageUrl || "",
            quantityRequired: "1",
          },
        ]
      : [];
  });
  const [submitting, setSubmitting] = useState(false);

  const handleAddComponentRow = () => {
    const usedIds = new Set(components.map((c) => c.stockItemId));
    const nextItem = stockItems.find((i) => !usedIds.has(i.id)) || stockItems[0];
    if (!nextItem) {
      showToast({
        type: "warning",
        title: "No Stock Items Available",
        message: "Please add stock items first in Stock Management.",
      });
      return;
    }
    setComponents((prev) => [
      ...prev,
      {
        stockItemId: nextItem.id,
        componentName: nextItem.name,
        sku: nextItem.sku,
        unit: nextItem.unit || "Pieces",
        imageUrl: nextItem.imageUrl || "",
        quantityRequired: "1",
      },
    ]);
  };

  const handleSelectStockItem = (index, stockItemId) => {
    const item = stockItemMap.get(stockItemId);
    setComponents((prev) =>
      prev.map((row, idx) =>
        idx === index
          ? {
              ...row,
              stockItemId,
              componentName: item?.name || "",
              sku: item?.sku || "",
              unit: item?.unit || "Pieces",
              imageUrl: item?.imageUrl || row.imageUrl || "",
            }
          : row
      )
    );
  };

  const handleComponentChange = (index, field, value) => {
    setComponents((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveRow = (index) => {
    setComponents((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast({ type: "warning", title: "Name Required", message: "Enter combination name." });
      return;
    }
    if (components.length === 0) {
      showToast({
        type: "warning",
        title: "Components Required",
        message: "Add at least one stock component to this product combination.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name,
        category,
        imageUrl,
        description,
        components,
      };
      if (isEditing) {
        await updateCombination(combination.id, payload);
        showToast({
          type: "success",
          title: "Combination Updated",
          message: `${name.trim()} bill of materials updated.`,
        });
      } else {
        await createCombination(payload, user);
        showToast({
          type: "success",
          title: "Combination Created",
          message: `${name.trim()} has been created and linked to stock.`,
        });
      }
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: err.message || "Could not save product combination.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={submitting ? undefined : onClose}
      title={isEditing ? `Edit Combination: ${combination?.name}` : "Create Product Combination"}
      subtitle="Link individual stock components and define exact quantities required per unit"
      size="xl"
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
            {submitting
              ? "Saving..."
              : isEditing
              ? "Update Combination"
              : "Create Combination"}
          </button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Combination Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Automater or Motor Mater"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Core Product"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:gap-4">
          <ImageWithFallback
            src={imageUrl}
            alt={name || "Combination"}
            className="h-16 w-16 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Combination Image URL (Optional)
            </label>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://example.com/automater.png"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this assembled product and its usage..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Required Components (Per 1 Complete Unit)
              </h3>
              <p className="text-xs text-slate-500">
                Each component maps directly to an item in Stock Management.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddComponentRow}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:min-h-9"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Component
            </button>
          </div>

          <div className="space-y-3">
            {components.map((comp, index) => (
              <div
                key={index}
                className="grid grid-cols-1 items-end gap-3 rounded-xl border border-slate-200 bg-white p-3.5 md:grid-cols-12"
              >
                <div className="flex items-center gap-3 md:col-span-5">
                  <ImageWithFallback
                    src={comp.imageUrl}
                    alt={comp.componentName}
                    className="h-11 w-11 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                      Stock Component
                    </label>
                    <select
                      required
                      value={comp.stockItemId}
                      onChange={(e) => handleSelectStockItem(index, e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none md:min-h-9"
                    >
                      <option value="">— Select Component —</option>
                      {stockItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.sku}) — {item.currentStock} {item.unit}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                    Qty / Unit
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    min="0.01"
                    step="any"
                    value={comp.quantityRequired}
                    onChange={(e) =>
                      handleComponentChange(index, "quantityRequired", e.target.value)
                    }
                    className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none md:min-h-9"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                    Component Image URL
                  </label>
                  <input
                    type="url"
                    value={comp.imageUrl}
                    onChange={(e) => handleComponentChange(index, "imageUrl", e.target.value)}
                    placeholder="https://..."
                    className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none md:min-h-9"
                  />
                </div>

                <div className="flex justify-end md:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(index)}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 md:min-h-9 md:w-auto md:border-transparent md:bg-transparent md:p-2"
                    title="Remove component"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="md:hidden">Remove Component</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function CombinationModal({ isOpen, onClose, combination = null }) {
  if (!isOpen) return null;
  return (
    <CombinationDialogInner
      key={combination?.id || "new-combo"}
      combination={combination}
      onClose={onClose}
    />
  );
}
