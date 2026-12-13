import { MovementType, Product, Purchase, StockMovement } from '../types';
import { supabase } from '../lib/supabase';

export const stockService = {
  async listMovements(productId?: string, limit = 150): Promise<StockMovement[]> {
    let query = supabase
      .from('stock_movements')
      .select('*, products(product_name, barcode, unit)')
      .order('movement_date', { ascending: false })
      .limit(limit);

    if (productId) {
      query = query.eq('product_id', productId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }
    return (data || []) as StockMovement[];
  },

  async adjustStock(params: {
    productId: string;
    movementType: Extract<MovementType, 'OPENING' | 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT'>;
    quantity: number;
    remarks?: string;
  }): Promise<Product> {
    const qty = Number(Number(params.quantity).toFixed(3));
    if (qty <= 0) throw new Error('Adjustment quantity must be greater than zero.');

    const { data, error } = await supabase.rpc('adjust_stock', {
      p_product_id: params.productId,
      p_movement_type: params.movementType,
      p_quantity: qty,
      p_remarks: params.remarks?.trim() || null,
    });

    if (error) {
      throw new Error(error.message);
    }
    return data as Product;
  },

  async listPurchases(statusFilter = 'ALL'): Promise<Purchase[]> {
    let query = supabase
      .from('purchases')
      .select('*, purchase_items(*, products(product_name, barcode, unit))')
      .order('purchase_date', { ascending: false });

    if (statusFilter !== 'ALL') {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }
    return (data || []) as Purchase[];
  },

  async createPurchase(params: {
    purchaseNo: string;
    purchaseDate: string;
    supplierName: string;
    notes?: string;
    receiveImmediately: boolean;
    items: Array<{ productId: string; quantity: number; unitCost: number }>;
  }): Promise<Purchase> {
    if (!params.items.length) {
      throw new Error('Add at least one item to the purchase order.');
    }

    const purchaseIso = params.purchaseDate.includes('T')
      ? params.purchaseDate
      : new Date(`${params.purchaseDate}T12:00:00`).toISOString();

    const { data, error } = await supabase.rpc('create_purchase', {
      p_purchase_no: params.purchaseNo.trim(),
      p_purchase_date: purchaseIso,
      p_supplier_name: params.supplierName.trim(),
      p_notes: params.notes?.trim() || null,
      p_receive_immediately: params.receiveImmediately,
      p_items: params.items.map((item) => ({
        product_id: item.productId,
        quantity: Number(Number(item.quantity).toFixed(3)),
        unit_cost: Number(Number(item.unitCost).toFixed(2)),
      })),
    });

    if (error) {
      throw new Error(error.message);
    }
    return data as Purchase;
  },

  async receivePurchase(purchaseId: string): Promise<Purchase> {
    const { data, error } = await supabase.rpc('receive_purchase', {
      p_purchase_id: purchaseId,
    });

    if (error) {
      throw new Error(error.message);
    }
    return data as Purchase;
  },

  async cancelPurchase(purchaseId: string): Promise<void> {
    const { data, error } = await supabase
      .from('purchases')
      .update({ status: 'CANCELLED' })
      .eq('id', purchaseId)
      .eq('status', 'PENDING')
      .select('id')
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }
    if (!data) {
      throw new Error('Only PENDING purchases can be cancelled.');
    }
  },
};
