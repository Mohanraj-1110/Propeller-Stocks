import { useState } from "react";
import { UserPlus } from "lucide-react";
import Modal from "../common/Modal";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { createTeamUserAccount } from "../../services/inventoryService";

const FORM_ID = "create-user-form";

function CreateUserDialogInner({ onClose }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("staff");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createTeamUserAccount({
        displayName,
        email,
        password,
        role,
        adminUser: user,
      });
      showToast({
        type: "success",
        title: "Account Created",
        message: `${displayName.trim()} (${role.toUpperCase()}) can now sign in.`,
      });
      onClose();
    } catch (err) {
      showToast({
        type: "error",
        title: "Account Creation Failed",
        message: err.message || "Could not create user account.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={submitting ? undefined : onClose}
      title="Create Team Account"
      subtitle="Only Admins can provision new Staff or Admin login accounts"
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
            disabled={submitting}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            <UserPlus className="h-4 w-4" />
            <span>{submitting ? "Creating..." : "Create Account"}</span>
          </button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alex Morgan"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Email Address *
          </label>
          <input
            type="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="member@company.com"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Temporary Password * (min 6 chars)
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Role *</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:min-h-10"
          >
            <option value="staff">Staff (Stock IN/OUT & Production)</option>
            <option value="admin">Admin (Full Access + User Management)</option>
          </select>
        </div>
      </form>
    </Modal>
  );
}

export default function CreateUserModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return <CreateUserDialogInner onClose={onClose} />;
}
