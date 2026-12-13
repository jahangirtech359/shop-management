import { useState } from 'react';
import { Printer } from 'lucide-react';
import { Payment, Sale, SaleItem, ShopSettingsMap } from '../types';
import { formatCurrencyPrecise, formatFullDateTime, formatPaymentMethod } from '../utils/format';
import { PrintPortal } from './PrintPortal';

interface ReceiptProps {
  sale: Sale;
  items: SaleItem[];
  payment?: Payment | null;
  settings: ShopSettingsMap;
  isReprint?: boolean;
}

export function Receipt({ sale, items, payment, settings, isReprint = false }: ReceiptProps) {
  const defaultWidth = settings.RECEIPT_WIDTH === '58MM' ? '58' : '80';
  const [paperWidth, setPaperWidth] = useState<'58' | '80'>(defaultWidth);

  const handlePrint = () => {
    window.print();
  };

  const receiptContent = (
    <div
      className={`bg-white p-4 font-mono text-black shadow-sm print:shadow-none ${
        paperWidth === '58' ? 'receipt-paper-58 w-[58mm] text-[11px]' : 'receipt-paper-80 w-[80mm] text-xs'
      }`}
    >
      <div className="border-b border-dashed border-slate-400 pb-2 text-center">
        {settings.SHOP_LOGO_URL && (
          <img
            src={settings.SHOP_LOGO_URL}
            alt={settings.SHOP_NAME}
            referrerPolicy="no-referrer"
            className="mx-auto mb-1.5 h-10 w-10 object-contain"
          />
        )}
        <h3 className="text-sm font-bold uppercase tracking-wide">{settings.SHOP_NAME}</h3>
        {settings.SHOP_ADDRESS && <p className="text-[10px] leading-tight">{settings.SHOP_ADDRESS}</p>}
        {settings.SHOP_PHONE && <p className="text-[10px]">Tel: {settings.SHOP_PHONE}</p>}
        {isReprint && <p className="mt-1 text-[10px] font-bold uppercase">[ Duplicate Reprint ]</p>}
      </div>

      <div className="space-y-0.5 border-b border-dashed border-slate-400 py-2 text-[10px]">
        <div className="flex justify-between">
          <span>Bill No:</span>
          <span className="font-bold">{sale.bill_no}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{formatFullDateTime(sale.bill_date, settings.TIME_ZONE)}</span>
        </div>
        <div className="flex justify-between">
          <span>Payment:</span>
          <span>
            {formatPaymentMethod(sale.payment_method)} ({sale.payment_status})
          </span>
        </div>
        {payment?.transaction_id && (
          <div className="flex justify-between">
            <span>Txn ID:</span>
            <span>{payment.transaction_id}</span>
          </div>
        )}
      </div>

      <table className="w-full border-b border-dashed border-slate-400 py-2 text-[10px]">
        <thead>
          <tr className="border-b border-dashed border-slate-300 text-left">
            <th className="py-1">Item</th>
            <th className="py-1 text-right">Qty</th>
            <th className="py-1 text-right">Rate</th>
            <th className="py-1 text-right">Amt</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="align-top">
              <td className="py-1 pr-1">{item.product_name}</td>
              <td className="py-1 text-right tabular-nums">{Number(item.quantity)}</td>
              <td className="py-1 text-right tabular-nums">{Number(item.unit_price).toFixed(2)}</td>
              <td className="py-1 text-right font-semibold tabular-nums">
                {Number(item.line_total).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-1 border-b border-dashed border-slate-400 py-2 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatCurrencyPrecise(sale.subtotal, settings.CURRENCY)}</span>
        </div>
        {Number(sale.discount) > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span className="tabular-nums">-{formatCurrencyPrecise(sale.discount, settings.CURRENCY)}</span>
          </div>
        )}
        {Number(sale.tax_amount) > 0 && (
          <div className="flex justify-between">
            <span>{settings.TAX_LABEL || 'Tax'}</span>
            <span className="tabular-nums">{formatCurrencyPrecise(sale.tax_amount, settings.CURRENCY)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-300 pt-1 text-xs font-bold">
          <span>GRAND TOTAL</span>
          <span className="tabular-nums">{formatCurrencyPrecise(sale.grand_total, settings.CURRENCY)}</span>
        </div>
      </div>

      <div className="pt-2 text-center text-[10px]">
        <p className="font-medium">{settings.RECEIPT_FOOTER || 'Thank you for shopping with us!'}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DFE6EE] bg-[#F4F7FA] p-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#142B45]">Thermal Width:</span>
          {(settings.RECEIPT_WIDTH === 'BOTH_58_80' || settings.RECEIPT_WIDTH === '58MM') && (
            <button
              type="button"
              onClick={() => setPaperWidth('58')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                paperWidth === '58'
                  ? 'bg-[#0B2B4C] text-white'
                  : 'border border-[#DFE6EE] bg-white text-[#142B45]'
              }`}
            >
              58mm
            </button>
          )}
          {(settings.RECEIPT_WIDTH === 'BOTH_58_80' || settings.RECEIPT_WIDTH === '80MM') && (
            <button
              type="button"
              onClick={() => setPaperWidth('80')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                paperWidth === '80'
                  ? 'bg-[#0B2B4C] text-white'
                  : 'border border-[#DFE6EE] bg-white text-[#142B45]'
              }`}
            >
              80mm
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0755B8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#06479C]"
        >
          <Printer className="h-4 w-4" />
          <span>{isReprint ? 'Reprint Receipt' : 'Print Receipt'}</span>
        </button>
      </div>

      {/* Receipt Preview on screen */}
      <div className="no-print flex justify-center bg-slate-100 p-4">{receiptContent}</div>

      {/* Dedicated Print Root portaled directly to document.body */}
      <PrintPortal>{receiptContent}</PrintPortal>
    </div>
  );
}
