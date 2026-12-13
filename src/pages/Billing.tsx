import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  CreditCard,
  Minus,
  Package,
  Plus,
  ReceiptText,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { CartItem, CompletedBillResult, PaymentMethod, Product } from '../types';
import { useAuth } from '../hooks/useAuth';
import { productService } from '../services/productService';
import { billingService } from '../services/billingService';
import { SearchBar } from '../components/SearchBar';
import { Modal } from '../components/Modal';
import { Receipt } from '../components/Receipt';
import { formatCurrencyPrecise } from '../utils/format';

interface BillingProps {
  refreshToken: number;
  onBillCompleted: () => void;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function Billing({ refreshToken, onBillCompleted }: BillingProps) {
  const { settings, notify } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paytmModalOpen, setPaytmModalOpen] = useState(false);
  const [paytmTxnId, setPaytmTxnId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(generateIdempotencyKey);
  const [completedBill, setCompletedBill] = useState<CompletedBillResult | null>(null);

  const barcodeInputRef = useRef<HTMLInputElement | null>(null);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const list = await productService.list('', 'ALL', 'ACTIVE');
      setProducts(list);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoadingProducts(false);
    }
  }, [notify]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts, refreshToken]);

  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products.slice(0, 24);
    return products
      .filter(
        (p) =>
          p.product_name.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.product_code.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [products, search]);

  const addProductToCart = useCallback(
    (product: Product, qtyToAdd = 1) => {
      if (product.status !== 'ACTIVE') {
        notify('error', `"${product.product_name}" is inactive.`);
        return;
      }
      if (Number(product.stock_qty) <= 0) {
        notify('error', `"${product.product_name}" is out of stock.`);
        return;
      }

      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          const nextQty = Number((existing.quantity + qtyToAdd).toFixed(3));
          if (nextQty > Number(product.stock_qty)) {
            notify('error', `Maximum available stock for "${product.product_name}" is ${product.stock_qty}.`);
            return prev;
          }
          return prev.map((item) =>
            item.product.id === product.id ? { ...item, product, quantity: nextQty } : item
          );
        }

        if (qtyToAdd > Number(product.stock_qty)) {
          notify('error', `Maximum available stock for "${product.product_name}" is ${product.stock_qty}.`);
          return prev;
        }
        return [...prev, { product, quantity: qtyToAdd }];
      });
    },
    [notify]
  );

  const handleBarcodeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code || scanning) return;

    setScanning(true);
    setScanFeedback(null);
    try {
      const found = await productService.findActiveByBarcode(code);
      if (!found) {
        setScanFeedback({ type: 'error', text: `No active product found for barcode "${code}".` });
        notify('error', `Invalid or inactive barcode: ${code}`);
      } else if (Number(found.stock_qty) <= 0) {
        setScanFeedback({ type: 'error', text: `"${found.product_name}" is out of stock.` });
      } else {
        addProductToCart(found, 1);
        setScanFeedback({
          type: 'success',
          text: `Added ${found.product_name} (${formatCurrencyPrecise(found.selling_price, settings.CURRENCY)})`,
        });
      }
    } catch (err: unknown) {
      setScanFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Barcode lookup failed.',
      });
    } finally {
      setBarcodeInput('');
      setScanning(false);
      barcodeInputRef.current?.focus();
    }
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const maxStock = Number(item.product.stock_qty);
        if (nextQty > maxStock) {
          notify('error', `Only ${maxStock} in stock for "${item.product.product_name}".`);
          return { ...item, quantity: maxStock };
        }
        return { ...item, quantity: Number(nextQty.toFixed(3)) };
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.product.selling_price) * Number(item.quantity),
        0
      ),
    [cart]
  );

  const numericDiscount = Math.min(Math.max(0, Number(discount) || 0), subtotal);
  const taxEnabled = settings.TAX_ENABLED?.toUpperCase() === 'TRUE';
  const taxRate = taxEnabled ? Math.max(0, Number(settings.TAX_RATE) || 0) : 0;
  const taxableAmount = Math.max(0, subtotal - numericDiscount);
  const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
  const grandTotal = Number((taxableAmount + taxAmount).toFixed(2));

  const submitSale = async (
    method: PaymentMethod,
    status: 'PAID' | 'PENDING' | 'FAILED',
    txnId?: string
  ) => {
    if (!cart.length) {
      notify('error', 'Add at least one product before completing the bill.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await billingService.completeSale({
        items: cart,
        discount: numericDiscount,
        paymentMethod: method,
        paymentStatus: status,
        transactionId: txnId,
        notes,
        idempotencyKey,
      });

      setPaytmModalOpen(false);
      setPaytmTxnId('');
      setCart([]);
      setDiscount('0');
      setNotes('');
      setScanFeedback(null);
      setIdempotencyKey(generateIdempotencyKey());
      setCompletedBill(result);
      await loadProducts();
      onBillCompleted();
      notify(
        status === 'FAILED' ? 'info' : 'success',
        `Bill ${result.sale.bill_no} saved (${result.sale.payment_status}).`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to complete bill.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteClick = () => {
    if (!cart.length) {
      notify('error', 'Shopping cart is empty.');
      return;
    }
    if (paymentMethod === 'PAYTM_POS') {
      setPaytmModalOpen(true);
    } else {
      submitSale('CASH', 'PAID');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left Section: Barcode Scanner, Product Search, Product Grid, Shopping Cart */}
      <div className="space-y-4 xl:col-span-8">
        {/* USB Barcode Scanner Input */}
        <div className="rounded-xl border border-[#DFE6EE] bg-white p-4 shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
          <form onSubmit={handleBarcodeScan} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Barcode className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#0755B8]" />
              <input
                ref={barcodeInputRef}
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Scan barcode with USB scanner or type barcode and press Enter..."
                className="font-mono-num w-full rounded-lg border-2 border-[#0755B8]/40 bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm font-medium text-[#0B2B4C] focus:border-[#0755B8] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={scanning || !barcodeInput.trim()}
              className="rounded-lg bg-[#0B2B4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082440] disabled:opacity-50 whitespace-nowrap"
            >
              {scanning ? 'Checking...' : 'Add Barcode'}
            </button>
          </form>

          {scanFeedback && (
            <div
              className={`mt-2.5 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                scanFeedback.type === 'success'
                  ? 'bg-[#E7F7EF] text-[#0B5D3B]'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {scanFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0FA968]" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              )}
              <span>{scanFeedback.text}</span>
            </div>
          )}
        </div>

        {/* Shopping Cart */}
        <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
          <div className="flex items-center justify-between bg-[#0B2B4C] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4" />
              <h2 className="text-sm font-bold">Shopping Cart ({cart.length} items)</h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-slate-300 hover:text-white"
              >
                Clear Cart
              </button>
            )}
          </div>

          {!cart.length ? (
            <div className="px-4 py-8 text-center text-sm text-[#64748B]">
              Scan a barcode above or click a product below to start billing.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DFE6EE] bg-[#F8FAFC] text-xs font-semibold text-[#142B45]">
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-3 py-2.5 text-right">Price</th>
                    <th className="px-3 py-2.5 text-center">Quantity</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                    <th className="px-3 py-2.5 text-center">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE6EE]">
                  {cart.map((item) => {
                    const lineTotal = Number(item.product.selling_price) * Number(item.quantity);
                    return (
                      <tr key={item.product.id}>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-[#0B2B4C]">{item.product.product_name}</p>
                          <p className="font-mono-num text-[11px] text-[#64748B]">
                            {item.product.barcode} · Stock: {item.product.stock_qty}
                          </p>
                        </td>
                        <td className="font-mono-num px-3 py-2.5 text-right text-[#142B45]">
                          {formatCurrencyPrecise(item.product.selling_price, settings.CURRENCY)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="mx-auto flex w-fit items-center gap-1 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-0.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, item.quantity - 1)}
                              className="rounded p-1 text-[#142B45] hover:bg-white"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              step="any"
                              min="0.001"
                              max={item.product.stock_qty}
                              value={item.quantity}
                              onChange={(e) =>
                                updateCartQty(item.product.id, Number(e.target.value) || 0)
                              }
                              className="font-mono-num w-14 bg-transparent text-center text-xs font-bold text-[#0B2B4C] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, item.quantity + 1)}
                              className="rounded p-1 text-[#142B45] hover:bg-white"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-right font-bold text-[#0B2B4C]">
                          {formatCurrencyPrecise(lineTotal, settings.CURRENCY)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Product Search & Quick Pick */}
        <div className="rounded-xl border border-[#DFE6EE] bg-white p-4 shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0B2B4C]">Product Catalog</h3>
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search by product name, code, or barcode..."
              className="w-full sm:w-72"
            />
          </div>

          {loadingProducts ? (
            <p className="py-6 text-center text-xs text-[#64748B]">Loading active inventory...</p>
          ) : !filteredProducts.length ? (
            <p className="py-6 text-center text-xs text-[#64748B]">
              No active products match your search.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {filteredProducts.map((p) => {
                const outOfStock = Number(p.stock_qty) <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addProductToCart(p, 1)}
                    className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition-colors ${
                      outOfStock
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                        : 'border-[#DFE6EE] bg-white hover:border-[#0755B8] hover:bg-blue-50/40'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded border border-[#DFE6EE] bg-[#F4F7FA]">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.product_name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="h-4 w-4 text-[#64748B]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#0B2B4C]">{p.product_name}</p>
                        <p className="font-mono-num truncate text-[10px] text-[#64748B]">
                          {p.barcode}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-[#DFE6EE] pt-1.5">
                      <span className="font-mono-num text-xs font-bold text-[#0755B8]">
                        {formatCurrencyPrecise(p.selling_price, settings.CURRENCY)}
                      </span>
                      <span
                        className={`font-mono-num text-[10px] font-semibold ${
                          outOfStock
                            ? 'text-red-600'
                            : Number(p.stock_qty) <= Number(p.min_stock)
                              ? 'text-amber-600'
                              : 'text-[#0FA968]'
                        }`}
                      >
                        {outOfStock ? 'Out' : `${p.stock_qty} left`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Section: Totals, Payment Method, Complete Bill */}
      <div className="xl:col-span-4">
        <div className="sticky top-4 overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.06)]">
          <div className="bg-[#0B2B4C] px-4 py-3 text-white">
            <h2 className="text-sm font-bold">Bill Summary</h2>
          </div>

          <div className="space-y-4 p-4">
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Subtotal</span>
                <span className="font-mono-num font-semibold text-[#0B2B4C]">
                  {formatCurrencyPrecise(subtotal, settings.CURRENCY)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="text-[#64748B]" htmlFor="bill-discount">
                  Discount ({settings.CURRENCY === 'INR' ? '₹' : settings.CURRENCY})
                </label>
                <input
                  id="bill-discount"
                  type="number"
                  min="0"
                  step="0.01"
                  max={subtotal}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="font-mono-num w-28 rounded-lg border border-[#DFE6EE] px-2.5 py-1.5 text-right text-sm font-semibold text-[#0B2B4C] focus:border-[#0755B8] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">
                  {settings.TAX_LABEL || 'Tax'} ({taxEnabled ? `${taxRate}%` : 'Disabled'})
                </span>
                <span className="font-mono-num font-semibold text-[#0B2B4C]">
                  {formatCurrencyPrecise(taxAmount, settings.CURRENCY)}
                </span>
              </div>

              <div className="flex items-center justify-between border-t border-[#DFE6EE] pt-3">
                <span className="text-base font-bold text-[#0B2B4C]">Grand Total</span>
                <span className="font-mono-num text-2xl font-extrabold text-[#0755B8]">
                  {formatCurrencyPrecise(grandTotal, settings.CURRENCY)}
                </span>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#142B45]">Payment Method</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                    paymentMethod === 'CASH'
                      ? 'border-[#0755B8] bg-[#0755B8] text-white'
                      : 'border-[#DFE6EE] bg-[#F4F7FA] text-[#142B45] hover:bg-slate-200/70'
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Cash</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('PAYTM_POS')}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                    paymentMethod === 'PAYTM_POS'
                      ? 'border-[#0755B8] bg-[#0755B8] text-white'
                      : 'border-[#DFE6EE] bg-[#F4F7FA] text-[#142B45] hover:bg-slate-200/70'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Paytm POS</span>
                </button>
              </div>
              {paymentMethod === 'PAYTM_POS' && (
                <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-snug text-[#0B2B4C]">
                  Manual POS Mode: Collect payment on your physical Paytm Smart POS terminal, then confirm the terminal result.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Bill Notes (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Customer note or reference..."
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-xs text-[#142B45] focus:border-[#0755B8] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleCompleteClick}
              disabled={!cart.length || submitting}
              className="w-full rounded-xl bg-[#0FA968] py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0D945B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? 'Processing Sale...'
                : paymentMethod === 'PAYTM_POS'
                  ? `Proceed to Paytm POS (${formatCurrencyPrecise(grandTotal, settings.CURRENCY)})`
                  : `Complete Cash Bill (${formatCurrencyPrecise(grandTotal, settings.CURRENCY)})`}
            </button>
          </div>
        </div>
      </div>

      {/* Manual Paytm Smart POS Confirmation Modal */}
      <Modal
        open={paytmModalOpen}
        onClose={() => !submitting && setPaytmModalOpen(false)}
        title="Paytm Smart POS — Manual Terminal Check"
        subtitle="Enter amount on physical terminal and record the terminal result"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DFE6EE] bg-[#F4F7FA] p-4 text-center">
            <p className="text-xs font-semibold text-[#64748B]">Amount to Charge on Paytm Terminal</p>
            <p className="font-mono-num mt-1 text-3xl font-extrabold text-[#0B2B4C]">
              {formatCurrencyPrecise(grandTotal, settings.CURRENCY)}
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#142B45]">
              Paytm Terminal Transaction / RRN ID
            </label>
            <input
              type="text"
              value={paytmTxnId}
              onChange={(e) => setPaytmTxnId(e.target.value)}
              placeholder="e.g. PTM42908172"
              className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitSale('PAYTM_POS', 'PAID', paytmTxnId)}
              className="w-full rounded-lg bg-[#0FA968] py-2.5 text-sm font-bold text-white hover:bg-[#0D945B] disabled:opacity-50"
            >
              Confirm Payment Received (Mark PAID)
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitSale('PAYTM_POS', 'PENDING', paytmTxnId)}
                className="rounded-lg border border-amber-300 bg-amber-50 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                Save as Pending
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitSale('PAYTM_POS', 'FAILED', paytmTxnId)}
                className="rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                Mark Payment Failed
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Thermal Receipt Print Modal */}
      <Modal
        open={Boolean(completedBill)}
        onClose={() => {
          setCompletedBill(null);
          barcodeInputRef.current?.focus();
        }}
        title={completedBill ? `Bill Completed — ${completedBill.sale.bill_no}` : 'Receipt'}
        subtitle="Ready for 58mm / 80mm thermal receipt printing"
        maxWidthClass="max-w-lg"
      >
        {completedBill && (
          <Receipt
            sale={completedBill.sale}
            items={completedBill.items}
            payment={completedBill.payment}
            settings={settings}
          />
        )}
      </Modal>
    </div>
  );
}
