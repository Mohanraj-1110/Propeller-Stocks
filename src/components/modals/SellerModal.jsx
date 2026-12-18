import { useState } from "react";
import Modal from "../common/Modal";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { createSeller, updateSeller } from "../../services/inventoryService";

const FORM_ID = "seller-form";

function SellerDialogInner({ seller, onClose }) {
  const isEditing = Boolean(seller);
  const { user } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState(() =>
    seller
      ? {
          name: seller.name || "",
          companyName: seller.companyName || "",
          contactNumber: seller.contactNumber || "",
          email: seller.email || "",
          address: seller.address || "",
          gstNumber: seller.gstNumber || "",
          notes: seller.notes || "",
        }
      : {
          name: "",
          companyName: "",
          contactNumber: "",
          email: "",
          address: "",
          gstNumber: "",
          notes: "",
        }
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.contactNumber.trim()) {
      showToast({
        type: "warning",
        title: "Missing Fields",
        message: "Seller name and contact number are required.",
      });
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing) {
        await updateSeller(seller.id, form);
        showToast({
          type: "success",
          title: "Seller Updated",
          message: `${form.name.trim()} details saved.`,
        });
      } else {
        await createSeller(form, user);
        showToast({
          type: "success",
          title: "Seller Added",
          message: `${form.name.trim()} has been added to your supplier directory.`,
        });
      }
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: "Operation Failed",
        message: err.message || "Could not save seller details.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={submitting ? undefined : onClose}
      title={isEditing ? "Edit Seller / Supplier" : "Add New Seller / Supplier"}
      subtitle="Manage supplier contact info for incoming stock purchases"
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
            disabled={submitting}
            className="min-h-11 w-full rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            {submitting ? "Saving..." : isEditing ? "Save Seller" : "Add Seller"}
          </button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Seller Name *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g., Rajesh Sharma"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Company Name</label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
              placeholder="e.g., Precision Fasteners Pvt. Ltd."
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Contact Number *
            </label>
            <input
              type="tel"
              inputMode="tel"
              required
              value={form.contactNumber}
              onChange={(e) => setForm((f) => ({ ...f, contactNumber: e.target.value }))}
              placeholder="+91 98765 43210"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              inputMode="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="sales@company.com"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            GST Number (Optional)
          </label>
          <input
            type="text"
            value={form.gstNumber}
            onChange={(e) => setForm((f) => ({ ...f, gstNumber: e.target.value }))}
            placeholder="e.g., 27AABCP1234F1Z5"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
          <textarea
            rows={2}
            value={form.address}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            placeholder="Full billing / warehouse address..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Payment terms, lead times, or product specialties..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}

export default function SellerModal({ isOpen, onClose, seller = null }) {
  if (!isOpen) return null;
  return (
    <SellerDialogInner
      key={seller?.id || "new-seller"}
      seller={seller}
      onClose={onClose}
    />
  );
}
