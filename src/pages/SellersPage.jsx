import { useMemo, useState } from "react";
import {
  Users,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  FileText,
  Pencil,
  Trash2,
  Receipt,
} from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingSpinner from "../components/common/LoadingSpinner";
import EmptyState from "../components/common/EmptyState";
import ConfirmDialog from "../components/common/ConfirmDialog";
import SellerModal from "../components/modals/SellerModal";
import SellerHistoryModal from "../components/modals/SellerHistoryModal";
import { deleteSeller } from "../services/inventoryService";
import { formatCurrency, formatNumber } from "../utils/formatters";

export default function SellersPage() {
  const { sellers, transactions, loading } = useInventory();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [sellerModal, setSellerModal] = useState({ open: false, seller: null });
  const [historySeller, setHistorySeller] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const sellerStatsMap = useMemo(() => {
    const map = new Map();
    for (const tx of transactions) {
      if (tx.type !== "IN" || !tx.sellerId) continue;
      const prev = map.get(tx.sellerId) || { orders: 0, totalQty: 0, totalAmount: 0 };
      prev.orders += 1;
      prev.totalQty += Number(tx.quantity || 0);
      prev.totalAmount += Number(tx.totalAmount || 0);
      map.set(tx.sellerId, prev);
    }
    return map;
  }, [transactions]);

  const filteredSellers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sellers;
    return sellers.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.companyName?.toLowerCase().includes(q) ||
        s.contactNumber?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.gstNumber?.toLowerCase().includes(q)
    );
  }, [sellers, search]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSeller(deleteTarget.id);
      showToast({
        type: "success",
        title: "Seller Deleted",
        message: `${deleteTarget.name} has been removed from your supplier directory.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        type: "error",
        title: "Delete Failed",
        message: err.message || "Could not delete seller.",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading suppliers..." />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">Sellers & Suppliers</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage suppliers, GST details, and real-time purchase totals linked to incoming stock.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search seller, company, GST..."
              className="min-h-11 w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none sm:min-h-10"
            />
          </div>

          <button
            type="button"
            onClick={() => setSellerModal({ open: true, seller: null })}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:min-h-10 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add Seller</span>
          </button>
        </div>
      </div>

      {filteredSellers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No sellers found"
          description={
            sellers.length === 0
              ? "Add your suppliers so you can select them when recording incoming stock purchases."
              : "No sellers match your search query."
          }
          action={
            sellers.length === 0 ? (
              <button
                type="button"
                onClick={() => setSellerModal({ open: true, seller: null })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add First Seller
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
          {filteredSellers.map((seller) => {
            const stats = sellerStatsMap.get(seller.id) || {
              orders: 0,
              totalQty: 0,
              totalAmount: 0,
            };
            const telHref = `tel:${String(seller.contactNumber || "").replace(/[^+\d]/g, "")}`;

            return (
              <div
                key={seller.id}
                className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-slate-900">
                        {seller.name}
                      </h3>
                      {seller.companyName && (
                        <p className="truncate text-xs font-medium text-indigo-600">
                          {seller.companyName}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSellerModal({ open: true, seller })}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 sm:min-h-8 sm:min-w-8"
                        title="Edit seller"
                        aria-label={`Edit ${seller.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(seller)}
                          className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50 sm:min-h-8 sm:min-w-8"
                          title="Delete seller"
                          aria-label={`Delete ${seller.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600">
                    <a
                      href={telHref}
                      className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 font-semibold text-indigo-700 transition hover:bg-indigo-50"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <span>{seller.contactNumber}</span>
                    </a>

                    {seller.email && (
                      <a
                        href={`mailto:${seller.email}`}
                        className="flex items-center gap-2 text-slate-600 hover:text-indigo-700"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{seller.email}</span>
                      </a>
                    )}
                    {seller.address && (
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="line-clamp-2">{seller.address}</span>
                      </p>
                    )}
                    {seller.gstNumber && (
                      <p className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>GST: {seller.gstNumber}</span>
                      </p>
                    )}
                  </div>

                  {seller.notes && (
                    <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                      {seller.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-4">
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                    <div>
                      <p className="text-[10px] text-slate-500">Purchases</p>
                      <p className="text-xs font-bold text-slate-900">{stats.orders}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Total Qty</p>
                      <p className="text-xs font-bold text-emerald-700">
                        {formatNumber(stats.totalQty)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500">Total Spent</p>
                      <p className="truncate text-xs font-bold text-indigo-700">
                        {formatCurrency(stats.totalAmount)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setHistorySeller(seller)}
                    className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:min-h-10"
                  >
                    <Receipt className="h-4 w-4 text-indigo-600" />
                    <span>View Purchase History</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SellerModal
        isOpen={sellerModal.open}
        onClose={() => setSellerModal({ open: false, seller: null })}
        seller={sellerModal.seller}
      />

      <SellerHistoryModal
        isOpen={Boolean(historySeller)}
        onClose={() => setHistorySeller(null)}
        seller={historySeller}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete Seller"
        message={`Delete "${deleteTarget?.name}"? Existing transaction history records will retain their historical seller names.`}
        confirmLabel="Delete Seller"
      />
    </div>
  );
}
