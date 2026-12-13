import { Payment, ReturnRecord, Sale, SaleItem } from '../types';
import { supabase } from '../lib/supabase';

export interface SaleDetails {
  sale: Sale;
  items: SaleItem[];
  payments: Payment[];
  returns: ReturnRecord[];
}

export const salesService = {
  async list(filters?: {
    search?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<Sale[]> {
    let query = supabase
      .from('sales')
      .select('*')
      .order('bill_date', { ascending: false })
      .limit(250);

    if (filters?.paymentMethod && filters.paymentMethod !== 'ALL') {
      query = query.eq('payment_method', filters.paymentMethod);
    }
    if (filters?.paymentStatus && filters.paymentStatus !== 'ALL') {
      query = query.eq('payment_status', filters.paymentStatus);
    }
    if (filters?.dateFrom) {
      query = query.gte('bill_date', new Date(`${filters.dateFrom}T00:00:00`).toISOString());
    }
    if (filters?.dateTo) {
      query = query.lte('bill_date', new Date(`${filters.dateTo}T23:59:59`).toISOString());
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let rows = (data || []) as Sale[];
    if (filters?.search?.trim()) {
      const term = filters.search.trim().toLowerCase();
      rows = rows.filter((s) => s.bill_no.toLowerCase().includes(term));
    }

    return rows;
  },

  async getDetails(saleId: string): Promise<SaleDetails> {
    const [
      { data: sale, error: saleErr },
      { data: items, error: itemsErr },
      { data: payments, error: payErr },
      { data: returns, error: retErr },
    ] = await Promise.all([
      supabase.from('sales').select('*').eq('id', saleId).maybeSingle(),
      supabase
        .from('sale_items')
        .select('*')
        .eq('sale_id', saleId)
        .order('created_at', { ascending: true }),
      supabase
        .from('payments')
        .select('*')
        .eq('sale_id', saleId)
        .order('payment_date', { ascending: false }),
      supabase
        .from('returns')
        .select('*, return_items(*, products(product_name, barcode))')
        .eq('sale_id', saleId)
        .order('return_date', { ascending: false }),
    ]);

    if (saleErr) throw new Error(saleErr.message);
    if (!sale) throw new Error('Sale record not found.');
    if (itemsErr) throw new Error(itemsErr.message);
    if (payErr) throw new Error(payErr.message);
    if (retErr) throw new Error(retErr.message);

    return {
      sale: sale as Sale,
      items: (items || []) as SaleItem[],
      payments: (payments || []) as Payment[],
      returns: (returns || []) as ReturnRecord[],
    };
  },

  async processReturn(params: {
    saleId: string;
    items: Array<{ product_id: string; quantity: number; restock: boolean; condition: string }>;
    refundMethod: 'CASH' | 'PAYTM_POS';
    notes?: string;
  }): Promise<ReturnRecord> {
    if (!params.items.length) {
      throw new Error('Select at least one item to return.');
    }

    const { data, error } = await supabase.rpc('process_sale_return', {
      p_sale_id: params.saleId,
      p_items: params.items.map((item) => ({
        product_id: item.product_id,
        quantity: Number(Number(item.quantity).toFixed(3)),
        restock: Boolean(item.restock),
        condition: item.condition || 'GOOD',
      })),
      p_refund_method: params.refundMethod,
      p_notes: params.notes?.trim() || null,
    });

    if (error) {
      throw new Error(error.message);
    }

    return data as ReturnRecord;
  },
};
