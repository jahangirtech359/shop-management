import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Barcode,
  Edit3,
  Eye,
  Package,
  Plus,
  Power,
  Printer,
  Upload,
} from 'lucide-react';
import { Product } from '../types';
import { useAuth } from '../hooks/useAuth';
import { productService } from '../services/productService';
import { SearchBar } from '../components/SearchBar';
import { DataTable, ColumnDef } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { BarcodePrintPanel, BarcodeSvg, A4BarcodeSheetPanel, A4BarcodeScope } from '../components/BarcodePreview';
import { formatCurrencyPrecise } from '../utils/format';

interface ProductsProps {
  refreshToken: number;
  openAddSignal: number;
  onChanged: () => void;
}

interface ProductFormState {
  product_name: string;
  category: string;
  unit_qty: string;
  unit: string;
  purchase_price: string;
  selling_price: string;
  opening_stock: string;
  min_stock: string;
  image_url: string;
  barcode: string;
  allowBarcodeEdit: boolean;
  status: 'ACTIVE' | 'INACTIVE';
}

const COMMON_UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pack', 'box', 'dozen', 'bottle', 'bag'];

function parseUnitValue(rawUnit: string | null): { unit_qty: string; unit: string } {
  const trimmed = (rawUnit || '').trim();
  if (!trimmed) return { unit_qty: '', unit: '' };
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  if (match) {
    return { unit_qty: match[1], unit: match[2].trim() };
  }
  return { unit_qty: '', unit: trimmed };
}

function formatUnitValue(unitQty: string, unit: string): string {
  const q = unitQty.trim();
  const u = unit.trim();
  if (q && u) return `${q} ${u}`;
  return u || q;
}

const EMPTY_FORM: ProductFormState = {
  product_name: '',
  category: '',
  unit_qty: '',
  unit: '',
  purchase_price: '',
  selling_price: '',
  opening_stock: '0',
  min_stock: '5',
  image_url: '',
  barcode: '',
  allowBarcodeEdit: false,
  status: 'ACTIVE',
};

export function Products({ refreshToken, openAddSignal, onChanged }: ProductsProps) {
  const { settings, isAdmin, notify } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);

  const [printProduct, setPrintProduct] = useState<Product | null>(null);
  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [allBarcodesOpen, setAllBarcodesOpen] = useState(false);
  const [a4Scope, setA4Scope] = useState<A4BarcodeScope>('FILTERED');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await productService.list();
      setProducts(list);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts, refreshToken]);

  useEffect(() => {
    if (openAddSignal > 0 && isAdmin) {
      setEditingProduct(null);
      setForm({
        ...EMPTY_FORM,
        min_stock: settings.LOW_STOCK_DEFAULT || '5',
      });
      setFormOpen(true);
    }
  }, [openAddSignal, isAdmin, settings.LOW_STOCK_DEFAULT]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.product_code.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  const totalCount = products.length;
  const activeCount = products.filter((p) => p.status === 'ACTIVE').length;
  const lowStockCount = products.filter(
    (p) => p.status === 'ACTIVE' && Number(p.stock_qty) <= Number(p.min_stock)
  ).length;

  const a4Products = useMemo(() => {
    if (a4Scope === 'ACTIVE') return products.filter((p) => p.status === 'ACTIVE');
    if (a4Scope === 'ALL') return products;
    return filteredProducts;
  }, [a4Scope, products, filteredProducts]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      min_stock: settings.LOW_STOCK_DEFAULT || '5',
    });
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    const parsedUnit = parseUnitValue(product.unit);
    setEditingProduct(product);
    setForm({
      product_name: product.product_name,
      category: product.category || '',
      unit_qty: parsedUnit.unit_qty,
      unit: parsedUnit.unit,
      purchase_price: String(product.purchase_price),
      selling_price: String(product.selling_price),
      opening_stock: String(product.stock_qty),
      min_stock: String(product.min_stock),
      image_url: product.image_url || '',
      barcode: product.barcode,
      allowBarcodeEdit: false,
      status: product.status,
    });
    setFormOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const publicUrl = await productService.uploadImage(file);
      setForm((prev) => ({ ...prev, image_url: publicUrl }));
      notify('success', 'Product image added.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.product_name.trim()) {
      notify('error', 'Product name is required.');
      return;
    }

    setSaving(true);
    const combinedUnit = formatUnitValue(form.unit_qty, form.unit);
    try {
      let saved: Product;
      if (editingProduct) {
        saved = await productService.update(editingProduct.id, {
          product_name: form.product_name,
          category: form.category || null,
          unit: combinedUnit || null,
          purchase_price: Number(form.purchase_price) || 0,
          selling_price: Number(form.selling_price) || 0,
          min_stock: Number(form.min_stock) || 0,
          image_url: form.image_url || null,
          status: form.status,
          barcode: form.allowBarcodeEdit ? form.barcode : undefined,
        });
        notify('success', `Updated "${saved.product_name}".`);
        setFormOpen(false);
      } else {
        saved = await productService.create({
          product_name: form.product_name,
          category: form.category,
          unit: combinedUnit || undefined,
          purchase_price: Number(form.purchase_price) || 0,
          selling_price: Number(form.selling_price) || 0,
          opening_stock: Number(form.opening_stock) || 0,
          min_stock: Number(form.min_stock) || 0,
          image_url: form.image_url || null,
        });
        notify('success', `Product "${saved.product_name}" saved with barcode ${saved.barcode}.`);
        setFormOpen(false);
        // Automatically open Code 128 barcode preview & print dialog
        setPrintProduct(saved);
      }

      await loadProducts();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (product: Product) => {
    const next = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await productService.setStatus(product.id, next);
      notify('success', `"${product.product_name}" marked ${next}.`);
      await loadProducts();
      onChanged();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const columns: ColumnDef<Product>[] = [
    {
      key: 'image',
      header: 'Image',
      render: (p) => (
        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-[#DFE6EE] bg-[#F4F7FA]">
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
      ),
    },
    {
      key: 'product_code',
      header: 'Product ID',
      render: (p) => <span className="font-mono-num text-xs font-semibold text-[#0B2B4C]">{p.product_code}</span>,
    },
    {
      key: 'barcode',
      header: 'Barcode',
      render: (p) => <span className="font-mono-num text-xs text-[#142B45]">{p.barcode}</span>,
    },
    {
      key: 'product_name',
      header: 'Product Name',
      render: (p) => (
        <div>
          <p className="font-semibold text-[#0B2B4C]">{p.product_name}</p>
          {p.unit && <p className="text-[11px] text-[#64748B]">Unit: {p.unit}</p>}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (p) => <span className="text-xs text-[#64748B]">{p.category || '-'}</span>,
    },
    {
      key: 'purchase_price',
      header: 'Purchase Price',
      align: 'right',
      render: (p) => (
        <span className="font-mono-num text-xs text-[#64748B]">
          {formatCurrencyPrecise(p.purchase_price, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'selling_price',
      header: 'Selling Price',
      align: 'right',
      render: (p) => (
        <span className="font-mono-num font-bold text-[#0B2B4C]">
          {formatCurrencyPrecise(p.selling_price, settings.CURRENCY)}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      render: (p) => {
        const low = Number(p.stock_qty) <= Number(p.min_stock);
        return (
          <span
            className={`font-mono-num font-bold ${
              Number(p.stock_qty) <= 0
                ? 'text-red-600'
                : low
                  ? 'text-amber-600'
                  : 'text-[#0FA968]'
            }`}
          >
            {Number(p.stock_qty)}
            {p.unit ? <span className="ml-1 text-[11px] font-medium text-[#64748B]">({p.unit})</span> : null}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <span
          className={`text-xs font-bold ${
            p.status === 'ACTIVE' ? 'text-[#0FA968]' : 'text-[#64748B]'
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
      render: (p) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setViewProduct(p)}
            title="View details"
            className="rounded-md border border-[#DFE6EE] p-1.5 text-[#142B45] hover:bg-[#F4F7FA]"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPrintProduct(p)}
            title="Preview & Print Barcode"
            className="rounded-md border border-[#DFE6EE] p-1.5 text-[#0755B8] hover:bg-blue-50"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => openEditModal(p)}
                title="Edit product"
                className="rounded-md border border-[#DFE6EE] p-1.5 text-[#0B2B4C] hover:bg-[#F4F7FA]"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleStatus(p)}
                title={p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                className="rounded-md border border-[#DFE6EE] p-1.5 text-[#64748B] hover:bg-slate-100"
              >
                <Power className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DFE6EE] bg-white p-4 shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <h1 className="font-display text-lg font-bold text-[#0B2B4C]">Products</h1>
            <p className="text-xs text-[#64748B]">Catalog, Code 128 barcode generation & labels</p>
          </div>
          <div className="flex items-center gap-5 border-l border-[#DFE6EE] pl-5 text-xs">
            <div>
              <span className="block text-[#64748B]">Total Products</span>
              <span className="font-mono-num text-base font-bold text-[#0B2B4C]">{totalCount}</span>
            </div>
            <div>
              <span className="block text-[#64748B]">Active Products</span>
              <span className="font-mono-num text-base font-bold text-[#0FA968]">{activeCount}</span>
            </div>
            <div>
              <span className="block text-[#64748B]">Low Stock</span>
              <span className="font-mono-num text-base font-bold text-amber-600">{lowStockCount}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setA4Scope('FILTERED');
              setAllBarcodesOpen(true);
            }}
            disabled={products.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] px-4 py-2.5 text-sm font-semibold text-[#0B2B4C] hover:bg-slate-200 disabled:opacity-50"
          >
            <Printer className="h-4 w-4 text-[#0755B8]" />
            <span>All Barcodes (A4)</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0755B8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06479C]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Table */}
      <div className="overflow-hidden rounded-xl border border-[#DFE6EE] bg-white shadow-[0_2px_8px_rgba(11,43,76,0.04)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#DFE6EE] bg-[#F8FAFC] p-3.5">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by name, barcode, or product ID..."
            className="w-full sm:w-72"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold text-[#142B45]"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
            className="rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold text-[#142B45]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={filteredProducts}
          rowKey={(p) => p.id}
          loading={loading}
          emptyTitle="No products found"
          emptyDescription="Add your first product to generate a Code 128 barcode and start billing."
          emptyAction={
            isAdmin ? (
              <button
                type="button"
                onClick={openAddModal}
                className="rounded-lg bg-[#0755B8] px-4 py-2 text-xs font-semibold text-white"
              >
                Add First Product
              </button>
            ) : undefined
          }
        />
      </div>

      {/* Add / Edit Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingProduct ? `Edit Product — ${editingProduct.product_code}` : 'Add New Product'}
        subtitle={
          editingProduct
            ? 'Update product pricing and metadata'
            : 'Automatically generates a unique Code 128 barcode on save'
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={form.product_name}
                onChange={(e) => setForm((f) => ({ ...f, product_name: e.target.value }))}
                placeholder="e.g. Parle-G Gold Biscuits 100g"
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="e.g. Snacks & Biscuits"
                className="w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Quantity in Unit &amp; Unit
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={form.unit_qty}
                  onChange={(e) => setForm((f) => ({ ...f, unit_qty: e.target.value }))}
                  placeholder="How many (e.g. 500, 12)"
                  className="font-mono-num w-1/2 rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
                />
                <input
                  type="text"
                  list="product-unit-options"
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                  placeholder="pcs, kg, g, L..."
                  className="w-1/2 rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
                />
                <datalist id="product-unit-options">
                  {COMMON_UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Purchase Price *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.purchase_price}
                onChange={(e) => setForm((f) => ({ ...f, purchase_price: e.target.value }))}
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Selling Price *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.selling_price}
                onChange={(e) => setForm((f) => ({ ...f, selling_price: e.target.value }))}
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
              />
            </div>

            {!editingProduct && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                  Opening Stock Quantity ({form.unit.trim() || 'units'})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={form.opening_stock}
                  onChange={(e) => setForm((f) => ({ ...f, opening_stock: e.target.value }))}
                  placeholder="How many in stock"
                  className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Minimum Stock Alert
              </label>
              <input
                type="number"
                min="0"
                step="0.001"
                value={form.min_stock}
                onChange={(e) => setForm((f) => ({ ...f, min_stock: e.target.value }))}
                className="font-mono-num w-full rounded-lg border border-[#DFE6EE] px-3 py-2 text-sm text-[#142B45] focus:border-[#0755B8] focus:outline-none"
              />
            </div>

            {editingProduct && (
              <div className="sm:col-span-2 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#0B2B4C]">
                      Existing Barcode: <span className="font-mono-num">{editingProduct.barcode}</span>
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Barcodes remain locked on edit unless explicitly requested.
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#0755B8]">
                    <input
                      type="checkbox"
                      checked={form.allowBarcodeEdit}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, allowBarcodeEdit: e.target.checked }))
                      }
                    />
                    <span>Change Barcode</span>
                  </label>
                </div>
                {form.allowBarcodeEdit && (
                  <input
                    type="text"
                    value={form.barcode}
                    onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                    className="font-mono-num mt-2 w-full rounded-lg border border-[#DFE6EE] bg-white px-3 py-1.5 text-sm"
                  />
                )}
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#142B45]">
                Product Image
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-[#DFE6EE] bg-[#F4F7FA]">
                  {form.image_url ? (
                    <img
                      src={form.image_url}
                      alt="Product preview"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-6 w-6 text-[#64748B]" />
                  )}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DFE6EE] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B2B4C] hover:bg-[#F4F7FA]">
                  <Upload className="h-4 w-4 text-[#0755B8]" />
                  <span>{uploadingImg ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageUpload}
                    disabled={uploadingImg}
                    className="hidden"
                  />
                </label>

                {form.image_url && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, image_url: '' }))}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#DFE6EE] pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-[#DFE6EE] px-4 py-2 text-sm font-semibold text-[#142B45]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImg}
              className="rounded-lg bg-[#0755B8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#06479C] disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingProduct ? 'Update Product' : 'Save & Generate Barcode'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Details Modal */}
      <Modal
        open={Boolean(viewProduct)}
        onClose={() => setViewProduct(null)}
        title={viewProduct ? viewProduct.product_name : 'Product Details'}
        subtitle={viewProduct ? `${viewProduct.product_code} · ${viewProduct.category || 'Uncategorized'}` : ''}
        maxWidthClass="max-w-lg"
      >
        {viewProduct && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DFE6EE] bg-[#F4F7FA]">
                {viewProduct.image_url ? (
                  <img
                    src={viewProduct.image_url}
                    alt={viewProduct.product_name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-8 w-8 text-[#64748B]" />
                )}
              </div>
              <div className="space-y-1 text-sm">
                <p className="font-bold text-[#0B2B4C]">{viewProduct.product_name}</p>
                <p className="text-xs text-[#64748B]">
                  Purchase: {formatCurrencyPrecise(viewProduct.purchase_price, settings.CURRENCY)} · Selling:{' '}
                  <strong className="text-[#0B2B4C]">
                    {formatCurrencyPrecise(viewProduct.selling_price, settings.CURRENCY)}
                  </strong>
                </p>
                <p className="text-xs text-[#64748B]">
                  Current Stock: <strong>{viewProduct.stock_qty}</strong> (Min: {viewProduct.min_stock})
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#DFE6EE] bg-white p-4 text-center">
              <BarcodeSvg value={viewProduct.barcode} width={1.8} height={50} />
              <p className="font-mono-num mt-1 text-xs font-semibold tracking-widest text-[#0B2B4C]">
                {viewProduct.barcode}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewProduct;
                  setViewProduct(null);
                  setPrintProduct(target);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0755B8] px-4 py-2 text-xs font-semibold text-white"
              >
                <Barcode className="h-4 w-4" />
                <span>Print Barcode Labels</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Code 128 Barcode Print Modal */}
      <Modal
        open={Boolean(printProduct)}
        onClose={() => setPrintProduct(null)}
        title={printProduct ? `Print Barcode — ${printProduct.product_name}` : 'Print Barcode'}
        subtitle="Code 128 label preview and batch label sheet printing"
        maxWidthClass="max-w-xl"
      >
        {printProduct && (
          <BarcodePrintPanel
            shopName={settings.SHOP_NAME || 'KHAN STORE'}
            currency={settings.CURRENCY}
            productName={printProduct.product_name}
            sellingPrice={Number(printProduct.selling_price)}
            barcode={printProduct.barcode}
          />
        )}
      </Modal>

      {/* A4 All-Products Barcode Print / Download Modal */}
      <Modal
        open={allBarcodesOpen}
        onClose={() => setAllBarcodesOpen(false)}
        title="All Product Barcodes — A4 Sheet"
        subtitle="Print or download all Code 128 barcode labels formatted for A4 paper (210 × 297 mm)"
        maxWidthClass="max-w-4xl"
      >
        <A4BarcodeSheetPanel
          shopName={settings.SHOP_NAME || 'KHAN STORE'}
          currency={settings.CURRENCY}
          products={a4Products}
          scope={a4Scope}
          onScopeChange={setA4Scope}
          counts={{
            filtered: filteredProducts.length,
            active: activeCount,
            all: totalCount,
          }}
        />
      </Modal>
    </div>
  );
}
