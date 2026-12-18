import { useMemo } from "react";
import Modal from "../common/Modal";
import EmptyState from "../common/EmptyState";
import { useInventory } from "../../context/InventoryContext";
import { formatCurrency, formatDateTime, formatNumber } from "../../utils/formatters";

export default function SellerHistoryModal({ isOpen, onClose, seller }) {
  const { transactions } = useInventory();

  const sellerPurchases = useMemo(() => {
    if (!seller) return [];
    return transactions.filter((tx) => tx.type === "IN" && tx.sellerId === seller.id);
  }, [transactions, seller]);

  const totals = useMemo(() => {
    return sellerPurchases.reduce(
      (acc, tx) => {
        acc.totalQty += Number(tx.quantity || 0);
        acc.totalAmount += Number(tx.totalAmount || 0);
        return acc;
      },
      { totalQty: 0, totalAmount: 0 }
    );
  }, [sellerPurchases]);

  if (!seller) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Purchase History: ${seller.name}`}
      subtitle={seller.companyName || seller.contactNumber}
      size="lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Purchase Orders</p>
            <p className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              {formatNumber(sellerPurchases.length)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Units Purchased</p>
            <p className="mt-1 text-lg font-bold text-emerald-700 sm:text-xl">
              {formatNumber(totals.totalQty)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Purchase Value</p>
            <p className="mt-1 text-lg font-bold text-indigo-700 sm:text-xl">
              {formatCurrency(totals.totalAmount)}
            </p>
          </div>
        </div>

        {sellerPurchases.length === 0 ? (
          <EmptyState
            title="No purchase records yet"
            description="Incoming stock transactions linked to this seller will appear here automatically."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            {/* Mobile purchase cards (< sm) */}
            <div className="divide-y divide-slate-100 bg-white sm:hidden">
              {sellerPurchases.map((tx) => (
                <div key={tx.id} className="space-y-1.5 p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{tx.productName}</p>
                      <p className="text-[11px] text-slate-500">{tx.productSku}</p>
                    </div>
                    <span className="shrink-0 font-bold text-emerald-700">
                      +{formatNumber(tx.quantity)} {tx.unit}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>{formatDateTime(tx.transactionDate || tx.createdAt)}</span>
                    <span className="font-semibold text-slate-900">
                      {tx.totalAmount ? formatCurrency(tx.totalAmount) : "—"}
                    </span>
                  </div>
                  {tx.reason && <p className="text-[11px] text-slate-500">{tx.reason}</p>}
                </div>
              ))}
            </div>

            {/* Desktop table (sm+) */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date & Time</th>
                    <th className="px-3 py-2.5 font-semibold">Product</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Unit Price</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                    <th className="px-4 py-2.5 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {sellerPurchases.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                        {formatDateTime(tx.transactionDate || tx.createdAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{tx.productName}</p>
                        <p className="text-[11px] text-slate-500">{tx.productSku}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                        +{formatNumber(tx.quantity)} {tx.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        {tx.unitPrice ? formatCurrency(tx.unitPrice) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {tx.totalAmount ? formatCurrency(tx.totalAmount) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{tx.reason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
