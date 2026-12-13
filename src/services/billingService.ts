import { CartItem, CompletedBillResult } from '../types';
import type { PaymentMethod } from '../types';
import { supabase } from '../lib/supabase';

export const billingService = {
  async completeSale(params: {
    items: CartItem[];
    discount: number;
    paymentMethod: PaymentMethod;
    paymentStatus: 'PAID' | 'PENDING' | 'FAILED';
    transactionId?: string;
    notes?: string;
    idempotencyKey: string;
  }): Promise<CompletedBillResult> {
    if (!params.items.length) {
      throw new Error('Add at least one product to the cart.');
    }

    const { data, error } = await supabase.rpc('complete_sale', {
      p_items: params.items.map((item) => ({
        product_id: item.product.id,
        quantity: Number(Number(item.quantity).toFixed(3)),
      })),
      p_discount: Number(Number(params.discount || 0).toFixed(2)),
      p_payment_method: params.paymentMethod,
      p_payment_status: params.paymentStatus,
      p_transaction_id: params.transactionId?.trim() || null,
      p_notes: params.notes?.trim() || null,
      p_idempotency_key: params.idempotencyKey,
    });

    if (error) {
      throw new Error(error.message);
    }

    return data as CompletedBillResult;
  },
};
