export const DEFAULT_SETTINGS = {
  SHOP_NAME: 'KHAN STORE',
  SHOP_ADDRESS: 'Main Market Road, City Center',
  SHOP_PHONE: '+91 98765 43210',
  SHOP_LOGO_URL: '',
  CURRENCY: 'INR',
  TIME_ZONE: 'Asia/Kolkata',
  TAX_ENABLED: 'FALSE',
  TAX_RATE: '0',
  TAX_LABEL: 'GST',
  RECEIPT_WIDTH: 'BOTH_58_80',
  LOW_STOCK_DEFAULT: '5',
  PAYTM_MODE: 'MANUAL',
  BILL_PREFIX: 'KS',
  RECEIPT_FOOTER: 'Thank you for shopping with KHAN STORE!',
};

export function formatCurrency(amount: number | string | null | undefined, currency = 'INR'): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : `${currency} `;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCurrencyPrecise(amount: number | string | null | undefined, currency = 'INR'): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0.00';
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : `${currency} `;
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | Date, timeZone = 'Asia/Kolkata'): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatFullDateTime(iso: string | Date, timeZone = 'Asia/Kolkata'): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatHeaderDate(date = new Date(), timeZone = 'Asia/Kolkata'): string {
  return date.toLocaleDateString('en-IN', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatPaymentMethod(method: string): string {
  if (method === 'PAYTM_POS') return 'Paytm POS';
  if (method === 'CASH') return 'Cash';
  return method;
}

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const escape = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
