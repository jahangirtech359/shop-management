import { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Download, Printer } from 'lucide-react';
import { Product } from '../types';
import { formatCurrencyPrecise } from '../utils/format';
import { PrintPortal } from './PrintPortal';

interface BarcodeSvgProps {
  value: string;
  width?: number;
  height?: number;
}

export function BarcodeSvg({ value, width = 1.6, height = 42 }: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const cleanValue = value.trim();
    if (!svgRef.current || !cleanValue) return;
    try {
      JsBarcode(svgRef.current, cleanValue, {
        format: 'CODE128',
        width,
        height,
        displayValue: false,
        margin: 2,
        background: '#ffffff',
        lineColor: '#000000',
      });
    } catch {
      // Fallback safely if invalid characters
    }
  }, [value, width, height]);

  return (
    <svg
      ref={svgRef}
      shapeRendering="crispEdges"
      className="mx-auto block h-auto max-w-full"
    />
  );
}

interface BarcodePrintModalContentProps {
  shopName: string;
  currency: string;
  productName: string;
  sellingPrice: number;
  barcode: string;
}

type LabelSize = '50x25' | '64x34' | '80x40';

export function BarcodePrintPanel({
  shopName,
  currency,
  productName,
  sellingPrice,
  barcode,
}: BarcodePrintModalContentProps) {
  const [copies, setCopies] = useState<number>(1);
  const [labelSize, setLabelSize] = useState<LabelSize>('64x34');
  const [isPrinting, setIsPrinting] = useState(false);

  const handlePrint = () => {
    setIsPrinting(true);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
        setIsPrinting(false);
      }, 50);
    });
  };

  const sizeClass =
    labelSize === '50x25'
      ? 'w-[50mm] p-1.5 text-[10px]'
      : labelSize === '80x40'
        ? 'w-[80mm] p-3 text-xs'
        : 'w-[64mm] p-2 text-[11px]';

  const barcodeHeight = labelSize === '50x25' ? 30 : labelSize === '80x40' ? 48 : 38;
  const barcodeWidth = labelSize === '50x25' ? 1.3 : labelSize === '80x40' ? 1.8 : 1.5;

  const labelCount = Math.min(Math.max(1, copies), 60);

  const renderLabelCard = (key?: number) => (
    <div
      key={key}
      className={`barcode-label-card ${sizeClass} rounded-md border border-slate-300 bg-white text-center text-black shadow-sm print:rounded-none print:shadow-none`}
    >
      <p className="font-display text-[10px] font-bold tracking-wide text-[#0B2B4C] uppercase print:text-[9px] print:text-black">
        {shopName}
      </p>
      <p className="truncate font-semibold text-[#142B45] print:text-black">{productName}</p>
      <p className="font-mono-num text-xs font-bold text-[#0B2B4C] print:text-black">
        {formatCurrencyPrecise(sellingPrice, currency)}
      </p>
      <div className="my-1">
        <BarcodeSvg value={barcode} width={barcodeWidth} height={barcodeHeight} />
      </div>
      <p className="font-mono-num text-[10px] tracking-wider text-[#142B45] print:text-[9px] print:text-black">
        {barcode}
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="no-print grid grid-cols-1 gap-3 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-3.5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#142B45]">Label Copies</label>
          <input
            type="number"
            min={1}
            max={60}
            value={copies}
            onChange={(e) => setCopies(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
            className="w-full rounded-lg border border-[#DFE6EE] bg-white px-3 py-1.5 text-sm font-medium text-[#142B45]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#142B45]">Label Size</label>
          <select
            value={labelSize}
            onChange={(e) => setLabelSize(e.target.value as LabelSize)}
            className="w-full rounded-lg border border-[#DFE6EE] bg-white px-3 py-1.5 text-sm font-medium text-[#142B45]"
          >
            <option value="50x25">Compact (50 × 25 mm)</option>
            <option value="64x34">Standard (64 × 34 mm)</option>
            <option value="80x40">Wide (80 × 40 mm)</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handlePrint}
            disabled={isPrinting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0755B8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#06479C]"
          >
            <Printer className="h-4 w-4" />
            <span>{labelCount > 1 ? `Print ${labelCount} Labels` : 'Print Barcode'}</span>
          </button>
        </div>
      </div>

      {/* Single preview on screen */}
      <div className="no-print flex justify-center rounded-xl border border-dashed border-[#DFE6EE] bg-slate-50 p-6">
        {renderLabelCard()}
      </div>

      {/* Dedicated Print Root portaled directly to document.body */}
      <PrintPortal>
        <div className="barcode-label-sheet flex flex-wrap gap-3">
          {Array.from({ length: labelCount }).map((_, idx) => renderLabelCard(idx))}
        </div>
      </PrintPortal>
    </div>
  );
}

export type A4BarcodeScope = 'FILTERED' | 'ACTIVE' | 'ALL';

interface A4BarcodeSheetPanelProps {
  shopName: string;
  currency: string;
  products: Product[];
  scope: A4BarcodeScope;
  onScopeChange: (scope: A4BarcodeScope) => void;
  counts: {
    filtered: number;
    active: number;
    all: number;
  };
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  ctx.fillText(`${trimmed}...`, x, y);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function A4BarcodeSheetPanel({
  shopName,
  currency,
  products,
  scope,
  onScopeChange,
  counts,
}: A4BarcodeSheetPanelProps) {
  const [columns, setColumns] = useState<3 | 4>(3);
  const [copiesPerProduct, setCopiesPerProduct] = useState<number>(1);
  const [isPrinting, setIsPrinting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const safeCopies = Math.min(Math.max(1, copiesPerProduct), 10);

  const labels = useMemo(() => {
    const list: Product[] = [];
    for (const product of products) {
      for (let c = 0; c < safeCopies; c++) {
        list.push(product);
      }
    }
    return list;
  }, [products, safeCopies]);

  const handlePrintA4 = () => {
    if (!labels.length) return;
    setIsPrinting(true);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
        setIsPrinting(false);
      }, 60);
    });
  };

  const handleDownloadA4Png = async () => {
    if (!labels.length) return;
    setDownloading(true);
    try {
      // A4 at 150 DPI: 210mm x 297mm -> 1240 x 1754 px
      const pageWidth = 1240;
      const pageHeight = 1754;
      const margin = 48;
      const gap = 16;
      const rowsPerPage = columns === 3 ? 9 : 10;
      const labelsPerPage = columns * rowsPerPage;
      const cardW = (pageWidth - margin * 2 - gap * (columns - 1)) / columns;
      const cardH = (pageHeight - margin * 2 - gap * (rowsPerPage - 1)) / rowsPerPage;

      const totalPages = Math.ceil(labels.length / labelsPerPage);

      for (let page = 0; page < totalPages; page++) {
        const canvas = document.createElement('canvas');
        canvas.width = pageWidth;
        canvas.height = pageHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageWidth, pageHeight);

        const slice = labels.slice(page * labelsPerPage, (page + 1) * labelsPerPage);
        slice.forEach((product, index) => {
          const col = index % columns;
          const row = Math.floor(index / columns);
          const x = margin + col * (cardW + gap);
          const y = margin + row * (cardH + gap);
          const cx = x + cardW / 2;

          ctx.save();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(x, y, cardW, cardH);
          ctx.restore();

          ctx.fillStyle = '#0B2B4C';
          ctx.textAlign = 'center';
          ctx.font = 'bold 13px Inter, sans-serif';
          drawTruncatedText(ctx, shopName.toUpperCase(), cx, y + 22, cardW - 20);

          ctx.fillStyle = '#142B45';
          ctx.font = '600 14px Inter, sans-serif';
          drawTruncatedText(ctx, product.product_name, cx, y + 42, cardW - 20);

          ctx.fillStyle = '#0B2B4C';
          ctx.font = 'bold 15px monospace';
          ctx.fillText(formatCurrencyPrecise(product.selling_price, currency), cx, y + 62);

          const barcodeCanvas = document.createElement('canvas');
          try {
            JsBarcode(barcodeCanvas, product.barcode.trim(), {
              format: 'CODE128',
              width: columns === 3 ? 2 : 1.6,
              height: columns === 3 ? 52 : 44,
              displayValue: false,
              margin: 2,
              background: '#ffffff',
              lineColor: '#000000',
            });
            const maxBcW = cardW - 24;
            const scale = Math.min(1, maxBcW / barcodeCanvas.width);
            const drawW = barcodeCanvas.width * scale;
            const drawH = barcodeCanvas.height * scale;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(barcodeCanvas, cx - drawW / 2, y + 70, drawW, drawH);
          } catch {
            // Skip invalid barcode graphics safely
          }

          ctx.fillStyle = '#142B45';
          ctx.font = '13px monospace';
          drawTruncatedText(ctx, product.barcode, cx, y + cardH - 12, cardW - 16);
        });

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const suffix = totalPages > 1 ? `-page-${page + 1}` : '';
          downloadBlob(blob, `barcodes-a4${suffix}.png`);
        }
      }
    } finally {
      setDownloading(false);
    }
  };

  const renderA4Card = (product: Product, idx: number) => (
    <div
      key={`${product.id}-${idx}`}
      className="barcode-label-card rounded-md border border-dashed border-slate-400 bg-white p-2 text-center text-black print:rounded-none"
    >
      <p className="font-display truncate text-[9px] font-bold tracking-wide text-[#0B2B4C] uppercase print:text-black">
        {shopName}
      </p>
      <p className="truncate text-[11px] font-semibold text-[#142B45] print:text-black">
        {product.product_name}
      </p>
      <p className="font-mono-num text-xs font-bold text-[#0B2B4C] print:text-black">
        {formatCurrencyPrecise(product.selling_price, currency)}
      </p>
      <div className="my-1">
        <BarcodeSvg
          value={product.barcode}
          width={columns === 3 ? 1.4 : 1.15}
          height={columns === 3 ? 36 : 30}
        />
      </div>
      <p className="font-mono-num truncate text-[9px] tracking-wider text-[#142B45] print:text-black">
        {product.barcode}
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="no-print grid grid-cols-1 gap-3 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-3.5 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#142B45]">Products</label>
          <select
            value={scope}
            onChange={(e) => onScopeChange(e.target.value as A4BarcodeScope)}
            className="w-full rounded-lg border border-[#DFE6EE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#142B45]"
          >
            <option value="FILTERED">Filtered ({counts.filtered})</option>
            <option value="ACTIVE">Active Only ({counts.active})</option>
            <option value="ALL">All Products ({counts.all})</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#142B45]">A4 Columns</label>
          <select
            value={columns}
            onChange={(e) => setColumns(Number(e.target.value) === 4 ? 4 : 3)}
            className="w-full rounded-lg border border-[#DFE6EE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#142B45]"
          >
            <option value={3}>3 Columns (27 / A4)</option>
            <option value={4}>4 Columns (40 / A4)</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#142B45]">Copies Each</label>
          <input
            type="number"
            min={1}
            max={10}
            value={copiesPerProduct}
            onChange={(e) =>
              setCopiesPerProduct(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
            }
            className="w-full rounded-lg border border-[#DFE6EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#142B45]"
          />
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={handleDownloadA4Png}
            disabled={!labels.length || downloading}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#DFE6EE] bg-white px-3 py-2 text-xs font-semibold text-[#0B2B4C] hover:bg-slate-100 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading ? 'Saving...' : 'Download A4'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintA4}
            disabled={!labels.length || isPrinting}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0755B8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#06479C] disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print A4</span>
          </button>
        </div>
      </div>

      <div className="no-print flex items-center justify-between text-xs text-[#64748B]">
        <span>
          Showing <strong>{labels.length}</strong> barcode label{labels.length === 1 ? '' : 's'} formatted for A4 (210 × 297 mm)
        </span>
        <span>Tip: Use Print A4 → Save as PDF for multi-page PDF export</span>
      </div>

      {/* Scrollable A4 Preview on screen */}
      <div className="no-print max-h-[55vh] overflow-y-auto rounded-xl border border-dashed border-[#DFE6EE] bg-slate-100 p-4">
        {labels.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#64748B]">
            No products available in this selection.
          </p>
        ) : (
          <div
            className={`mx-auto grid max-w-[210mm] gap-2.5 rounded-lg bg-white p-4 shadow-sm ${
              columns === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'
            }`}
          >
            {labels.map((product, idx) => renderA4Card(product, idx))}
          </div>
        )}
      </div>

      {/* Dedicated A4 Print Root portaled directly to document.body */}
      <PrintPortal>
        <div
          className={`a4-barcode-sheet ${
            columns === 4 ? 'a4-barcode-sheet-4' : 'a4-barcode-sheet-3'
          }`}
        >
          {labels.map((product, idx) => renderA4Card(product, idx))}
        </div>
      </PrintPortal>
    </div>
  );
}
