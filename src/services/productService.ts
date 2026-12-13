import { Product } from '../types';
import { supabase, uploadStoreAsset } from '../lib/supabase';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function normalizeProduct(row: Product): Product {
  return {
    ...row,
    purchase_price: Number(row.purchase_price),
    selling_price: Number(row.selling_price),
    stock_qty: Number(row.stock_qty),
    min_stock: Number(row.min_stock),
  };
}

export const productService = {
  async list(search = '', category = 'ALL', statusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' = 'ALL'): Promise<Product[]> {
    let query = supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (statusFilter !== 'ALL') {
      query = query.eq('status', statusFilter);
    }
    if (category && category !== 'ALL') {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let rows = ((data || []) as Product[]).map(normalizeProduct);

    if (search.trim()) {
      const term = search.trim().toLowerCase();
      rows = rows.filter(
        (p) =>
          p.product_name.toLowerCase().includes(term) ||
          p.barcode.toLowerCase().includes(term) ||
          p.product_code.toLowerCase().includes(term) ||
          (p.category || '').toLowerCase().includes(term)
      );
    }

    return rows;
  },

  async findActiveByBarcode(barcode: string): Promise<Product | null> {
    const clean = barcode.trim();
    if (!clean) return null;

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('barcode', clean)
      .eq('status', 'ACTIVE')
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }
    return data ? normalizeProduct(data as Product) : null;
  },

  async generateUniqueBarcode(): Promise<string> {
    const { data, error } = await supabase.rpc('generate_unique_barcode');
    if (error) {
      throw new Error(error.message);
    }
    return String(data);
  },

  async uploadImage(file: File): Promise<string> {
    return await uploadStoreAsset(
      'products',
      file,
      ALLOWED_IMAGE_MIME_TYPES,
      'Only JPG, PNG, WEBP, or GIF images are allowed.'
    );
  },

  async create(input: {
    product_name: string;
    category: string;
    unit?: string;
    purchase_price: number;
    selling_price: number;
    opening_stock: number;
    min_stock: number;
    image_url?: string | null;
    barcode?: string;
  }): Promise<Product> {
    const name = input.product_name.trim();
    if (!name) throw new Error('Product name is required.');

    const { data, error } = await supabase.rpc('create_product', {
      p_product_name: name,
      p_category: input.category.trim() || 'General',
      p_unit: input.unit?.trim() || null,
      p_purchase_price: Number(Number(input.purchase_price || 0).toFixed(2)),
      p_selling_price: Number(Number(input.selling_price || 0).toFixed(2)),
      p_opening_stock: Number(Number(input.opening_stock || 0).toFixed(3)),
      p_min_stock: Number(Number(input.min_stock || 0).toFixed(3)),
      p_image_url: input.image_url || null,
      p_barcode: input.barcode?.trim() || null,
    });

    if (error) {
      throw new Error(error.message);
    }
    return normalizeProduct(data as Product);
  },

  async update(
    id: string,
    updates: {
      product_name: string;
      category: string | null;
      unit: string | null;
      purchase_price: number;
      selling_price: number;
      min_stock: number;
      image_url: string | null;
      status: 'ACTIVE' | 'INACTIVE';
      barcode?: string;
    }
  ): Promise<Product> {
    const payload: Record<string, unknown> = {
      product_name: updates.product_name.trim(),
      category: updates.category?.trim() || 'General',
      unit: updates.unit?.trim() || null,
      purchase_price: Number(Number(updates.purchase_price).toFixed(2)),
      selling_price: Number(Number(updates.selling_price).toFixed(2)),
      min_stock: Number(Number(updates.min_stock).toFixed(3)),
      image_url: updates.image_url || null,
      status: updates.status,
    };

    if (updates.barcode?.trim()) {
      payload.barcode = updates.barcode.trim();
    }

    const { data, error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error(`Barcode "${updates.barcode}" is already in use.`);
      }
      throw new Error(error.message);
    }

    return normalizeProduct(data as Product);
  },

  async setStatus(id: string, status: 'ACTIVE' | 'INACTIVE'): Promise<Product> {
    const { data, error } = await supabase
      .from('products')
      .update({ status })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return normalizeProduct(data as Product);
  },
};
