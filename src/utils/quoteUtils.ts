import {
  Quote,
  QuoteDiscountType,
  QuoteLineItem,
  QuoteStatus,
  QuoteVatRate,
  Job,
  PaymentMethod,
} from '../types';

export const QUOTE_STATUS_META: Record<
  QuoteStatus,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  draft: {
    label: 'Bozza',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
  },
  sent: {
    label: 'Inviato',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  accepted: {
    label: 'Accettato',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  rejected: {
    label: 'Rifiutato',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
  expired: {
    label: 'Scaduto',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
};

export const QUOTE_STATUS_ORDER: QuoteStatus[] = [
  'draft',
  'sent',
  'accepted',
  'rejected',
  'expired',
];

export const PAYMENT_METHOD_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Bonifico bancario', label: 'Bonifico bancario' },
  { value: 'Contanti', label: 'Contanti' },
  { value: 'POS / Carta', label: 'POS / Carta' },
  { value: 'Assegno', label: 'Assegno' },
  { value: 'RiBa 30/60 gg', label: 'RiBa 30/60 gg' },
];

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

export function calculateLineItemTotal(item: Pick<QuoteLineItem, 'pricingMode' | 'quantity' | 'unitPrice'>): number {
  const unitPrice = Number(item.unitPrice) || 0;
  if (item.pricingMode === 'per_sqm' || item.pricingMode === 'unit_price') {
    const qty = Number(item.quantity) || 0;
    return roundMoney(Math.max(0, qty) * Math.max(0, unitPrice));
  }
  return roundMoney(Math.max(0, unitPrice));
}

export function calculateQuoteTotals(
  items: QuoteLineItem[],
  discountType: QuoteDiscountType,
  discountValue: number,
  vatRate: QuoteVatRate
) {
  const normalizedItems = items.map((item) => ({
    ...item,
    total: calculateLineItemTotal(item),
  }));

  const subtotal = roundMoney(normalizedItems.reduce((sum, item) => sum + item.total, 0));
  const safeDiscountVal = Math.max(0, Number(discountValue) || 0);

  let discountAmount = 0;
  if (discountType === 'percent' && safeDiscountVal > 0) {
    const clampedPct = Math.min(100, safeDiscountVal);
    discountAmount = roundMoney((subtotal * clampedPct) / 100);
  } else if (discountType === 'amount' && safeDiscountVal > 0) {
    discountAmount = roundMoney(Math.min(subtotal, safeDiscountVal));
  }

  const taxableAmount = roundMoney(Math.max(0, subtotal - discountAmount));
  const vatAmount = vatRate > 0 ? roundMoney((taxableAmount * vatRate) / 100) : 0;
  const totalAmount = roundMoney(taxableAmount + vatAmount);

  return {
    items: normalizedItems,
    subtotal,
    discountAmount,
    taxableAmount,
    vatAmount,
    totalAmount,
  };
}

export function formatCurrencyIT(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDateIT(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

export function generateNextQuoteNumber(existingQuotes: Quote[], dateISO?: string): string {
  const year = (dateISO || new Date().toISOString().split('T')[0]).slice(0, 4);
  const prefix = `PREV-${year}-`;
  let maxSeq = 0;

  existingQuotes.forEach((q) => {
    if (!q.number) return;
    if (q.number.startsWith(prefix)) {
      const seqStr = q.number.slice(prefix.length);
      const parsed = parseInt(seqStr, 10);
      if (!isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  });

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function mapClientPaymentMethodToLabel(method?: PaymentMethod): string {
  switch (method) {
    case 'bonifico':
      return 'Bonifico bancario';
    case 'contanti':
      return 'Contanti';
    case 'pos_carta':
      return 'POS / Carta';
    case 'assegno':
      return 'Assegno';
    case 'riba_30_60':
      return 'RiBa 30/60 gg';
    default:
      return '';
  }
}

export function mapQuotePaymentToJobMethod(label?: string): PaymentMethod {
  const lower = (label || '').toLowerCase();
  if (lower.includes('bonifico')) return 'bonifico';
  if (lower.includes('pos') || lower.includes('carta')) return 'pos_carta';
  if (lower.includes('assegno')) return 'assegno';
  if (lower.includes('riba')) return 'riba_30_60';
  return 'contanti';
}

export function buildJobPrefillFromQuote(quote: Quote): Partial<Job> {
  const itemLines = quote.items
    .filter((i) => i.description.trim().length > 0)
    .map((item) => {
      if (item.pricingMode === 'per_sqm') {
        return `- ${item.description.trim()} (${item.quantity || 0} mq × € ${formatCurrencyIT(item.unitPrice)}/mq = € ${formatCurrencyIT(item.total)})`;
      }
      if (item.pricingMode === 'unit_price') {
        return `- ${item.description.trim()} (${item.quantity || 0} × € ${formatCurrencyIT(item.unitPrice)} = € ${formatCurrencyIT(item.total)})`;
      }
      return `- ${item.description.trim()} (A corpo: € ${formatCurrencyIT(item.total)})`;
    });

  const title = quote.subject?.trim() || `Intervento da ${quote.number}`;
  const description = itemLines.join('\n');

  return {
    clientId: quote.clientId || '',
    clientName: quote.clientName,
    clientAddress: quote.clientAddress || '',
    title,
    description,
    price: quote.totalAmount,
    paymentMethod: mapQuotePaymentToJobMethod(quote.paymentMethod),
    paymentStatus: 'unpaid',
    notes: quote.notes ? `${quote.notes}\n(Rif. ${quote.number})` : `Rif. ${quote.number}`,
    status: 'scheduled',
  };
}
