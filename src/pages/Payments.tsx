import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { Payment } from '../types';
import { useAuth } from '../hooks/useAuth';
import { paymentService } from '../services/paymentService';
import { StatCard } from '../components/StatCard';
import { SearchBar } from '../components/SearchBar';
import { DataTable, ColumnDef } from '../components/DataTable';
import { Modal } from '../components/Modal';
import {
  formatCurrency,
  formatCurrencyPrecise,
  formatDateTime,
  formatPaymentMethod,
} from '../utils/format';

interface PaymentsProps {
  refreshToken: number;
  onChanged: () => void;
  onGoToSalesForRefund: () => void;
}

export function Payments({ refreshToken, onChanged, onGoToSalesForRefund }: PaymentsProps) {
  const { settings, notify } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [confirmPayment, setConfirmPayment] = useState<Payment | null>(null);
  const [txnIdInput, setTxnIdInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await paymentService.list({
        search,
        paymentMethod: methodFilter,
        paymentStatus: statusFilter,
        paymentType: typeFilter,
        dateFrom,
        dateTo,
      });
      setPayments(list);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  }, [search, methodFilter, statusFilter, typeFilter, dateFrom, dateTo, notify]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments, refreshToken]);

  const cashTotal = payments
    .filter((p) => p.payment_type === 'SALE' && p.payment_status === 'PAID' && p.payment_method === 'CASH')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const paytmTotal = payments
    .filter((p) => p.payment_type === 'SALE' && p.payment_status === 'PAID' && p.payment_method === 'PAYTM_POS')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const pendingTotal = payments
    .filter((p) => p.payment_status === 'PENDING')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const refundTotal = payments
    .filter((p) => p.payment_type === 'REFUND')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const openConfirmModal = (payment: Payment) => {
    setConfirmPayment(payment);
    setTxnIdInput(payment.transaction_id || '');
    setNotesInput(payment.notes || '');
  };

  const handleManualReconcile = async (status: 'PAID' | 'FAILED') => {
    if (!confirmPayment) return;
    setUpdating(true);
    try {
      await paymentService.confirmOrUpdatePayment({
        paymentId: confirmPayment.id,
        status,
        transactionId: txnIdInput,
        notes: notesInput,
      });
      notify(
        status === 'PAID' ? 'success' : 'info',
        `Payment updated to ${status}.`
      );
      setConfirmPayment(null);
      await loadPayments();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to update payment.');
    } finally {
      setUpdating(false);
    }
  };

  const columns: ColumnDef<Payment>[] = [
    {
      key: 'id',
      header: 'Payment ID',
      render: (p) => (
        <span className="font-mono-num text-xs font-semibold text-[#64748B]">
          {p.id.slice(0, 8)}
        </span>
      ),
    },
    {
      key: 'bill_no',
      header: 'Bill Number',
      render: (p) => (
        <span className="font-mono-num font-bold text-[#0B2B4C]">
          {p.sales?.bill_no || '-'}
        </span>
      ),
    },
    {
      key: 'payment_date',
      header: 'Date',
      render: (p) => (
        <span className="whitespace-nowrap text-xs">
          {formatDateTime(p.payment_date, settings.TIME_ZONE)}
        </span>
      ),
    },
    {
      key: 'payment_method',
      header: 'Method',
      render: (p) => <span className="text-xs font-medium">{formatPaymentMethod(p.payment_method)}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (p) => (
        <span
          className={`font-mono-num font-bold ${
            p.payment_type === 'REFUND' ? 'text-red-600' : 'text-[#0B2B4C]'
          }`}
        >
          {p.payment_type === 'REFUND' ? '-' : ''}
          {formatCurrencyPrecise(p.amount, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'transaction_id',
      header: 'Transaction ID',
      render: (p) => <span className="font-mono-num text-xs">{p.transaction_id || '-'}</span>,
    },
    {
      key: 'payment_type',
      header: 'Type',
      render: (p) => (
        <span className="text-xs font-semibold text-[#142B45]">{p.payment_type}</span>
      ),
    },
    {
      key: 'payment_status',
      header: 'Status',
      render: (p) => (
        <span
          className={`text-xs font-bold ${
            p.payment_status === 'PAID'
              ? 'text-[#0FA968]'
              : p.payment_status === 'PENDING'
                ? 'text-amber-600'
                : 'text-red-600'
          }`}
        >
          {p.payment_status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedPayment(p)}
            className="rounded-md border border-[#DFE6EE] p-1.5 text-[#142B45] hover:bg-[#F4F7FA]"
            title="View Payment Details"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {p.payment_status === 'PENDING' && (
            <button
              type="button"
              onClick={() => openConfirmModal(p)}
              className="inline-flex items-center gap-1 rounded-md bg-[#0755B8] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#06479C]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Confirm</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Cash Payments"
          value={formatCurrency(cashTotal, settings.CURRENCY)}
          icon={<CreditCard className="h-6 w-6" />}
          iconBgClass="bg-[#0FA968]"
          barColorClass="bg-[#0FA968]"
        />
        <StatCard
          title="Paytm POS Payments"
          value={formatCurrency(paytmTotal, settings.CURRENCY)}
          icon={<Smartphone className="h-6 w-6" />}
          iconBgClass="bg-[#0B66E4]"
          barColorClass="bg-[#0B66E4]"
        />
        <StatCard
          title="Pending Payments"
          value={formatCurrency(pendingTotal, settings.CURRENCY)}
          icon={<Clock className="h-6 w-6" />}
          iconBgClass="bg-[#F59E0B]"
          barColorClass="bg-[#F59E0B]"
        />
        <StatCard
          title="Total Refunds"
          value={formatCurrency(refundTotal, settings.CURRENCY)}
          icon={<RotateCcw className="h-6 w-6" />}
          iconBgClass="bg-red-600"
          barColorClass="bg-red-600"
          actionLabel="Record Refund"
          onAction={onGoToSalesForRefund}
        />
      </div>

      {/* Filters & Table */}
      <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search payment ID, bill no, or txn ID..."
            className="w-full sm:w-64"
          />

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs"
          />

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Methods</option>
            <option value="CASH">Cash</option>
            <option value="PAYTM_POS">Paytm POS</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="ALL">All Types</option>
            <option value="SALE">Sale</option>
            <option value="REFUND">Refund</option>
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={payments}
          rowKey={(p) => p.id}
          loading={loading}
          emptyTitle="No payment records found"
          emptyDescription="Payments from Cash and Paytm POS billing will appear here."
        />
      </div>

      {/* Payment Details Modal */}
      <Modal
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title="Payment Record Details"
        maxWidthClass="max-w-md"
      >
        {selectedPayment && (
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Payment ID</span>
              <span className="font-mono-num text-xs font-semibold">{selectedPayment.id}</span>
            </div>
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Bill Number</span>
              <span className="font-mono-num font-bold">{selectedPayment.sales?.bill_no || '-'}</span>
            </div>
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Amount</span>
              <span className="font-mono-num font-bold">
                {formatCurrencyPrecise(selectedPayment.amount, settings.CURRENCY)}
              </span>
            </div>
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Method</span>
              <span>{formatPaymentMethod(selectedPayment.payment_method)}</span>
            </div>
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Status</span>
              <span className="font-bold">{selectedPayment.payment_status}</span>
            </div>
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Transaction ID</span>
              <span className="font-mono-num">{selectedPayment.transaction_id || '-'}</span>
            </div>
            <div className="flex justify-between border-b border-[#DFE6EE] pb-2">
              <span className="text-[#64748B]">Verified By</span>
              <span className="font-mono-num text-xs">{selectedPayment.verified_by?.slice(0, 8) || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Notes</span>
              <span className="text-right text-xs">{selectedPayment.notes || '-'}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual Paytm POS Confirmation Modal */}
      <Modal
        open={Boolean(confirmPayment)}
        onClose={() => !updating && setConfirmPayment(null)}
        title={`Confirm Payment — ${confirmPayment?.sales?.bill_no || ''}`}
        subtitle="Verify the physical Paytm terminal receipt and update payment status"
        maxWidthClass="max-w-md"
      >
        {confirmPayment && (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-3 text-center">
              <p className="text-xs text-[#64748B]">Bill Amount</p>
              <p className="font-mono-num text-2xl font-extrabold text-[#0B2B4C]">
                {formatCurrencyPrecise(confirmPayment.amount, settings.CURRENCY)}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Terminal Transaction / RRN ID
              </label>
              <input
                type="text"
                value={txnIdInput}
                onChange={(e) => setTxnIdInput(e.target.value)}
                placeholder="Enter Paytm POS reference..."
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Notes</label>
              <input
                type="text"
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Verification remarks..."
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={updating}
                onClick={() => handleManualReconcile('FAILED')}
                className="rounded-lg border border-red-200 bg-red-50 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                Mark Failed & Restore Stock
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => handleManualReconcile('PAID')}
                className="rounded-lg bg-[#0FA968] py-2.5 text-xs font-bold text-white hover:bg-[#0D945B] disabled:opacity-50"
              >
                Confirm Paid
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
