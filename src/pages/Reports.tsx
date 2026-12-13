import React, { useCallback, useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  BarChart3,
  Download,
  Edit3,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Expense, Product } from '../types';
import { useAuth } from '../hooks/useAuth';
import { FinancialReport, reportService } from '../services/reportService';
import { productService } from '../services/productService';
import { StatCard } from '../components/StatCard';
import { DataTable, ColumnDef } from '../components/DataTable';
import { SearchBar } from '../components/SearchBar';
import { Modal } from '../components/Modal';
import { LoadingState } from '../components/LoadingState';
import {
  exportToCsv,
  formatCurrency,
  formatCurrencyPrecise,
  formatDateTime,
} from '../utils/format';

interface ReportsProps {
  refreshToken: number;
  onChanged: () => void;
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function Reports({ refreshToken, onChanged }: ReportsProps) {
  const { settings, isAdmin, notify } = useAuth();
  const [tab, setTab] = useState<'pnl' | 'products' | 'stock' | 'expenses'>('pnl');

  const today = toYmd(new Date());
  const monthStart = toYmd(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  const [dateFrom, setDateFrom] = useState(monthStart);
  const [dateTo, setDateTo] = useState(today);

  const [report, setReport] = useState<FinancialReport | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseSearch, setExpenseSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Expense modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expDate, setExpDate] = useState(today);
  const [expCategory, setExpCategory] = useState('Rent & Utilities');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expMethod, setExpMethod] = useState('CASH');
  const [expNotes, setExpNotes] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  const chartRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstance = useRef<Chart | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rep, prodList, expList] = await Promise.all([
        reportService.getFinancialReport(dateFrom, dateTo),
        productService.list(),
        reportService.listExpenses(dateFrom, dateTo, expenseSearch),
      ]);
      setReport(rep);
      setProducts(prodList);
      setExpenses(expList);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, expenseSearch, notify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshToken]);

  useEffect(() => {
    if (tab !== 'pnl' || !chartRef.current || !report) return;
    if (chartInstance.current) chartInstance.current.destroy();

    const ctx = chartRef.current.getContext('2d');
    if (!ctx) return;

    chartInstance.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: report.dailyTrend.map((d) => d.label),
        datasets: [
          {
            label: 'Sales',
            data: report.dailyTrend.map((d) => d.sales),
            backgroundColor: '#0755B8',
            borderRadius: 5,
          },
          {
            label: 'Expenses',
            data: report.dailyTrend.map((d) => d.expenses),
            backgroundColor: '#F59E0B',
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true },
        },
      },
    });

    return () => {
      chartInstance.current?.destroy();
    };
  }, [tab, report]);

  const applyPreset = (preset: 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR') => {
    const now = new Date();
    setDateTo(toYmd(now));
    if (preset === 'TODAY') {
      setDateFrom(toYmd(now));
    } else if (preset === 'WEEK') {
      const d = new Date(now);
      const day = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - day);
      setDateFrom(toYmd(d));
    } else if (preset === 'MONTH') {
      setDateFrom(toYmd(new Date(now.getFullYear(), now.getMonth(), 1)));
    } else {
      setDateFrom(toYmd(new Date(now.getFullYear(), 0, 1)));
    }
  };

  const openAddExpense = () => {
    setEditingExpense(null);
    setExpDate(today);
    setExpCategory('Rent & Utilities');
    setExpDesc('');
    setExpAmount('');
    setExpMethod('CASH');
    setExpNotes('');
    setExpenseModalOpen(true);
  };

  const openEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpDate(exp.expense_date.slice(0, 10));
    setExpCategory(exp.category);
    setExpDesc(exp.description);
    setExpAmount(String(exp.amount));
    setExpMethod(exp.payment_method);
    setExpNotes(exp.notes || '');
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim() || Number(expAmount) <= 0) {
      notify('error', 'Enter a valid description and amount.');
      return;
    }
    setSavingExp(true);
    try {
      await reportService.saveExpense({
        id: editingExpense?.id,
        expense_date: new Date(`${expDate}T12:00:00`).toISOString(),
        category: expCategory,
        description: expDesc,
        amount: Number(expAmount),
        payment_method: expMethod,
        notes: expNotes,
      });
      notify('success', editingExpense ? 'Expense updated.' : 'Expense saved.');
      setExpenseModalOpen(false);
      await loadData();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSavingExp(false);
    }
  };

  const handleExportCsv = () => {
    if (!report) return;
    if (tab === 'products') {
      exportToCsv(
        `khan-store-product-sales-${dateFrom}-to-${dateTo}.csv`,
        ['Product Name', 'Barcode', 'Qty Sold', 'Net Revenue', 'COGS', 'Gross Profit'],
        report.productSales.map((p) => [
          p.product_name,
          p.barcode,
          p.qty_sold,
          p.revenue.toFixed(2),
          p.cogs.toFixed(2),
          p.profit.toFixed(2),
        ])
      );
    } else if (tab === 'stock') {
      exportToCsv(
        `khan-store-stock-report-${today}.csv`,
        ['Product Code', 'Product Name', 'Barcode', 'Stock Qty', 'Min Stock', 'Purchase Price', 'Selling Price', 'Status'],
        products.map((p) => [
          p.product_code,
          p.product_name,
          p.barcode,
          p.stock_qty,
          p.min_stock,
          p.purchase_price,
          p.selling_price,
          p.status,
        ])
      );
    } else if (tab === 'expenses') {
      exportToCsv(
        `khan-store-expenses-${dateFrom}-to-${dateTo}.csv`,
        ['Date', 'Category', 'Description', 'Payment Method', 'Amount', 'Notes'],
        expenses.map((e) => [
          e.expense_date.slice(0, 10),
          e.category,
          e.description,
          e.payment_method,
          e.amount,
          e.notes || '',
        ])
      );
    } else {
      exportToCsv(
        `khan-store-pnl-${dateFrom}-to-${dateTo}.csv`,
        ['Metric', 'Amount'],
        [
          ['Gross Sales (Ex Tax)', report.grossSalesExTax.toFixed(2)],
          ['Discounts', report.discountsTotal.toFixed(2)],
          ['Returns / Refunds', report.returnsTotal.toFixed(2)],
          ['Net Sales Revenue', report.netSalesRevenue.toFixed(2)],
          ['Cost of Goods Sold (COGS)', report.cogs.toFixed(2)],
          ['Gross Profit', report.grossProfit.toFixed(2)],
          ['Recorded Expenses', report.totalExpenses.toFixed(2)],
          ['Net Profit', report.netProfit.toFixed(2)],
          ['Tax Collected (Liability)', report.taxCollected.toFixed(2)],
        ]
      );
    }
  };

  const productSalesColumns: ColumnDef<FinancialReport['productSales'][number]>[] = [
    { key: 'name', header: 'Product Name', render: (r) => <span className="font-semibold text-[#0B2B4C]">{r.product_name}</span> },
    { key: 'barcode', header: 'Barcode', render: (r) => <span className="font-mono-num text-xs">{r.barcode}</span> },
    { key: 'qty', header: 'Qty Sold', align: 'right', render: (r) => <span className="font-mono-num font-bold">{r.qty_sold}</span> },
    { key: 'rev', header: 'Net Revenue', align: 'right', render: (r) => <span className="font-mono-num">{formatCurrencyPrecise(r.revenue, settings.CURRENCY)}</span> },
    { key: 'cogs', header: 'COGS', align: 'right', render: (r) => <span className="font-mono-num text-[#64748B]">{formatCurrencyPrecise(r.cogs, settings.CURRENCY)}</span> },
    { key: 'profit', header: 'Gross Profit', align: 'right', render: (r) => <span className="font-mono-num font-bold text-[#0FA968]">{formatCurrencyPrecise(r.profit, settings.CURRENCY)}</span> },
  ];

  const expenseColumns: ColumnDef<Expense>[] = [
    { key: 'date', header: 'Date', render: (e) => <span className="text-xs">{formatDateTime(e.expense_date, settings.TIME_ZONE)}</span> },
    { key: 'category', header: 'Category', render: (e) => <span className="text-xs font-semibold text-[#0B2B4C]">{e.category}</span> },
    { key: 'desc', header: 'Description', render: (e) => <span className="font-medium">{e.description}</span> },
    { key: 'method', header: 'Method', render: (e) => <span className="text-xs">{e.payment_method}</span> },
    { key: 'amount', header: 'Amount', align: 'right', render: (e) => <span className="font-mono-num font-bold text-red-600">{formatCurrencyPrecise(e.amount, settings.CURRENCY)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (e) =>
        isAdmin ? (
          <button
            type="button"
            onClick={() => openEditExpense(e)}
            className="rounded-md border border-[#DFE6EE] p-1.5 text-[#0B2B4C] hover:bg-[#F4F7FA]"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="text-xs text-[#64748B]">-</span>
        ),
    },
  ];

  const stockColumns: ColumnDef<Product>[] = [
    { key: 'name', header: 'Product', render: (p) => <span className="font-semibold text-[#0B2B4C]">{p.product_name}</span> },
    { key: 'barcode', header: 'Barcode', render: (p) => <span className="font-mono-num text-xs">{p.barcode}</span> },
    { key: 'qty', header: 'Stock Qty', align: 'right', render: (p) => <span className="font-mono-num font-bold">{Number(p.stock_qty)}</span> },
    { key: 'min', header: 'Min Stock', align: 'right', render: (p) => <span className="font-mono-num text-xs">{Number(p.min_stock)}</span> },
    {
      key: 'val',
      header: 'Stock Value (Cost)',
      align: 'right',
      render: (p) => (
        <span className="font-mono-num font-semibold">
          {formatCurrencyPrecise(Number(p.stock_qty) * Number(p.purchase_price), settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'alert',
      header: 'Status',
      render: (p) =>
        Number(p.stock_qty) <= 0 ? (
          <span className="text-xs font-bold text-red-600">OUT OF STOCK</span>
        ) : Number(p.stock_qty) <= Number(p.min_stock) ? (
          <span className="text-xs font-bold text-amber-600">LOW STOCK</span>
        ) : (
          <span className="text-xs font-bold text-[#0FA968]">HEALTHY</span>
        ),
    },
  ];

  if (loading && !report) {
    return <LoadingState label="Calculating financial and inventory reports..." />;
  }

  return (
    <div className="space-y-5">
      {/* Period Filters & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE6EE] bg-white p-3.5 shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          {(['TODAY', 'WEEK', 'MONTH', 'YEAR'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] px-3 py-1.5 text-xs font-semibold text-[#0B2B4C] hover:bg-slate-200"
            >
              {preset === 'TODAY'
                ? 'Daily'
                : preset === 'WEEK'
                  ? 'Weekly'
                  : preset === 'MONTH'
                    ? 'Monthly'
                    : 'Yearly'}
            </button>
          ))}
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] px-2.5 py-1.5 text-xs"
          />
          <span className="text-xs text-[#64748B]">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] px-2.5 py-1.5 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2B4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#082440]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 5 Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Net Sales Revenue"
          value={formatCurrency(report?.netSalesRevenue ?? 0, settings.CURRENCY)}
          icon={<IndianRupee className="h-5 w-5" />}
          iconBgClass="bg-[#0B66E4]"
          barColorClass="bg-[#0B66E4]"
        />
        <StatCard
          title="Cost of Goods Sold"
          value={formatCurrency(report?.cogs ?? 0, settings.CURRENCY)}
          icon={<Package className="h-5 w-5" />}
          iconBgClass="bg-slate-600"
          barColorClass="bg-slate-600"
        />
        <StatCard
          title="Gross Profit"
          value={formatCurrency(report?.grossProfit ?? 0, settings.CURRENCY)}
          icon={<TrendingUp className="h-5 w-5" />}
          iconBgClass="bg-[#0FA968]"
          barColorClass="bg-[#0FA968]"
        />
        <StatCard
          title="Expenses"
          value={formatCurrency(report?.totalExpenses ?? 0, settings.CURRENCY)}
          icon={<TrendingDown className="h-5 w-5" />}
          iconBgClass="bg-amber-500"
          barColorClass="bg-amber-500"
        />
        <StatCard
          title="Net Profit"
          value={formatCurrency(report?.netProfit ?? 0, settings.CURRENCY)}
          icon={<BarChart3 className="h-5 w-5" />}
          iconBgClass={(report?.netProfit ?? 0) >= 0 ? 'bg-[#0FA968]' : 'bg-red-600'}
          barColorClass={(report?.netProfit ?? 0) >= 0 ? 'bg-[#0FA968]' : 'bg-red-600'}
        />
      </div>

      {/* Report Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#DFE6EE] bg-white p-1">
          {[
            { key: 'pnl', label: 'Profit & Loss' },
            { key: 'products', label: 'Product-Wise Sales' },
            { key: 'stock', label: 'Stock & Low Stock' },
            { key: 'expenses', label: 'Expense Management' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                tab === item.key ? 'bg-[#0B2B4C] text-white' : 'text-[#64748B] hover:text-[#0B2B4C]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'expenses' && isAdmin && (
          <button
            type="button"
            onClick={openAddExpense}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0755B8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#06479C]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>
        )}
      </div>

      {tab === 'pnl' && report && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)] lg:col-span-7">
            <div className="bg-[#0B2B4C] px-4 py-3 text-white">
              <h2 className="text-sm font-bold">Sales vs Expenses Trend</h2>
            </div>
            <div className="h-72 p-4">
              <canvas ref={chartRef} />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)] lg:col-span-5">
            <div className="bg-[#0B2B4C] px-4 py-3 text-white">
              <h2 className="text-sm font-bold">Profit & Loss Statement</h2>
            </div>
            <div className="divide-y divide-[#DFE6EE] p-4 text-sm">
              <div className="flex justify-between py-2">
                <span className="text-[#64748B]">Gross Sales (Excl. Tax)</span>
                <span className="font-mono-num font-semibold">{formatCurrencyPrecise(report.grossSalesExTax, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#64748B]">Less: Discounts</span>
                <span className="font-mono-num text-red-600">-{formatCurrencyPrecise(report.discountsTotal, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#64748B]">Less: Returns / Refunds</span>
                <span className="font-mono-num text-red-600">-{formatCurrencyPrecise(report.returnsTotal, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2 font-bold text-[#0B2B4C]">
                <span>Eligible Net Sales Revenue</span>
                <span className="font-mono-num">{formatCurrencyPrecise(report.netSalesRevenue, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#64748B]">Less: Cost of Goods Sold (Historical)</span>
                <span className="font-mono-num text-red-600">-{formatCurrencyPrecise(report.cogs, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2 font-bold text-[#0FA968]">
                <span>Gross Profit</span>
                <span className="font-mono-num">{formatCurrencyPrecise(report.grossProfit, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#64748B]">Less: Recorded Expenses</span>
                <span className="font-mono-num text-red-600">-{formatCurrencyPrecise(report.totalExpenses, settings.CURRENCY)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-base font-extrabold text-[#0B2B4C]">
                <span>Net Profit</span>
                <span className={`font-mono-num ${report.netProfit >= 0 ? 'text-[#0FA968]' : 'text-red-600'}`}>
                  {formatCurrencyPrecise(report.netProfit, settings.CURRENCY)}
                </span>
              </div>
              <div className="flex justify-between pt-2.5 text-xs text-[#64748B]">
                <span>Collected Tax Liability (Excluded from Revenue)</span>
                <span className="font-mono-num font-semibold">{formatCurrencyPrecise(report.taxCollected, settings.CURRENCY)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'products' && report && (
        <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
          <DataTable
            columns={productSalesColumns}
            rows={report.productSales}
            rowKey={(r) => r.product_id}
            loading={loading}
            emptyTitle="No product sales in selected period"
            emptyDescription="Adjust the date range to inspect product-wise revenue and gross profit."
          />
        </div>
      )}

      {tab === 'stock' && (
        <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
          <DataTable
            columns={stockColumns}
            rows={products}
            rowKey={(p) => p.id}
            loading={loading}
            emptyTitle="No stock items"
            emptyDescription="Products added to catalog appear here with stock valuation."
          />
        </div>
      )}

      {tab === 'expenses' && (
        <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
            <SearchBar
              value={expenseSearch}
              onChange={setExpenseSearch}
              placeholder="Search expenses by category or description..."
              className="w-full sm:w-72"
            />
            {isAdmin && (
              <button
                type="button"
                onClick={openAddExpense}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0755B8] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>Log Expense</span>
              </button>
            )}
          </div>
          <DataTable
            columns={expenseColumns}
            rows={expenses}
            rowKey={(e) => e.id}
            loading={loading}
            emptyTitle="No expenses recorded"
            emptyDescription="Log store rent, electricity, salaries, or packaging expenses to compute Net Profit."
          />
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => !savingExp && setExpenseModalOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Add Store Expense'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveExpense} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Expense Date *</label>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Category *</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              >
                <option value="Rent & Utilities">Rent & Utilities</option>
                <option value="Staff Salary">Staff Salary</option>
                <option value="Packaging & Supplies">Packaging & Supplies</option>
                <option value="Transport & Freight">Transport & Freight</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Description *</label>
            <input
              type="text"
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="e.g. Monthly shop electricity bill"
              className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Amount *</label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Payment Method</label>
              <select
                value={expMethod}
                onChange={(e) => setExpMethod(e.target.value)}
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="PAYTM_POS">Paytm / UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Notes</label>
            <input
              type="text"
              value={expNotes}
              onChange={(e) => setExpNotes(e.target.value)}
              className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              className="rounded-lg border border-[#DFE6EE] px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingExp}
              className="rounded-lg bg-[#0755B8] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {savingExp ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
