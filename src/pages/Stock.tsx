import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  PackageX,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { MovementType, Product, Purchase, StockMovement } from '../types';
import { useAuth } from '../hooks/useAuth';
import { productService } from '../services/productService';
import { stockService } from '../services/stockService';
import { StatCard } from '../components/StatCard';
import { SearchBar } from '../components/SearchBar';
import { DataTable, ColumnDef } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { formatCurrency, formatCurrencyPrecise, formatDateTime } from '../utils/format';

interface StockProps {
  refreshToken: number;
  onChanged: () => void;
}

export function Stock({ refreshToken, onChanged }: StockProps) {
  const { settings, isAdmin, notify } = useAuth();
  const [tab, setTab] = useState<'inventory' | 'purchases' | 'history'>('inventory');
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT'>('ALL');
  const [purchaseFilter, setPurchaseFilter] = useState('ALL');
  const [historyProductFilter, setHistoryProductFilter] = useState('ALL');

  // Stock Adjustment Modal
  const [adjustModalProduct, setAdjustModalProduct] = useState<Product | null>(null);
  const [adjustType, setAdjustType] =
    useState<Extract<MovementType, 'OPENING' | 'STOCK_IN' | 'STOCK_OUT'>>('STOCK_IN');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustRemarks, setAdjustRemarks] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  // Add Purchase Modal
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseNo, setPurchaseNo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [supplierName, setSupplierName] = useState('');
  const [purchaseNotes, setPurchaseNotes] = useState('');
  const [receiveImmediately, setReceiveImmediately] = useState(true);
  const [purchaseItems, setPurchaseItems] = useState<
    Array<{ productId: string; quantity: string; unitCost: string }>
  >([]);
  const [savingPurchase, setSavingPurchase] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prodList, purchList, movList] = await Promise.all([
        productService.list(),
        stockService.listPurchases(),
        stockService.listMovements(undefined, 200),
      ]);
      setProducts(prodList);
      setPurchases(purchList);
      setMovements(movList);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load stock data.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshToken]);

  const totalItems = products.length;
  const outOfStockCount = products.filter((p) => Number(p.stock_qty) <= 0).length;
  const lowStockCount = products.filter(
    (p) => Number(p.stock_qty) > 0 && Number(p.stock_qty) <= Number(p.min_stock)
  ).length;
  const totalStockValue = products.reduce(
    (sum, p) => sum + Number(p.stock_qty) * Number(p.purchase_price),
    0
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'OUT' && Number(p.stock_qty) > 0) return false;
      if (stockFilter === 'LOW' && Number(p.stock_qty) > Number(p.min_stock)) return false;
      if (!q) return true;
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.product_code.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter]);

  const filteredPurchases = useMemo(() => {
    if (purchaseFilter === 'ALL') return purchases;
    return purchases.filter((p) => p.status === purchaseFilter);
  }, [purchases, purchaseFilter]);

  const filteredMovements = useMemo(() => {
    if (historyProductFilter === 'ALL') return movements;
    return movements.filter((m) => m.product_id === historyProductFilter);
  }, [movements, historyProductFilter]);

  const openAdjustModal = (
    product: Product,
    defaultType: Extract<MovementType, 'OPENING' | 'STOCK_IN' | 'STOCK_OUT'> = 'STOCK_IN'
  ) => {
    setAdjustModalProduct(product);
    setAdjustType(defaultType);
    setAdjustQty('');
    setAdjustRemarks('');
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalProduct) return;
    const qty = Number(adjustQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      notify('error', 'Enter a valid quantity greater than zero.');
      return;
    }

    setAdjusting(true);
    try {
      await stockService.adjustStock({
        productId: adjustModalProduct.id,
        movementType: adjustType,
        quantity: qty,
        remarks: adjustRemarks,
      });
      notify('success', `Stock updated for "${adjustModalProduct.product_name}".`);
      setAdjustModalProduct(null);
      await loadAll();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Stock adjustment failed.');
    } finally {
      setAdjusting(false);
    }
  };

  const openNewPurchaseModal = () => {
    const firstProd = products[0];
    setPurchaseNo(`PUR-${Date.now().toString().slice(-6)}`);
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setSupplierName('');
    setPurchaseNotes('');
    setReceiveImmediately(true);
    setPurchaseItems(
      firstProd
        ? [
            {
              productId: firstProd.id,
              quantity: '10',
              unitCost: String(firstProd.purchase_price),
            },
          ]
        : []
    );
    setPurchaseModalOpen(true);
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      notify('error', 'Supplier name is required.');
      return;
    }
    const validItems = purchaseItems.filter(
      (i) => i.productId && Number(i.quantity) > 0 && Number(i.unitCost) >= 0
    );
    if (!validItems.length) {
      notify('error', 'Add at least one valid product row.');
      return;
    }

    setSavingPurchase(true);
    try {
      await stockService.createPurchase({
        purchaseNo,
        purchaseDate: new Date(`${purchaseDate}T12:00:00`).toISOString(),
        supplierName,
        notes: purchaseNotes,
        receiveImmediately,
        items: validItems.map((i) => ({
          productId: i.productId,
          quantity: Number(i.quantity),
          unitCost: Number(i.unitCost),
        })),
      });
      notify(
        'success',
        receiveImmediately
          ? `Purchase ${purchaseNo} received and stock updated.`
          : `Purchase order ${purchaseNo} saved.`
      );
      setPurchaseModalOpen(false);
      await loadAll();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to save purchase.');
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleReceivePurchase = async (purchase: Purchase) => {
    try {
      await stockService.receivePurchase(purchase.id);
      notify('success', `Purchase ${purchase.purchase_no} marked RECEIVED and stock added.`);
      await loadAll();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to receive purchase.');
    }
  };

  const inventoryColumns: ColumnDef<Product>[] = [
    {
      key: 'product_name',
      header: 'Product Name',
      render: (p) => (
        <div>
          <p className="font-semibold text-[#0B2B4C]">{p.product_name}</p>
          <p className="text-[11px] text-[#64748B]">{p.category || 'General'}</p>
        </div>
      ),
    },
    {
      key: 'barcode',
      header: 'Barcode',
      render: (p) => <span className="font-mono-num text-xs">{p.barcode}</span>,
    },
    {
      key: 'stock_qty',
      header: 'Current Quantity',
      align: 'right',
      render: (p) => (
        <span className="font-mono-num font-bold text-[#0B2B4C]">{Number(p.stock_qty)}</span>
      ),
    },
    {
      key: 'min_stock',
      header: 'Minimum Quantity',
      align: 'right',
      render: (p) => <span className="font-mono-num text-xs text-[#64748B]">{Number(p.min_stock)}</span>,
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (p) => <span className="text-xs text-[#64748B]">{p.unit || 'pcs'}</span>,
    },
    {
      key: 'status',
      header: 'Stock Status',
      render: (p) => {
        const qty = Number(p.stock_qty);
        const min = Number(p.min_stock);
        if (qty <= 0) {
          return <span className="text-xs font-bold text-red-600">OUT OF STOCK</span>;
        }
        if (qty <= min) {
          return <span className="text-xs font-bold text-amber-600">LOW STOCK</span>;
        }
        return <span className="text-xs font-bold text-[#0FA968]">IN STOCK</span>;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) =>
        isAdmin ? (
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => openAdjustModal(p, 'STOCK_IN')}
              className="inline-flex items-center gap-1 rounded-md border border-[#DFE6EE] bg-white px-2.5 py-1 text-xs font-semibold text-[#0FA968] hover:bg-[#E7F7EF]"
            >
              <ArrowUpCircle className="h-3.5 w-3.5" />
              <span>In</span>
            </button>
            <button
              type="button"
              onClick={() => openAdjustModal(p, 'STOCK_OUT')}
              className="inline-flex items-center gap-1 rounded-md border border-[#DFE6EE] bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              <ArrowDownCircle className="h-3.5 w-3.5" />
              <span>Out</span>
            </button>
          </div>
        ) : (
          <span className="text-xs text-[#64748B]">Admin only</span>
        ),
    },
  ];

  const purchaseColumns: ColumnDef<Purchase>[] = [
    {
      key: 'purchase_no',
      header: 'Purchase No',
      render: (p) => <span className="font-mono-num font-bold text-[#0B2B4C]">{p.purchase_no}</span>,
    },
    {
      key: 'purchase_date',
      header: 'Date',
      render: (p) => <span className="text-xs">{formatDateTime(p.purchase_date, settings.TIME_ZONE)}</span>,
    },
    {
      key: 'supplier_name',
      header: 'Supplier',
      render: (p) => <span className="font-medium text-[#142B45]">{p.supplier_name}</span>,
    },
    {
      key: 'items',
      header: 'Items',
      render: (p) => (
        <span className="font-mono-num text-xs text-[#64748B]">
          {p.purchase_items?.length || 0} item(s)
        </span>
      ),
    },
    {
      key: 'total_cost',
      header: 'Total Cost',
      align: 'right',
      render: (p) => (
        <span className="font-mono-num font-bold text-[#0B2B4C]">
          {formatCurrencyPrecise(p.total_cost, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <span
          className={`text-xs font-bold ${
            p.status === 'RECEIVED'
              ? 'text-[#0FA968]'
              : p.status === 'PENDING'
                ? 'text-[#0755B8]'
                : 'text-[#64748B]'
          }`}
        >
          {p.status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) =>
        isAdmin && p.status === 'PENDING' ? (
          <button
            type="button"
            onClick={() => handleReceivePurchase(p)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0FA968] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0D945B]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Mark Received</span>
          </button>
        ) : (
          <span className="text-xs text-[#64748B]">{p.status === 'RECEIVED' ? 'Stock Added' : '-'}</span>
        ),
    },
  ];

  const movementColumns: ColumnDef<StockMovement>[] = [
    {
      key: 'date',
      header: 'Date & Time',
      render: (m) => (
        <span className="whitespace-nowrap text-xs">
          {formatDateTime(m.movement_date, settings.TIME_ZONE)}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (m) => (
        <div>
          <p className="font-semibold text-[#0B2B4C]">{m.products?.product_name || 'Product'}</p>
          <p className="font-mono-num text-[11px] text-[#64748B]">{m.products?.barcode || '-'}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Movement Type',
      render: (m) => <span className="text-xs font-bold text-[#0B2B4C]">{m.movement_type}</span>,
    },
    {
      key: 'in',
      header: 'In',
      align: 'right',
      render: (m) => (
        <span className="font-mono-num font-semibold text-[#0FA968]">
          {Number(m.quantity_in) > 0 ? `+${Number(m.quantity_in)}` : '-'}
        </span>
      ),
    },
    {
      key: 'out',
      header: 'Out',
      align: 'right',
      render: (m) => (
        <span className="font-mono-num font-semibold text-red-600">
          {Number(m.quantity_out) > 0 ? `-${Number(m.quantity_out)}` : '-'}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Balance After',
      align: 'right',
      render: (m) => (
        <span className="font-mono-num font-bold text-[#0B2B4C]">{Number(m.balance_after)}</span>
      ),
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: (m) => <span className="text-xs text-[#64748B]">{m.remarks || '-'}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 4 Stock KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Stock Items"
          value={String(totalItems)}
          icon={<Boxes className="h-6 w-6" />}
          iconBgClass="bg-[#0B66E4]"
          barColorClass="bg-[#0B66E4]"
        />
        <StatCard
          title="Low Stock"
          value={String(lowStockCount)}
          icon={<AlertTriangle className="h-6 w-6" />}
          iconBgClass="bg-[#F59E0B]"
          barColorClass="bg-[#F59E0B]"
        />
        <StatCard
          title="Out of Stock"
          value={String(outOfStockCount)}
          icon={<PackageX className="h-6 w-6" />}
          iconBgClass="bg-red-600"
          barColorClass="bg-red-600"
        />
        <StatCard
          title="Total Stock Value"
          value={formatCurrency(totalStockValue, settings.CURRENCY)}
          icon={<IndianRupee className="h-6 w-6" />}
          iconBgClass="bg-[#0FA968]"
          barColorClass="bg-[#0FA968]"
        />
      </div>

      {/* Tabs & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-[#DFE6EE] bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('inventory')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'inventory' ? 'bg-[#0B2B4C] text-white' : 'text-[#64748B] hover:text-[#0B2B4C]'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>Stock Levels</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('purchases')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'purchases' ? 'bg-[#0B2B4C] text-white' : 'text-[#64748B] hover:text-[#0B2B4C]'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Purchases</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'history' ? 'bg-[#0B2B4C] text-white' : 'text-[#64748B] hover:text-[#0B2B4C]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Stock History</span>
          </button>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openNewPurchaseModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0755B8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#06479C]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Purchase</span>
          </button>
        )}
      </div>

      {/* Tab Content */}
      <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        {tab === 'inventory' && (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Filter by product name or barcode..."
                className="w-full sm:w-72"
              />
              <div className="flex items-center gap-1 rounded-lg border border-[#DFE6EE] bg-white p-1">
                {(['ALL', 'LOW', 'OUT'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStockFilter(f)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold ${
                      stockFilter === f ? 'bg-[#0755B8] text-white' : 'text-[#64748B]'
                    }`}
                  >
                    {f === 'ALL' ? 'All Items' : f === 'LOW' ? 'Low Stock Alerts' : 'Out of Stock'}
                  </button>
                ))}
              </div>
            </div>
            <DataTable
              columns={inventoryColumns}
              rows={filteredProducts}
              rowKey={(p) => p.id}
              loading={loading}
              emptyTitle="No matching stock items"
              emptyDescription="Try clearing your search or low-stock filter."
            />
          </>
        )}

        {tab === 'purchases' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center gap-1 rounded-lg border border-[#DFE6EE] bg-white p-1">
                {['ALL', 'PENDING', 'RECEIVED', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPurchaseFilter(st)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold ${
                      purchaseFilter === st ? 'bg-[#0755B8] text-white' : 'text-[#64748B]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <DataTable
              columns={purchaseColumns}
              rows={filteredPurchases}
              rowKey={(p) => p.id}
              loading={loading}
              emptyTitle="No purchase orders recorded"
              emptyDescription="Record a supplier purchase to restock products and track unit costs."
              emptyAction={
                isAdmin ? (
                  <button
                    type="button"
                    onClick={openNewPurchaseModal}
                    className="rounded-lg bg-[#0755B8] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Add First Purchase
                  </button>
                ) : undefined
              }
            />
          </>
        )}

        {tab === 'history' && (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
              <select
                value={historyProductFilter}
                onChange={(e) => setHistoryProductFilter(e.target.value)}
                className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold text-[#142B45]"
              >
                <option value="ALL">All Products</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.product_name} ({p.barcode})
                  </option>
                ))}
              </select>
            </div>
            <DataTable
              columns={movementColumns}
              rows={filteredMovements}
              rowKey={(m) => m.id}
              loading={loading}
              emptyTitle="No stock movements yet"
              emptyDescription="Every opening stock, purchase, sale, return, and adjustment creates an audit entry here."
            />
          </>
        )}
      </div>

      {/* Atomic Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustModalProduct)}
        onClose={() => !adjusting && setAdjustModalProduct(null)}
        title={adjustModalProduct ? `Adjust Stock — ${adjustModalProduct.product_name}` : 'Adjust Stock'}
        subtitle="Creates an immutable stock movement record inside a PostgreSQL transaction"
        maxWidthClass="max-w-md"
      >
        {adjustModalProduct && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-3 text-xs">
              Current Stock:{' '}
              <strong className="font-mono-num text-[#0B2B4C]">
                {adjustModalProduct.stock_qty} {adjustModalProduct.unit || 'pcs'}
              </strong>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Adjustment Type
              </label>
              <select
                value={adjustType}
                onChange={(e) =>
                  setAdjustType(
                    e.target.value as Extract<MovementType, 'OPENING' | 'STOCK_IN' | 'STOCK_OUT'>
                  )
                }
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm font-medium text-[#142B45]"
              >
                <option value="STOCK_IN">Stock In (Add Inventory)</option>
                <option value="STOCK_OUT">Stock Out (Damage / Shrinkage)</option>
                <option value="OPENING">Opening Stock Addition</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Quantity *</label>
              <input
                type="number"
                required
                min="0.001"
                step="0.001"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Remarks</label>
              <input
                type="text"
                value={adjustRemarks}
                onChange={(e) => setAdjustRemarks(e.target.value)}
                placeholder="Reason for stock adjustment..."
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustModalProduct(null)}
                className="rounded-lg border border-[#DFE6EE] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjusting}
                className="rounded-lg bg-[#0755B8] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {adjusting ? 'Updating...' : 'Save Adjustment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Purchase Modal */}
      <Modal
        open={purchaseModalOpen}
        onClose={() => !savingPurchase && setPurchaseModalOpen(false)}
        title="Add Supplier Purchase"
        subtitle="Record inventory purchase and optionally receive stock immediately"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Purchase No *</label>
              <input
                type="text"
                required
                value={purchaseNo}
                onChange={(e) => setPurchaseNo(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Purchase Date *</label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Supplier Name *</label>
              <input
                type="text"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Wholesale distributor..."
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#DFE6EE] bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B2B4C]">Purchase Items</span>
              <button
                type="button"
                onClick={() => {
                  const first = products[0];
                  if (first) {
                    setPurchaseItems((prev) => [
                      ...prev,
                      { productId: first.id, quantity: '1', unitCost: String(first.purchase_price) },
                    ]);
                  }
                }}
                className="inline-flex items-center gap-1 rounded bg-[#0755B8] px-2.5 py-1 text-xs font-semibold text-white"
              >
                <Plus className="h-3 w-3" />
                <span>Add Row</span>
              </button>
            </div>

            {purchaseItems.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 items-center gap-2">
                <select
                  value={row.productId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const found = products.find((p) => p.id === pid);
                    setPurchaseItems((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              productId: pid,
                              unitCost: found ? String(found.purchase_price) : item.unitCost,
                            }
                          : item
                      )
                    );
                  }}
                  className="col-span-5 rounded-lg border border-[#DFE6EE] bg-white px-2.5 py-1.5 text-xs"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.product_name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  placeholder="Qty"
                  value={row.quantity}
                  onChange={(e) =>
                    setPurchaseItems((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, quantity: e.target.value } : it))
                    )
                  }
                  className="font-mono-num col-span-3 rounded-lg border border-[#DFE6EE] bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Unit Cost"
                  value={row.unitCost}
                  onChange={(e) =>
                    setPurchaseItems((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, unitCost: e.target.value } : it))
                    )
                  }
                  className="font-mono-num col-span-3 rounded-lg border border-[#DFE6EE] bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPurchaseItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 flex justify-center text-red-500 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#0B2B4C]">
              <input
                type="checkbox"
                checked={receiveImmediately}
                onChange={(e) => setReceiveImmediately(e.target.checked)}
              />
              <span>Mark RECEIVED immediately & increment product stock</span>
            </label>

            <p className="font-mono-num text-sm font-bold text-[#0B2B4C]">
              Total:{' '}
              {formatCurrencyPrecise(
                purchaseItems.reduce(
                  (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitCost) || 0),
                  0
                ),
                settings.CURRENCY
              )}
            </p>
          </div>

          <input
            type="text"
            value={purchaseNotes}
            onChange={(e) => setPurchaseNotes(e.target.value)}
            placeholder="Supplier invoice number or notes..."
            className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-xs"
          />

          <div className="flex justify-end gap-2 border-t border-[#DFE6EE] pt-3">
            <button
              type="button"
              onClick={() => setPurchaseModalOpen(false)}
              className="rounded-lg border border-[#DFE6EE] px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPurchase}
              className="rounded-lg bg-[#0755B8] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {savingPurchase ? 'Saving...' : 'Save Purchase'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
