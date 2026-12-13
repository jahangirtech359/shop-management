import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Printer, RotateCcw } from 'lucide-react';
import { PaymentMethod, Sale } from '../types';
import { useAuth } from '../hooks/useAuth';
import { SaleDetails, salesService } from '../services/salesService';
import { SearchBar } from '../components/SearchBar';
import { DataTable, ColumnDef } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { Receipt } from '../components/Receipt';
import {
  formatCurrencyPrecise,
  formatDateTime,
  formatPaymentMethod,
} from '../utils/format';

interface SalesProps {
  refreshToken: number;
  onChanged: () => void;
}

export function Sales({ refreshToken, onChanged }: SalesProps) {
  const { settings, notify } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [viewBill, setViewBill] = useState<SaleDetails | null>(null);
  const [returnBill, setReturnBill] = useState<SaleDetails | null>(null);
  const [returnDraft, setReturnDraft] = useState<
    Record<string, { qty: string; restock: boolean; condition: string; maxEligible: number }>
  >({});
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('CASH');
  const [returnNotes, setReturnNotes] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const list = await salesService.list({
        search,
        paymentMethod: methodFilter,
        paymentStatus: statusFilter,
        dateFrom,
        dateTo,
      });
      setSales(list);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load sales history.');
    } finally {
      setLoading(false);
    }
  }, [search, methodFilter, statusFilter, dateFrom, dateTo, notify]);

  useEffect(() => {
    loadSales();
  }, [loadSales, refreshToken]);

  const openBillDetails = async (saleId: string) => {
    try {
      const details = await salesService.getDetails(saleId);
      setViewBill(details);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load bill details.');
    }
  };

  const openReturnModal = async (saleId: string) => {
    try {
      const details = await salesService.getDetails(saleId);
      const returnedQtyMap = new Map<string, number>();
      for (const ret of details.returns) {
        for (const ri of ret.return_items || []) {
          returnedQtyMap.set(ri.product_id, (returnedQtyMap.get(ri.product_id) || 0) + Number(ri.quantity));
        }
      }

      const draft: Record<
        string,
        { qty: string; restock: boolean; condition: string; maxEligible: number }
      > = {};
      for (const item of details.items) {
        const already = returnedQtyMap.get(item.product_id) || 0;
        const maxEligible = Math.max(0, Number(item.quantity) - already);
        draft[item.product_id] = {
          qty: '0',
          restock: true,
          condition: 'GOOD',
          maxEligible,
        };
      }

      setReturnDraft(draft);
      setRefundMethod(details.sale.payment_method);
      setReturnNotes('');
      setReturnBill(details);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to prepare return.');
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnBill) return;

    const selectedItems = Object.entries(returnDraft)
      .map(([product_id, row]) => ({
        product_id,
        quantity: Number(row.qty) || 0,
        restock: row.restock,
        condition: row.condition,
        maxEligible: row.maxEligible,
      }))
      .filter((item) => item.quantity > 0);

    if (!selectedItems.length) {
      notify('error', 'Enter a return quantity for at least one product.');
      return;
    }

    for (const item of selectedItems) {
      if (item.quantity > item.maxEligible) {
        notify('error', 'Returned quantity cannot exceed eligible sold quantity.');
        return;
      }
    }

    setSubmittingReturn(true);
    try {
      await salesService.processReturn({
        saleId: returnBill.sale.id,
        items: selectedItems.map(({ product_id, quantity, restock, condition }) => ({
          product_id,
          quantity,
          restock,
          condition,
        })),
        refundMethod,
        notes: returnNotes,
      });
      notify('success', `Return processed for bill ${returnBill.sale.bill_no}.`);
      setReturnBill(null);
      await loadSales();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Return processing failed.');
    } finally {
      setSubmittingReturn(false);
    }
  };

  const columns: ColumnDef<Sale>[] = [
    {
      key: 'bill_no',
      header: 'Bill Number',
      render: (s) => <span className="font-mono-num font-bold text-[#0B2B4C]">{s.bill_no}</span>,
    },
    {
      key: 'bill_date',
      header: 'Date & Time',
      render: (s) => (
        <span className="whitespace-nowrap text-xs">
          {formatDateTime(s.bill_date, settings.TIME_ZONE)}
        </span>
      ),
    },
    {
      key: 'subtotal',
      header: 'Subtotal',
      align: 'right',
      render: (s) => (
        <span className="font-mono-num text-xs text-[#64748B]">
          {formatCurrencyPrecise(s.subtotal, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'discount',
      header: 'Discount',
      align: 'right',
      render: (s) => (
        <span className="font-mono-num text-xs text-[#64748B]">
          {formatCurrencyPrecise(s.discount, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'tax_amount',
      header: 'Tax',
      align: 'right',
      render: (s) => (
        <span className="font-mono-num text-xs text-[#64748B]">
          {formatCurrencyPrecise(s.tax_amount, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'grand_total',
      header: 'Grand Total',
      align: 'right',
      render: (s) => (
        <span className="font-mono-num font-bold text-[#0B2B4C]">
          {formatCurrencyPrecise(s.grand_total, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'payment_method',
      header: 'Payment Method',
      render: (s) => <span className="text-xs font-medium">{formatPaymentMethod(s.payment_method)}</span>,
    },
    {
      key: 'payment_status',
      header: 'Status',
      render: (s) => (
        <span
          className={`text-xs font-bold ${
            s.payment_status === 'PAID'
              ? 'text-[#0FA968]'
              : s.payment_status === 'PENDING'
                ? 'text-amber-600'
                : s.payment_status === 'FAILED'
                  ? 'text-red-600'
                  : 'text-[#0755B8]'
          }`}
        >
          {s.payment_status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openBillDetails(s.id)}
            title="View & Reprint Receipt"
            className="inline-flex items-center gap-1 rounded-md border border-[#DFE6EE] px-2.5 py-1 text-xs font-semibold text-[#0755B8] hover:bg-blue-50"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Receipt</span>
          </button>
          {(s.payment_status === 'PAID' || s.payment_status === 'PARTIALLY_REFUNDED') && (
            <button
              type="button"
              onClick={() => openReturnModal(s.id)}
              title="Process Return"
              className="inline-flex items-center gap-1 rounded-md border border-[#DFE6EE] px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Return</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  const estimatedRefund = returnBill
    ? returnBill.items.reduce((sum, item) => {
        const qty = Number(returnDraft[item.product_id]?.qty) || 0;
        const unitNet =
          (Number(item.line_total) - Number(item.discount) + Number(item.tax_amount)) /
          Number(item.quantity);
        return sum + qty * unitNet;
      }, 0)
    : 0;

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by bill number..."
            className="w-full sm:w-60"
          />

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs text-[#142B45]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs text-[#142B45]"
          />

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold text-[#142B45]"
          >
            <option value="ALL">All Methods</option>
            <option value="CASH">Cash</option>
            <option value="PAYTM_POS">Paytm POS</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold text-[#142B45]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={sales}
          rowKey={(s) => s.id}
          loading={loading}
          emptyTitle="No sales records found"
          emptyDescription="Completed bills from the Billing Counter will appear here permanently."
        />
      </div>

      {/* View & Reprint Receipt Modal */}
      <Modal
        open={Boolean(viewBill)}
        onClose={() => setViewBill(null)}
        title={viewBill ? `Bill Details — ${viewBill.sale.bill_no}` : 'Bill Details'}
        subtitle="Immutable historical sale snapshot and thermal receipt reprint"
        maxWidthClass="max-w-2xl"
      >
        {viewBill && (
          <div className="space-y-4">
            <Receipt
              sale={viewBill.sale}
              items={viewBill.items}
              payment={viewBill.payments[0] ?? null}
              settings={settings}
              isReprint
            />

            {viewBill.returns.length > 0 && (
              <div className="no-print rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                <p className="font-bold text-amber-900">Returns Recorded on This Bill:</p>
                <ul className="mt-1 space-y-1 text-amber-800">
                  {viewBill.returns.map((r) => (
                    <li key={r.id}>
                      {formatDateTime(r.return_date, settings.TIME_ZONE)} — Refunded{' '}
                      <strong>{formatCurrencyPrecise(r.refund_amount, settings.CURRENCY)}</strong> ({formatPaymentMethod(r.refund_method)})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Process Return Modal */}
      <Modal
        open={Boolean(returnBill)}
        onClose={() => !submittingReturn && setReturnBill(null)}
        title={returnBill ? `Process Return — ${returnBill.sale.bill_no}` : 'Process Return'}
        subtitle="Select quantities, restock eligibility, and refund method"
        maxWidthClass="max-w-2xl"
      >
        {returnBill && (
          <form onSubmit={handleReturnSubmit} className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-[#DFE6EE]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DFE6EE] bg-[#F8FAFC] font-semibold text-[#142B45]">
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2 text-right">Sold</th>
                    <th className="px-3 py-2 text-right">Eligible</th>
                    <th className="px-3 py-2 text-center">Return Qty</th>
                    <th className="px-3 py-2">Condition</th>
                    <th className="px-3 py-2 text-center">Restock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE6EE]">
                  {returnBill.items.map((item) => {
                    const row = returnDraft[item.product_id];
                    if (!row) return null;
                    return (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-semibold text-[#0B2B4C]">{item.product_name}</td>
                        <td className="font-mono-num px-3 py-2 text-right">{Number(item.quantity)}</td>
                        <td className="font-mono-num px-3 py-2 text-right font-bold text-[#0755B8]">
                          {row.maxEligible}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min="0"
                            max={row.maxEligible}
                            step="0.001"
                            disabled={row.maxEligible <= 0}
                            value={row.qty}
                            onChange={(e) =>
                              setReturnDraft((prev) => ({
                                ...prev,
                                [item.product_id]: { ...row, qty: e.target.value },
                              }))
                            }
                            className="font-mono-num w-20 rounded border border-[#DFE6EE] px-2 py-1 text-center"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={row.condition}
                            onChange={(e) =>
                              setReturnDraft((prev) => ({
                                ...prev,
                                [item.product_id]: { ...row, condition: e.target.value },
                              }))
                            }
                            className="rounded border border-[#DFE6EE] px-2 py-1"
                          >
                            <option value="GOOD">Good</option>
                            <option value="OPENED">Opened</option>
                            <option value="DAMAGED">Damaged</option>
                          </select>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.restock}
                            onChange={(e) =>
                              setReturnDraft((prev) => ({
                                ...prev,
                                [item.product_id]: { ...row, restock: e.target.checked },
                              }))
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                  Refund Method
                </label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
                >
                  <option value="CASH">Cash Refund</option>
                  <option value="PAYTM_POS">Paytm POS Refund</option>
                </select>
              </div>
              <div className="flex items-end justify-end rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] px-4 py-2">
                <div className="text-right">
                  <span className="block text-[11px] text-[#64748B]">Calculated Refund</span>
                  <span className="font-mono-num text-lg font-extrabold text-[#0B2B4C]">
                    {formatCurrencyPrecise(estimatedRefund, settings.CURRENCY)}
                  </span>
                </div>
              </div>
            </div>

            <input
              type="text"
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              placeholder="Reason for return..."
              className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-xs"
            />

            <div className="flex justify-end gap-2 border-t border-[#DFE6EE] pt-3">
              <button
                type="button"
                onClick={() => setReturnBill(null)}
                className="rounded-lg border border-[#DFE6EE] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReturn || estimatedRefund <= 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0755B8] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{submittingReturn ? 'Processing...' : 'Confirm Return & Refund'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
