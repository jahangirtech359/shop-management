import { Expense, Payment, Product, ReturnItem, ReturnRecord, Sale, SaleItem } from '../types';
import { supabase } from '../lib/supabase';

export interface DashboardSummary {
  todaySales: number;
  todayProfit: number;
  salesDeltaPct: number | null;
  profitDeltaPct: number | null;
  totalProducts: number;
  lowStockCount: number;
  recentSales: Sale[];
  bestSelling: Array<{
    product_id: string;
    product_name: string;
    image_url: string | null;
    qty_sold: number;
  }>;
  chartLabels: string[];
  chartValues: number[];
}

export interface FinancialReport {
  grossSalesExTax: number;
  discountsTotal: number;
  returnsTotal: number;
  taxCollected: number;
  netSalesRevenue: number;
  cogs: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  salesCount: number;
  paymentBreakdown: {
    cash: number;
    paytmPos: number;
    refunds: number;
    pending: number;
  };
  productSales: Array<{
    product_id: string;
    product_name: string;
    barcode: string;
    qty_sold: number;
    revenue: number;
    cogs: number;
    profit: number;
  }>;
  dailyTrend: Array<{ label: string; sales: number; expenses: number }>;
}

function getLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const reportService = {
  async getDashboardSummary(period: 'WEEK' | 'MONTH' | 'YEAR' = 'WEEK'): Promise<DashboardSummary> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const yesterdayStart = new Date(todayStart.getTime() - 86400000);
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const yearStartIso = yearStart.toISOString();

    const [
      { data: productsData, error: prodErr },
      { data: recentSalesData, error: recentErr },
      { data: yearSalesData, error: salesErr },
      { data: yearReturnsData, error: retErr },
    ] = await Promise.all([
      supabase.from('products').select('id, status, stock_qty, min_stock, image_url'),
      supabase.from('sales').select('*').order('bill_date', { ascending: false }).limit(6),
      supabase
        .from('sales')
        .select('*')
        .gte('bill_date', yearStartIso)
        .not('payment_status', 'in', '(FAILED,PENDING)'),
      supabase
        .from('returns')
        .select('*')
        .gte('return_date', yearStartIso)
        .eq('status', 'COMPLETED'),
    ]);

    if (prodErr) throw new Error(prodErr.message);
    if (recentErr) throw new Error(recentErr.message);
    if (salesErr) throw new Error(salesErr.message);
    if (retErr) throw new Error(retErr.message);

    const products = (productsData || []) as Pick<
      Product,
      'id' | 'status' | 'stock_qty' | 'min_stock' | 'image_url'
    >[];
    const recentSales = (recentSalesData || []) as Sale[];
    const validSales = (yearSalesData || []) as Sale[];
    const returnsInYear = (yearReturnsData || []) as ReturnRecord[];

    const validSaleIds = validSales.map((s) => s.id);
    const returnIds = returnsInYear.map((r) => r.id);

    const [{ data: saleItemsData, error: siErr }, { data: returnItemsData, error: riErr }] =
      await Promise.all([
        validSaleIds.length
          ? supabase.from('sale_items').select('*').in('sale_id', validSaleIds)
          : Promise.resolve({ data: [], error: null }),
        returnIds.length
          ? supabase.from('return_items').select('*').in('return_id', returnIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

    if (siErr) throw new Error(siErr.message);
    if (riErr) throw new Error(riErr.message);

    const items = (saleItemsData || []) as SaleItem[];
    const returnItems = (returnItemsData || []) as ReturnItem[];

    const productImageMap = new Map(products.map((p) => [p.id, p.image_url]));
    const activeProducts = products.filter((p) => p.status === 'ACTIVE');
    const lowStockCount = activeProducts.filter(
      (p) => Number(p.stock_qty) <= Number(p.min_stock)
    ).length;

    const saleItemsBySale = new Map<string, SaleItem[]>();
    for (const item of items) {
      const list = saleItemsBySale.get(item.sale_id) || [];
      list.push(item);
      saleItemsBySale.set(item.sale_id, list);
    }

    const returnItemsByReturn = new Map<string, ReturnItem[]>();
    for (const ri of returnItems) {
      const list = returnItemsByReturn.get(ri.return_id) || [];
      list.push(ri);
      returnItemsByReturn.set(ri.return_id, list);
    }

    const computeSalesAndProfitForRange = (start: Date, end: Date) => {
      let netSales = 0;
      let cogs = 0;
      for (const s of validSales) {
        const d = new Date(s.bill_date);
        if (d >= start && d < end) {
          netSales += Number(s.subtotal) - Number(s.discount);
          const sItems = saleItemsBySale.get(s.id) || [];
          for (const it of sItems) {
            cogs += Number(it.quantity) * Number(it.unit_cost);
          }
        }
      }
      for (const r of returnsInYear) {
        const rd = new Date(r.return_date);
        if (rd >= start && rd < end) {
          netSales -= Number(r.refund_amount);
          const rItems = returnItemsByReturn.get(r.id) || [];
          const origItems = saleItemsBySale.get(r.sale_id) || [];
          for (const ri of rItems) {
            const orig = origItems.find((oi) => oi.product_id === ri.product_id);
            if (orig) {
              cogs -= Number(ri.quantity) * Number(orig.unit_cost);
            }
          }
        }
      }
      return { netSales: Math.max(0, netSales), profit: netSales - cogs };
    };

    const tomorrowStart = new Date(todayStart.getTime() + 86400000);
    const todayMetrics = computeSalesAndProfitForRange(todayStart, tomorrowStart);
    const yesterdayMetrics = computeSalesAndProfitForRange(yesterdayStart, todayStart);

    const calcDelta = (curr: number, prev: number) => {
      if (prev <= 0) return null;
      return Math.round(((curr - prev) / prev) * 100);
    };

    const qtyByProduct = new Map<string, { name: string; qty: number }>();
    for (const it of items) {
      const cur = qtyByProduct.get(it.product_id) || { name: it.product_name, qty: 0 };
      cur.qty += Number(it.quantity);
      qtyByProduct.set(it.product_id, cur);
    }

    const bestSelling = Array.from(qtyByProduct.entries())
      .map(([product_id, val]) => ({
        product_id,
        product_name: val.name,
        image_url: productImageMap.get(product_id) || null,
        qty_sold: Number(val.qty),
      }))
      .sort((a, b) => b.qty_sold - a.qty_sold)
      .slice(0, 4);

    let chartLabels: string[] = [];
    let chartValues: number[] = [];

    if (period === 'WEEK') {
      const dayOfWeek = (now.getDay() + 6) % 7;
      const monday = new Date(todayStart.getTime() - dayOfWeek * 86400000);
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      chartLabels = dayNames;
      chartValues = dayNames.map((_, idx) => {
        const dStart = new Date(monday.getTime() + idx * 86400000);
        const dEnd = new Date(dStart.getTime() + 86400000);
        return validSales
          .filter((s) => {
            const bd = new Date(s.bill_date);
            return bd >= dStart && bd < dEnd;
          })
          .reduce((acc, s) => acc + Number(s.grand_total), 0);
      });
    } else if (period === 'MONTH') {
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const buckets = [
        { label: 'Wk 1', start: 1, end: 7 },
        { label: 'Wk 2', start: 8, end: 14 },
        { label: 'Wk 3', start: 15, end: 21 },
        { label: 'Wk 4', start: 22, end: daysInMonth },
      ];
      chartLabels = buckets.map((b) => b.label);
      chartValues = buckets.map((b) => {
        const sStart = new Date(now.getFullYear(), now.getMonth(), b.start, 0, 0, 0);
        const sEnd = new Date(now.getFullYear(), now.getMonth(), b.end + 1, 0, 0, 0);
        return validSales
          .filter((s) => {
            const bd = new Date(s.bill_date);
            return bd >= sStart && bd < sEnd;
          })
          .reduce((acc, s) => acc + Number(s.grand_total), 0);
      });
    } else {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      chartLabels = months;
      chartValues = months.map((_, mIdx) => {
        return validSales
          .filter((s) => {
            const bd = new Date(s.bill_date);
            return bd.getFullYear() === now.getFullYear() && bd.getMonth() === mIdx;
          })
          .reduce((acc, s) => acc + Number(s.grand_total), 0);
      });
    }

    return {
      todaySales: todayMetrics.netSales,
      todayProfit: todayMetrics.profit,
      salesDeltaPct: calcDelta(todayMetrics.netSales, yesterdayMetrics.netSales),
      profitDeltaPct: calcDelta(todayMetrics.profit, yesterdayMetrics.profit),
      totalProducts: activeProducts.length,
      lowStockCount,
      recentSales,
      bestSelling,
      chartLabels,
      chartValues,
    };
  },

  async getFinancialReport(dateFrom: string, dateTo: string): Promise<FinancialReport> {
    const fromIso = new Date(`${dateFrom}T00:00:00`).toISOString();
    const toIso = new Date(`${dateTo}T23:59:59`).toISOString();

    const [
      { data: salesData, error: salesErr },
      { data: returnsData, error: retErr },
      { data: expensesData, error: expErr },
      { data: paymentsData, error: payErr },
    ] = await Promise.all([
      supabase.from('sales').select('*').gte('bill_date', fromIso).lte('bill_date', toIso),
      supabase
        .from('returns')
        .select('*')
        .gte('return_date', fromIso)
        .lte('return_date', toIso)
        .eq('status', 'COMPLETED'),
      supabase.from('expenses').select('*').gte('expense_date', fromIso).lte('expense_date', toIso),
      supabase.from('payments').select('*').gte('payment_date', fromIso).lte('payment_date', toIso),
    ]);

    if (salesErr) throw new Error(salesErr.message);
    if (retErr) throw new Error(retErr.message);
    if (expErr) throw new Error(expErr.message);
    if (payErr) throw new Error(payErr.message);

    const sales = (salesData || []) as Sale[];
    const returnsInRange = (returnsData || []) as ReturnRecord[];
    const expensesInRange = (expensesData || []) as Expense[];
    const paymentsInRange = (paymentsData || []) as Payment[];

    const eligibleSales = sales.filter((s) => s.payment_status !== 'FAILED' && s.payment_status !== 'PENDING');
    const eligibleSaleIds = eligibleSales.map((s) => s.id);
    const returnIds = returnsInRange.map((r) => r.id);

    const [{ data: saleItemsData, error: siErr }, { data: returnItemsData, error: riErr }] =
      await Promise.all([
        eligibleSaleIds.length
          ? supabase.from('sale_items').select('*').in('sale_id', eligibleSaleIds)
          : Promise.resolve({ data: [], error: null }),
        returnIds.length
          ? supabase.from('return_items').select('*').in('return_id', returnIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

    if (siErr) throw new Error(siErr.message);
    if (riErr) throw new Error(riErr.message);

    const saleItems = (saleItemsData || []) as SaleItem[];
    const returnItems = (returnItemsData || []) as ReturnItem[];

    let grossSalesExTax = 0;
    let discountsTotal = 0;
    let taxCollected = 0;

    for (const s of eligibleSales) {
      grossSalesExTax += Number(s.subtotal);
      discountsTotal += Number(s.discount);
      taxCollected += Number(s.tax_amount);
    }

    const returnsTotal = returnsInRange.reduce((acc, r) => acc + Number(r.refund_amount), 0);

    const costBySaleAndProduct = new Map<string, number>();
    for (const si of saleItems) {
      costBySaleAndProduct.set(`${si.sale_id}:${si.product_id}`, Number(si.unit_cost));
    }

    let cogs = saleItems.reduce((acc, si) => acc + Number(si.quantity) * Number(si.unit_cost), 0);
    for (const r of returnsInRange) {
      const rItems = returnItems.filter((ri) => ri.return_id === r.id);
      for (const ri of rItems) {
        const unitCost = costBySaleAndProduct.get(`${r.sale_id}:${ri.product_id}`) || 0;
        cogs -= Number(ri.quantity) * unitCost;
      }
    }
    cogs = Math.max(0, cogs);

    const netSalesRevenue = Math.max(0, grossSalesExTax - discountsTotal - returnsTotal);
    const grossProfit = netSalesRevenue - cogs;
    const totalExpenses = expensesInRange.reduce((acc, e) => acc + Number(e.amount), 0);
    const netProfit = grossProfit - totalExpenses;

    const paymentBreakdown = { cash: 0, paytmPos: 0, refunds: 0, pending: 0 };
    for (const p of paymentsInRange) {
      const amt = Number(p.amount);
      if (p.payment_type === 'REFUND') {
        paymentBreakdown.refunds += amt;
      } else if (p.payment_status === 'PENDING') {
        paymentBreakdown.pending += amt;
      } else if (p.payment_status === 'PAID') {
        if (p.payment_method === 'CASH') paymentBreakdown.cash += amt;
        if (p.payment_method === 'PAYTM_POS') paymentBreakdown.paytmPos += amt;
      }
    }

    const prodMap = new Map<
      string,
      { product_id: string; product_name: string; barcode: string; qty_sold: number; revenue: number; cogs: number; profit: number }
    >();
    for (const si of saleItems) {
      const cur = prodMap.get(si.product_id) || {
        product_id: si.product_id,
        product_name: si.product_name,
        barcode: si.barcode || '-',
        qty_sold: 0,
        revenue: 0,
        cogs: 0,
        profit: 0,
      };
      const itemNetRev = Number(si.line_total) - Number(si.discount);
      const itemCost = Number(si.quantity) * Number(si.unit_cost);
      cur.qty_sold += Number(si.quantity);
      cur.revenue += itemNetRev;
      cur.cogs += itemCost;
      cur.profit = cur.revenue - cur.cogs;
      prodMap.set(si.product_id, cur);
    }

    const trendMap = new Map<string, { sales: number; expenses: number }>();
    for (const s of eligibleSales) {
      const key = getLocalDateStr(new Date(s.bill_date));
      const cur = trendMap.get(key) || { sales: 0, expenses: 0 };
      cur.sales += Number(s.grand_total);
      trendMap.set(key, cur);
    }
    for (const e of expensesInRange) {
      const key = getLocalDateStr(new Date(e.expense_date));
      const cur = trendMap.get(key) || { sales: 0, expenses: 0 };
      cur.expenses += Number(e.amount);
      trendMap.set(key, cur);
    }

    const dailyTrend = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, val]) => ({ label, ...val }));

    return {
      grossSalesExTax,
      discountsTotal,
      returnsTotal,
      taxCollected,
      netSalesRevenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      salesCount: eligibleSales.length,
      paymentBreakdown,
      productSales: Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue),
      dailyTrend,
    };
  },

  async listExpenses(dateFrom?: string, dateTo?: string, search = ''): Promise<Expense[]> {
    let query = supabase
      .from('expenses')
      .select('*')
      .order('expense_date', { ascending: false });

    if (dateFrom) {
      query = query.gte('expense_date', new Date(`${dateFrom}T00:00:00`).toISOString());
    }
    if (dateTo) {
      query = query.lte('expense_date', new Date(`${dateTo}T23:59:59`).toISOString());
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let rows = (data || []) as Expense[];
    if (search.trim()) {
      const t = search.trim().toLowerCase();
      rows = rows.filter(
        (e) => e.description.toLowerCase().includes(t) || e.category.toLowerCase().includes(t)
      );
    }
    return rows;
  },

  async saveExpense(input: {
    id?: string;
    expense_date: string;
    category: string;
    description: string;
    amount: number;
    payment_method: string;
    notes?: string;
  }): Promise<Expense> {
    const expenseIso = input.expense_date.includes('T')
      ? input.expense_date
      : new Date(`${input.expense_date}T12:00:00`).toISOString();

    if (input.id) {
      const { data, error } = await supabase
        .from('expenses')
        .update({
          expense_date: expenseIso,
          category: input.category.trim(),
          description: input.description.trim(),
          amount: Number(Number(input.amount).toFixed(2)),
          payment_method: input.payment_method,
          notes: input.notes?.trim() || null,
        })
        .eq('id', input.id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);
      return data as Expense;
    }

    const { data: userData } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('expenses')
      .insert({
        expense_date: expenseIso,
        category: input.category.trim(),
        description: input.description.trim(),
        amount: Number(Number(input.amount).toFixed(2)),
        payment_method: input.payment_method,
        notes: input.notes?.trim() || null,
        created_by: userData.user?.id ?? null,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as Expense;
  },
};
