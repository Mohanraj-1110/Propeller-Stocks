import { useState } from "react";
import { ShieldCheck, Building2, Users, Sparkles, Check, Copy, UserPlus, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useInventory } from "../context/InventoryContext";
import { useToast } from "../context/ToastContext";
import ConfirmDialog from "../components/common/ConfirmDialog";
import CreateUserModal from "../components/modals/CreateUserModal";
import {
  deleteUserProfile,
  seedStarterInventory,
  updateAppSettings,
  updateUserRole,
} from "../services/inventoryService";

export default function SettingsPage() {
  const { user, isAdmin } = useAuth();
  const { appSettings, teamUsers, stockItems } = useInventory();
  const { showToast } = useToast();

  const [companyNameDraft, setCompanyNameDraft] = useState(null);
  const [minLevelDraft, setMinLevelDraft] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [copiedRule, setCopiedRule] = useState(false);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [deleteMemberTarget, setDeleteMemberTarget] = useState(null);
  const [deletingMember, setDeletingMember] = useState(false);

  const companyName = companyNameDraft ?? (appSettings.companyName || "");
  const defaultMinStockLevel =
    minLevelDraft ?? String(appSettings.defaultMinStockLevel ?? 10);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateAppSettings({
        companyName,
        defaultMinStockLevel: Number(defaultMinStockLevel || 10),
      });
      showToast({
        type: "success",
        title: "Settings Saved",
        message: "Application preferences have been updated.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: err.message || "Only Admins can update global settings.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRoleToggle = async (member) => {
    const nextRole = member.role === "admin" ? "staff" : "admin";
    try {
      await updateUserRole(member.id, nextRole);
      showToast({
        type: "success",
        title: "Role Updated",
        message: `${member.displayName || member.email} is now ${nextRole.toUpperCase()}.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Role Change Failed",
        message: err.message || "Unable to update team member role.",
      });
    }
  };

  const handleDeleteMember = async () => {
    if (!deleteMemberTarget) return;
    setDeletingMember(true);
    try {
      await deleteUserProfile(deleteMemberTarget.id, user);
      showToast({
        type: "success",
        title: "User Profile Deleted",
        message: `${deleteMemberTarget.displayName || deleteMemberTarget.email} no longer has workspace access.`,
      });
      setDeleteMemberTarget(null);
    } catch (err) {
      showToast({
        type: "error",
        title: "Delete Failed",
        message: err.message || "Unable to delete user profile.",
      });
    } finally {
      setDeletingMember(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStarterInventory(user);
      showToast({
        type: "success",
        title: "Starter Data Created",
        message: "Added Automater, Motor Mater, fasteners, motor parts, and sample sellers.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Seed Failed",
        message: err.message || "Could not create starter data.",
      });
    } finally {
      setSeeding(false);
    }
  };

  const copyRulesNote = () => {
    navigator.clipboard.writeText("firestore.rules");
    setCopiedRule(true);
    setTimeout(() => setCopiedRule(false), 2000);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Current User Profile */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-base font-bold text-white uppercase">
              {(user?.displayName || user?.email || "U").slice(0, 2)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900">
                {user?.displayName || "Team Member"}
              </h2>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800 sm:self-auto">
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>Role: {isAdmin ? "Admin (Full Access)" : "Staff (Operations Only)"}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
        {/* Organization Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
        >
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 shrink-0 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Workspace & Report Settings</h3>
              <p className="text-xs text-slate-500">
                Used on PDF report headers and default stock alerts.
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Company / System Name
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={companyName}
              onChange={(e) => setCompanyNameDraft(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-50 sm:min-h-10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Default Minimum Stock Alert Threshold
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              disabled={!isAdmin}
              value={defaultMinStockLevel}
              onChange={(e) => setMinLevelDraft(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-50 sm:min-h-10"
            />
          </div>

          {isAdmin ? (
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 sm:min-h-10 sm:w-auto"
            >
              {savingSettings ? "Saving..." : "Save Workspace Settings"}
            </button>
          ) : (
            <p className="text-xs text-amber-700">
              Only Admins can modify global workspace settings.
            </p>
          )}
        </form>

        {/* Starter Data & Firestore Rules Info */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 shrink-0 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Starter Inventory & Security Rules
              </h3>
              <p className="text-xs text-slate-500">
                Populate sample Automater / Motor Mater setup or deploy security rules.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <p className="font-semibold text-slate-900">Initialize Sample Data in Firestore</p>
            <p className="mt-1 text-slate-500">
              Adds Screw, Nut, Bolt, Washer, Stator Core, Control Relay, 2 Sellers, and linked{" "}
              <strong>Automater</strong> and <strong>Motor Mater</strong> combinations. Current
              stock items: <strong>{stockItems.length}</strong>.
            </p>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="mt-3 min-h-11 w-full rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:min-h-10 sm:w-auto"
            >
              {seeding ? "Writing to Firestore..." : "Add Starter Automater & Motor Mater Data"}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-slate-900">Firestore Security Rules</p>
              <button
                type="button"
                onClick={copyRulesNote}
                className="inline-flex min-h-8 items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {copiedRule ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedRule ? "Copied" : "firestore.rules"}
              </button>
            </div>
            <p className="mt-1 text-slate-500">
              Project includes <code className="rounded bg-slate-200 px-1">firestore.rules</code>{" "}
              enforcing non-negative stock quantities, immutable transaction logs, and Admin-only
              deletions.
            </p>
          </div>
        </div>
      </div>

      {/* Team Role Management */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 shrink-0 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Team Members & Role Access</h3>
              <p className="text-xs text-slate-500">
                Only Admins can create new accounts, adjust stock, and manage user roles.
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setCreateUserOpen(true)}
              className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:min-h-9 sm:w-auto"
            >
              <UserPlus className="h-4 w-4" />
              <span>Create Account</span>
            </button>
          )}
        </div>

        {/* Mobile Cards (< sm) */}
        <div className="divide-y divide-slate-100 sm:hidden">
          {teamUsers.map((member) => (
            <div key={member.id} className="space-y-2.5 p-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {member.displayName || "Team Member"}
                    {member.id === user?.uid && (
                      <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        You
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{member.email}</p>
                </div>
                <span
                  className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                    member.role === "admin"
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {member.role || "staff"}
                </span>
              </div>
              {isAdmin && member.id !== user?.uid && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRoleToggle(member)}
                    className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Switch to {member.role === "admin" ? "Staff" : "Admin"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteMemberTarget(member)}
                    aria-label={`Delete ${member.displayName || member.email}`}
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Desktop Table (sm+) */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                {isAdmin && <th className="px-6 py-3 text-right font-semibold">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teamUsers.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-semibold text-slate-900">
                    {member.displayName || "Team Member"}
                    {member.id === user?.uid && (
                      <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        You
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{member.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        member.role === "admin"
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {member.role || "staff"}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-6 py-3 text-right">
                      {member.id !== user?.uid && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRoleToggle(member)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Switch to {member.role === "admin" ? "Staff" : "Admin"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteMemberTarget(member)}
                            title="Delete user profile"
                            aria-label={`Delete ${member.displayName || member.email}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <CreateUserModal
        isOpen={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteMemberTarget)}
        onClose={() => setDeleteMemberTarget(null)}
        onConfirm={handleDeleteMember}
        loading={deletingMember}
        variant="danger"
        title="Delete User Profile"
        message={`Remove "${deleteMemberTarget?.displayName || deleteMemberTarget?.email}" from Propeller Stocks? Their workspace access will be revoked immediately.`}
        confirmLabel="Delete Profile"
      />
    </div>
  );
}
