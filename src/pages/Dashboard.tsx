import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  IndianRupee,
  Package,
  Plus,
  TrendingUp,
  Zap,
} from 'lucide-react';
import Chart from 'chart.js/auto';
import { PageKey } from '../types';
import { useAuth } from '../hooks/useAuth';
import { DashboardSummary, reportService } from '../services/reportService';
import { salesService, SaleDetails } from '../services/salesService';
import { StatCard } from '../components/StatCard';
import { LoadingState } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { Receipt } from '../components/Receipt';
import { formatCurrency, formatDateTime, formatPaymentMethod } from '../utils/format';

interface DashboardProps {
  refreshToken: number;
  onNavigate: (page: PageKey) => void;
  onOpenNewProduct: () => void;
}

export function Dashboard({ refreshToken, onNavigate, onOpenNewProduct }: DashboardProps) {
  const { settings, isAdmin, notify } = useAuth();
  const [period, setPeriod] = useState<'WEEK' | 'MONTH' | 'YEAR'>('WEEK');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState<SaleDetails | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await reportService.getDashboardSummary(period);
      setSummary(data);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [period, notify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshToken]);

  useEffect(() => {
    if (!canvasRef.current || !summary) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    chartInstanceRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: summary.chartLabels,
        datasets: [
          {
            label: 'Sales',
            data: summary.chartValues,
            backgroundColor: '#0755B8',
            hoverBackgroundColor: '#0B2B4C',
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.56,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => formatCurrency(Number(context.raw || 0), settings.CURRENCY),
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#142B45', font: { size: 12, weight: 500 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#E2E8F0' },
            border: { display: false },
            ticks: {
              color: '#64748B',
              font: { size: 11 },
              callback: (val) => {
                const n = Number(val);
                if (n >= 1000) return `${Math.round(n / 1000)}K`;
                return String(n);
              },
            },
          },
        },
      },
    });

    return () => {
      chartInstanceRef.current?.destroy();
    };
  }, [summary, settings.CURRENCY]);

  const handleViewBill = async (saleId: string) => {
    try {
      const details = await salesService.getDetails(saleId);
      setSelectedBill(details);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Unable to load bill details.');
    }
  };

  if (loading && !summary) {
    return <LoadingState label="Loading store overview..." />;
  }

  const maxBestQty = Math.max(1, ...(summary?.bestSelling.map((b) => b.qty_sold) || [1]));

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Today's Sales"
          value={formatCurrency(summary?.todaySales ?? 0, settings.CURRENCY)}
          icon={<IndianRupee className="h-6 w-6" />}
          iconBgClass="bg-[#0B66E4]"
          barColorClass="bg-[#0B66E4]"
          deltaPercent={summary?.salesDeltaPct}
        />

        <StatCard
          title="Today's Profit"
          value={formatCurrency(summary?.todayProfit ?? 0, settings.CURRENCY)}
          icon={<TrendingUp className="h-6 w-6" />}
          iconBgClass="bg-[#0FA968]"
          barColorClass="bg-[#0FA968]"
          deltaPercent={summary?.profitDeltaPct}
        />

        <StatCard
          title="Total Products"
          value={String(summary?.totalProducts ?? 0)}
          icon={<Package className="h-6 w-6" />}
          iconBgClass="bg-[#4F46E5]"
          barColorClass="bg-[#4F46E5]"
        />

        <StatCard
          title="Low Stock Products"
          value={String(summary?.lowStockCount ?? 0)}
          icon={<AlertTriangle className="h-6 w-6" />}
          iconBgClass="bg-[#F59E0B]"
          barColorClass="bg-[#F59E0B]"
          actionLabel="View Alert"
          onAction={() => onNavigate('stock')}
        />
      </div>

      {/* Row 2: Recent Sales + Best-Selling Products */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent Sales */}
        <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)] transition-all duration-300 hover:border-[#CBD5E1] hover:shadow-[0_10px_28px_rgba(11,43,76,0.08)] lg:col-span-7">
          <div className="flex items-center justify-between bg-[#0B2B4C] px-4 py-3 text-white">
            <h2 className="text-base font-bold">Recent Sales</h2>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="group inline-flex items-center gap-1 text-xs font-semibold text-slate-200 transition-colors hover:text-white"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>

          <div className="overflow-x-auto">
            {!summary?.recentSales.length ? (
              <div className="px-4 py-10 text-center text-sm text-[#64748B]">
                No bills recorded yet. Open Billing Counter to complete your first sale.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DFE6EE] bg-[#F8FAFC] text-xs font-semibold text-[#142B45]">
                    <th className="px-4 py-2.5">Bill No</th>
                    <th className="px-4 py-2.5">Date & Time</th>
                    <th className="px-4 py-2.5 text-right">Total Amount</th>
                    <th className="px-4 py-2.5">Payment Method</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE6EE]">
                  {summary.recentSales.map((sale) => (
                    <tr key={sale.id} className="transition-colors duration-200 hover:bg-[#EFF6FF]/75">
                      <td className="font-mono-num whitespace-nowrap px-4 py-2.5 font-semibold text-[#0B2B4C]">
                        {sale.bill_no}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[#142B45]">
                        {formatDateTime(sale.bill_date, settings.TIME_ZONE)}
                      </td>
                      <td className="font-mono-num whitespace-nowrap px-4 py-2.5 text-right font-semibold text-[#0B2B4C]">
                        {formatCurrency(sale.grand_total, settings.CURRENCY)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[#142B45]">
                        {formatPaymentMethod(sale.payment_method)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold">
                        <span
                          className={
                            sale.payment_status === 'PAID'
                              ? 'text-[#0FA968]'
                              : sale.payment_status === 'PENDING'
                                ? 'text-amber-600'
                                : 'text-red-600'
                          }
                        >
                          {sale.payment_status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleViewBill(sale.id)}
                          className="text-xs font-semibold text-[#0755B8] hover:underline"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Best-Selling Products */}
        <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)] transition-all duration-300 hover:border-[#CBD5E1] hover:shadow-[0_10px_28px_rgba(11,43,76,0.08)] lg:col-span-5">
          <div className="flex items-center justify-between bg-[#0B2B4C] px-4 py-3 text-white">
            <h2 className="text-base font-bold">Best-Selling Products</h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="group inline-flex items-center gap-1 text-xs font-semibold text-slate-200 transition-colors hover:text-white"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>

          <div className="divide-y divide-[#DFE6EE] p-4">
            {!summary?.bestSelling.length ? (
              <p className="py-8 text-center text-sm text-[#64748B]">
                Product sales rankings will appear after bills are completed.
              </p>
            ) : (
              summary.bestSelling.map((prod) => {
                const pct = Math.min(100, Math.round((prod.qty_sold / maxBestQty) * 100));
                return (
                  <div
                    key={prod.product_id}
                    className="group flex items-center gap-3.5 rounded-lg px-2 py-2.5 transition-all duration-200 first:pt-2 last:pb-2 hover:translate-x-1 hover:bg-[#F4F7FA]/80"
                  >
                    <div className="flex h-12 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DFE6EE] bg-[#F4F7FA]">
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.product_name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                        />
                      ) : (
                        <Package className="h-5 w-5 text-[#64748B] transition-transform duration-300 group-hover:scale-110" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0B2B4C] transition-colors group-hover:text-[#0755B8]">
                        {prod.product_name}
                      </p>
                      <p className="font-mono-num text-xs text-[#64748B]">{prod.qty_sold} sold</p>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-[#0755B8] transition-all duration-300 group-hover:bg-[#0B66E4]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Row 3: Weekly Sales Chart + Quick Actions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Weekly Sales Chart */}
        <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)] transition-all duration-300 hover:border-[#CBD5E1] hover:shadow-[0_10px_28px_rgba(11,43,76,0.08)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B2B4C] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-slate-200" />
              <h2 className="text-base font-bold">
                {period === 'WEEK'
                  ? 'Weekly Sales Chart'
                  : period === 'MONTH'
                    ? 'Monthly Sales Chart'
                    : 'Yearly Sales Chart'}
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#082440] p-1">
              {(['WEEK', 'MONTH', 'YEAR'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    period === p ? 'bg-[#0755B8] text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {p === 'WEEK' ? 'Week' : p === 'MONTH' ? 'Month' : 'Year'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-60 p-4">
            <canvas ref={canvasRef} />
          </div>
        </section>

        {/* Quick Actions */}
        <section className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)] transition-all duration-300 hover:border-[#CBD5E1] hover:shadow-[0_10px_28px_rgba(11,43,76,0.08)] lg:col-span-5">
          <div className="flex items-center gap-2 bg-[#0B2B4C] px-4 py-3 text-white">
            <Zap className="h-4 w-4 text-slate-200" />
            <h2 className="text-base font-bold">Quick Actions</h2>
          </div>

          <div className="space-y-3 p-5">
            <div className="grid grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('billing')}
                className="group flex flex-col items-center justify-center gap-2 rounded-xl bg-[#082440] px-4 py-6 text-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:bg-[#0B2B4C] hover:shadow-md active:scale-[0.98]"
              >
                <Plus className="h-7 w-7 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
                <span className="text-sm font-bold">New Bill</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isAdmin) {
                    onOpenNewProduct();
                  } else {
                    onNavigate('products');
                  }
                }}
                className="group flex flex-col items-center justify-center gap-2 rounded-xl bg-[#A3CEF8] px-4 py-6 text-[#0B2B4C] shadow-sm transition-all duration-200 hover:-translate-y-1 hover:bg-[#8EC2F6] hover:shadow-md active:scale-[0.98]"
              >
                <Package className="h-7 w-7 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110" />
                <span className="text-sm font-bold">Add Product</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('stock')}
                className="group flex items-center justify-center gap-2 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] px-3 py-2.5 text-xs font-semibold text-[#0B2B4C] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0755B8]/40 hover:bg-slate-200/70 hover:shadow-xs active:scale-[0.98]"
              >
                <Boxes className="h-4 w-4 text-[#0755B8] transition-transform duration-200 group-hover:scale-110" />
                <span>View Stock</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="group flex items-center justify-center gap-2 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] px-3 py-2.5 text-xs font-semibold text-[#0B2B4C] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0FA968]/40 hover:bg-slate-200/70 hover:shadow-xs active:scale-[0.98]"
              >
                <BarChart3 className="h-4 w-4 text-[#0FA968] transition-transform duration-200 group-hover:scale-110" />
                <span>View Reports</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bill Quick View & Reprint Modal */}
      <Modal
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBill(null)}
        title={selectedBill ? `Bill ${selectedBill.sale.bill_no}` : 'Bill Receipt'}
        subtitle="Receipt preview and thermal reprint"
        maxWidthClass="max-w-lg"
      >
        {selectedBill && (
          <Receipt
            sale={selectedBill.sale}
            items={selectedBill.items}
            payment={selectedBill.payments[0] ?? null}
            settings={settings}
            isReprint
          />
        )}
      </Modal>
    </div>
  );
}
