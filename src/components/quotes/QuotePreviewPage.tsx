import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  FileDown,
  CalendarPlus,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { Quote } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  formatCurrencyIT,
  formatDateIT,
  QUOTE_STATUS_META,
} from '../../utils/quoteUtils';
import { generateQuotePdf } from '../../utils/quotePdfGenerator';

interface QuotePreviewPageProps {
  quote: Quote;
  onBack: () => void;
  onEdit: () => void;
  onConvertToJob?: () => void;
}

export const QuotePreviewPage: React.FC<QuotePreviewPageProps> = ({
  quote,
  onBack,
  onEdit,
  onConvertToJob,
}) => {
  const { companyProfile, jobs } = useApp();
  const [downloading, setDownloading] = useState(false);

  const statusMeta = QUOTE_STATUS_META[quote.status] || QUOTE_STATUS_META.draft;
  const linkedJob = quote.convertedJobId
    ? jobs.find((j) => j.id === quote.convertedJobId)
    : undefined;

  const printableItems = quote.items.filter(
    (item) => item.description.trim().length > 0 || item.total > 0
  );

  const footerLine1 = [companyProfile.companyName.trim(), companyProfile.address.trim()]
    .filter(Boolean)
    .join(' · ');
  const footerLine2 = [
    companyProfile.vatOrTaxCode.trim() ? `P.IVA / C.F.: ${companyProfile.vatOrTaxCode.trim()}` : '',
    companyProfile.phone.trim() ? `Tel: ${companyProfile.phone.trim()}` : '',
    companyProfile.email.trim(),
  ]
    .filter(Boolean)
    .join(' · ');
  const footerLine3 = [
    companyProfile.pec.trim() ? `PEC: ${companyProfile.pec.trim()}` : '',
    companyProfile.iban.trim() ? `IBAN: ${companyProfile.iban.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const footerLines = [footerLine1, footerLine2, footerLine3].filter(Boolean);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await generateQuotePdf(quote, companyProfile);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-[5px] text-xs">
      {/* Top Action Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] flex items-center justify-between gap-[5px] shadow-xs">
        <div className="flex items-center gap-[5px] min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-[5px] rounded-[6px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            title="Torna indietro"
            aria-label="Torna indietro"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
            {quote.number}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-[5px] border text-[10px] font-bold uppercase tracking-wider shrink-0 ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="flex items-center gap-[5px] shrink-0">
          {quote.status === 'accepted' && onConvertToJob && (
            <button
              type="button"
              onClick={onConvertToJob}
              className="px-2 py-1.5 rounded-[6px] bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-[5px] transition-colors cursor-pointer"
              title={linkedJob ? 'Nuovo Intervento' : 'Crea Intervento'}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {linkedJob ? 'Nuovo Intervento' : 'Crea Intervento'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onEdit}
            className="px-2.5 py-1.5 rounded-[6px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center gap-[5px] transition-colors cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Modifica</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="px-2.5 py-1.5 rounded-[6px] bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-[5px] transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{downloading ? 'PDF...' : 'Salva in PDF'}</span>
            <span className="sm:hidden">{downloading ? '...' : 'PDF'}</span>
          </button>
        </div>
      </div>

      {/* Linked Job Badge (if converted) */}
      {linkedJob && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-[7px] p-[5px] flex items-center gap-[5px] text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>Intervento collegato: {formatDateIT(linkedJob.date)}</span>
        </div>
      )}

      {/* Read-only Document Preview Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] sm:p-3 shadow-xs space-y-[5px] sm:space-y-2.5">
        {/* Document Header: Logo + Preventivo Metadata */}
        <div className="flex items-start justify-between gap-[5px] pb-[5px] border-b border-slate-200 dark:border-slate-800">
          <img
            src="/RAMOVIA_Logo_long.svg"
            alt="RAMOVIA"
            className="h-9 sm:h-11 w-auto object-contain shrink-0"
          />

          <div className="text-right space-y-0.5 min-w-0">
            <div className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
              Preventivo
            </div>
            <div className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
              N. {quote.number}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Data: {formatDateIT(quote.date)}
              {quote.validUntil ? ` · Val.: ${formatDateIT(quote.validUntil)}` : ''}
            </div>
          </div>
        </div>

        {/* Client & Subject Boxes */}
        <div className={`grid gap-[5px] ${quote.subject?.trim() ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
          <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Spett.le
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              {quote.clientName}
            </div>
            {quote.cantiereName && quote.cantiereName !== quote.clientName && (
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Cantiere: {quote.cantiereName}
              </div>
            )}
            {quote.clientAddress && (
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                {quote.clientAddress}
              </div>
            )}
            {quote.clientVatOrTaxCode && (
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                P.IVA / C.F.: {quote.clientVatOrTaxCode}
              </div>
            )}
            {(quote.clientPhone || quote.clientEmail) && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {[
                  quote.clientPhone ? `Tel: ${quote.clientPhone}` : '',
                  quote.clientEmail || '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>

          {quote.subject?.trim() && (
            <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-0.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Oggetto
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                {quote.subject.trim()}
              </div>
            </div>
          )}
        </div>

        {/* Line Items Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-[6px] overflow-hidden">
          <div className="bg-emerald-800 text-white px-[5px] py-1.5 grid grid-cols-12 gap-[5px] text-[10px] font-bold uppercase tracking-wider">
            <div className="col-span-6 sm:col-span-6">Descrizione</div>
            <div className="col-span-2 sm:col-span-2 text-right">Qtà / Mod.</div>
            <div className="col-span-2 sm:col-span-2 text-right">Unit.</div>
            <div className="col-span-2 sm:col-span-2 text-right">Importo</div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {printableItems.map((item, idx) => {
              const modeLabel =
                item.pricingMode === 'per_sqm'
                  ? `${Number(item.quantity || 0).toLocaleString('it-IT')} mq`
                  : item.pricingMode === 'unit_price'
                    ? `× ${Number(item.quantity || 0).toLocaleString('it-IT')}`
                    : 'A corpo';

              const unitLabel =
                item.pricingMode === 'per_sqm'
                  ? `€ ${formatCurrencyIT(item.unitPrice)}/mq`
                  : item.pricingMode === 'unit_price'
                    ? `€ ${formatCurrencyIT(item.unitPrice)}`
                    : '—';

              return (
                <div
                  key={item.id}
                  className={`px-[5px] py-1.5 grid grid-cols-12 gap-[5px] items-start text-[11px] sm:text-xs ${
                    idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/30' : ''
                  }`}
                >
                  <div className="col-span-6 sm:col-span-6 text-slate-900 dark:text-slate-100 font-medium whitespace-pre-wrap break-words">
                    {item.description.trim() || '—'}
                  </div>
                  <div className="col-span-2 sm:col-span-2 text-right font-mono tabular-nums text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                    {modeLabel}
                  </div>
                  <div className="col-span-2 sm:col-span-2 text-right font-mono tabular-nums text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                    {unitLabel}
                  </div>
                  <div className="col-span-2 sm:col-span-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    € {formatCurrencyIT(item.total)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Info & Totals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[5px]">
          {/* Optional Payment Method & Notes */}
          <div className="space-y-[5px]">
            {quote.paymentMethod?.trim() && (
              <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-0.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Modalità di pagamento
                </div>
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  {quote.paymentMethod.trim()}
                </div>
              </div>
            )}

            {quote.notes?.trim() && (
              <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-0.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Note
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {quote.notes.trim()}
                </div>
              </div>
            )}
          </div>

          {/* Totals Box */}
          <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1 sm:ml-auto sm:w-full">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Imponibile</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                € {formatCurrencyIT(quote.subtotal)}
              </span>
            </div>

            {quote.discountAmount > 0 && (
              <>
                <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                  <span>
                    Sconto{quote.discountType === 'percent' ? ` (${quote.discountValue}%)` : ''}
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    - € {formatCurrencyIT(quote.discountAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span>Imponibile scontato</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    € {formatCurrencyIT(quote.taxableAmount)}
                  </span>
                </div>
              </>
            )}

            {quote.vatRate > 0 && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>IVA ({quote.vatRate}%)</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  € {formatCurrencyIT(quote.vatAmount)}
                </span>
              </div>
            )}

            <div className="mt-1 p-[5px] rounded-[5px] bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/40 dark:border-emerald-700 flex items-center justify-between text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
              <span>TOTALE</span>
              <span className="font-mono tabular-nums">
                € {formatCurrencyIT(quote.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Optional Acceptance Signature Box */}
        {quote.includeSignatureBox && (
          <div className="p-[5px] rounded-[6px] border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Accettazione preventivo
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
              <div>
                <div className="border-b border-slate-300 dark:border-slate-700 h-5" />
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Data</div>
              </div>
              <div>
                <div className="border-b border-slate-300 dark:border-slate-700 h-5" />
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Firma del cliente per accettazione
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Company Footer (Bottom-Left) */}
        {footerLines.length > 0 && (
          <div className="pt-[5px] border-t border-slate-200 dark:border-slate-800 space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            {footerLines.map((line, idx) => (
              <div
                key={idx}
                className={idx === 0 ? 'font-bold text-slate-700 dark:text-slate-300' : ''}
              >
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
