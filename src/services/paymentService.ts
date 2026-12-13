import { Payment } from '../types';
import { supabase } from '../lib/supabase';

export const paymentService = {
  async list(filters?: {
    search?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    paymentType?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<Payment[]> {
    let query = supabase
      .from('payments')
      .select('*, sales ( bill_no, bill_date, grand_total )')
      .order('payment_date', { ascending: false })
      .limit(300);

    if (filters?.paymentMethod && filters.paymentMethod !== 'ALL') {
      query = query.eq('payment_method', filters.paymentMethod);
    }
    if (filters?.paymentStatus && filters.paymentStatus !== 'ALL') {
      query = query.eq('payment_status', filters.paymentStatus);
    }
    if (filters?.paymentType && filters.paymentType !== 'ALL') {
      query = query.eq('payment_type', filters.paymentType);
    }
    if (filters?.dateFrom) {
      query = query.gte('payment_date', new Date(`${filters.dateFrom}T00:00:00`).toISOString());
    }
    if (filters?.dateTo) {
      query = query.lte('payment_date', new Date(`${filters.dateTo}T23:59:59`).toISOString());
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let rows = (data || []) as Payment[];

    if (filters?.search?.trim()) {
      const term = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.id.toLowerCase().includes(term) ||
          (r.payment_code || '').toLowerCase().includes(term) ||
          (r.transaction_id || '').toLowerCase().includes(term) ||
          (r.sales?.bill_no || '').toLowerCase().includes(term)
      );
    }

    return rows;
  },

  async confirmOrUpdatePayment(params: {
    paymentId: string;
    status: 'PAID' | 'FAILED';
    transactionId?: string;
    notes?: string;
  }): Promise<Payment> {
    const { data, error } = await supabase.rpc('reconcile_payment', {
      p_payment_id: params.paymentId,
      p_status: params.status,
      p_transaction_id: params.transactionId?.trim() || null,
      p_notes: params.notes?.trim() || null,
    });

    if (error) {
      throw new Error(error.message);
    }
    return data as Payment;
  },
};
