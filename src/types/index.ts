export type UserRole = 'ADMIN' | 'CASHIER';

export type PageKey =
  | 'dashboard'
  | 'billing'
  | 'products'
  | 'stock'
  | 'sales'
  | 'payments'
  | 'reports'
  | 'settings';

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  product_code: string;
  barcode: string;
  product_name: string;
  category: string | null;
  unit: string | null;
  purchase_price: number;
  selling_price: number;
  stock_qty: number;
  min_stock: number;
  image_url: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  created_at: string;
  updated_at: string;
}

export type PaymentMethod = 'CASH' | 'PAYTM_POS';
export type SalePaymentStatus = 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
export type PaymentRecordStatus = 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';

export interface Sale {
  id: string;
  bill_no: string;
  bill_date: string;
  subtotal: number;
  discount: number;
  tax_amount: number;
  grand_total: number;
  payment_status: SalePaymentStatus;
  payment_method: PaymentMethod;
  cashier_id: string | null;
  idempotency_key: string | null;
  notes: string | null;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  product_name: string;
  barcode: string | null;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  discount: number;
  tax_amount: number;
  line_total: number;
  created_at: string;
}

export interface Payment {
  id: string;
  payment_code?: string;
  sale_id: string;
  payment_date: string;
  payment_method: PaymentMethod;
  amount: number;
  transaction_id: string | null;
  payment_status: PaymentRecordStatus;
  verified_by: string | null;
  payment_type: 'SALE' | 'REFUND';
  notes: string | null;
  created_at: string;
  sales?: {
    bill_no: string;
    bill_date: string;
    grand_total: number;
  } | null;
}

export type MovementType =
  | 'OPENING'
  | 'PURCHASE'
  | 'SALE'
  | 'RETURN'
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'ADJUSTMENT';

export interface StockMovement {
  id: string;
  product_id: string;
  movement_date: string;
  movement_type: MovementType;
  reference_id: string | null;
  quantity_in: number;
  quantity_out: number;
  balance_after: number;
  remarks: string | null;
  created_at: string;
  products?: {
    product_name: string;
    barcode: string;
    unit: string | null;
  } | null;
}

export interface Purchase {
  id: string;
  purchase_no: string;
  purchase_date: string;
  supplier_name: string;
  total_cost: number;
  status: 'PENDING' | 'RECEIVED' | 'CANCELLED';
  notes: string | null;
  received_at?: string | null;
  created_at: string;
  purchase_items?: PurchaseItem[];
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  created_at: string;
  products?: {
    product_name: string;
    barcode: string;
    unit: string | null;
  } | null;
}

export interface Expense {
  id: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  notes: string | null;
  created_at: string;
}

export interface ReturnRecord {
  id: string;
  return_no?: string;
  sale_id: string;
  return_date: string;
  refund_amount: number;
  refund_method: PaymentMethod;
  status: 'COMPLETED' | 'CANCELLED';
  notes: string | null;
  created_at: string;
  return_items?: ReturnItem[];
}

export interface ReturnItem {
  id: string;
  return_id: string;
  product_id: string;
  quantity: number;
  refund_unit_price: number;
  restock: boolean;
  condition: string;
  created_at: string;
  products?: {
    product_name: string;
    barcode: string;
  } | null;
}

export interface ShopSettingsMap {
  SHOP_NAME: string;
  SHOP_ADDRESS: string;
  SHOP_PHONE: string;
  SHOP_LOGO_URL: string;
  CURRENCY: string;
  TIME_ZONE: string;
  TAX_ENABLED: string;
  TAX_RATE: string;
  TAX_LABEL: string;
  RECEIPT_WIDTH: string;
  LOW_STOCK_DEFAULT: string;
  PAYTM_MODE: string;
  BILL_PREFIX: string;
  RECEIPT_FOOTER: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CompletedBillResult {
  sale: Sale;
  items: SaleItem[];
  payment: Payment;
  duplicate?: boolean;
}
