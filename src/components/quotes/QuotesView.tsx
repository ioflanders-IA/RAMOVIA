import React, { useMemo, useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Building2,
  FileDown,
  Edit2,
  Copy,
  Trash2,
  CalendarPlus,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Quote, QuoteStatus } from '../../types';
import {
  buildJobPrefillFromQuote,
  formatCurrencyIT,
  formatDateIT,
  generateNextQuoteNumber,
  QUOTE_STATUS_META,
  QUOTE_STATUS_ORDER,
} from '../../utils/quoteUtils';
import { generateQuotePdf } from '../../utils/quotePdfGenerator';
import { getClientColor } from '../../utils/clientColors';
import { QuoteEditorPage } from './QuoteEditorPage';
import { QuotePreviewPage } from './QuotePreviewPage';
import { CompanyProfileModal } from './CompanyProfileModal';
import { JobModal } from '../jobs/JobModal';

export const QuotesView: React.FC = () => {
  const {
    quotes,
    clients,
    jobs,
    companyProfile,
    addQuote,
    updateQuote,
    deleteQuote,
    addJob,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | QuoteStatus>('all');

  const [isCreatingQuote, setIsCreatingQuote] = useState<boolean>(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [viewingQuoteId, setViewingQuoteId] = useState<string | null>(null);
  const [showCompanyModal, setShowCompanyModal] = useState<boolean>(false);
  const [quoteToDelete, setQuoteToDelete] = useState<Quote | null>(null);
  const [convertingQuote, setConvertingQuote] = useState<Quote | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const viewingQuote = useMemo(
    () => (viewingQuoteId ? quotes.find((q) => q.id === viewingQuoteId) || null : null),
    [quotes, viewingQuoteId]
  );

  const clientMap = useMemo(() => {
    const map = new Map<string, (typeof clients)[number]>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  const jobMap = useMemo(() => {
    const map = new Map<string, (typeof jobs)[number]>();
    jobs.forEach((j) => map.set(j.id, j));
    return map;
  }, [jobs]);

  const stats = useMemo(() => {
    let pendingCount = 0;
    let acceptedCount = 0;
    let acceptedValue = 0;
    let totalValue = 0;

    quotes.forEach((q) => {
      totalValue += q.totalAmount || 0;
      if (q.status === 'draft' || q.status === 'sent') {
        pendingCount += 1;
      } else if (q.status === 'accepted') {
        acceptedCount += 1;
        acceptedValue += q.totalAmount || 0;
      }
    });

    return {
      totalCount: quotes.length,
      pendingCount,
      acceptedCount,
      acceptedValue,
      totalValue,
    };
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotes
      .filter((quote) => {
        if (statusFilter !== 'all' && quote.status !== statusFilter) return false;
        if (!q) return true;
        return (
          quote.number.toLowerCase().includes(q) ||
          quote.clientName.toLowerCase().includes(q) ||
          (quote.subject || '').toLowerCase().includes(q) ||
          (quote.clientAddress || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || ''));
  }, [quotes, searchQuery, statusFilter]);

  const handleStatusChange = async (quote: Quote, nextStatus: QuoteStatus) => {
    if (quote.status === nextStatus) return;
    await updateQuote({ ...quote, status: nextStatus });
  };

  const handleDuplicate = async (quote: Quote) => {
    const todayISO = new Date().toISOString().split('T')[0];
    const nextNumber = generateNextQuoteNumber(quotes, todayISO);
    const created = await addQuote({
      number: nextNumber,
      date: todayISO,
      validUntil: undefined,
      status: 'draft',
      subject: quote.subject,
      clientId: quote.clientId,
      clientName: quote.clientName,
      clientAddress: quote.clientAddress,
      clientPhone: quote.clientPhone,
      clientEmail: quote.clientEmail,
      clientVatOrTaxCode: quote.clientVatOrTaxCode,
      cantiereId: quote.cantiereId,
      cantiereName: quote.cantiereName,
      clientSquareMeters: quote.clientSquareMeters,
      items: quote.items.map((it, idx) => ({
        ...it,
        id: `item_${Date.now()}_${idx}`,
      })),
      subtotal: quote.subtotal,
      discountType: quote.discountType,
      discountValue: quote.discountValue,
      discountAmount: quote.discountAmount,
      taxableAmount: quote.taxableAmount,
      vatRate: quote.vatRate,
      vatAmount: quote.vatAmount,
      totalAmount: quote.totalAmount,
      paymentMethod: quote.paymentMethod,
      notes: quote.notes,
      includeSignatureBox: quote.includeSignatureBox,
    });
    setEditingQuote(created);
  };

  const handleDownloadPdf = async (quote: Quote) => {
    setDownloadingId(quote.id);
    try {
      await generateQuotePdf(quote, companyProfile);
    } finally {
      setDownloadingId(null);
    }
  };

  if (isCreatingQuote || editingQuote) {
    return (
      <QuoteEditorPage
        quote={editingQuote}
        onClose={() => {
          setIsCreatingQuote(false);
          setEditingQuote(null);
        }}
      />
    );
  }

  if (viewingQuote) {
    return (
      <>
        <QuotePreviewPage
          quote={viewingQuote}
          onBack={() => setViewingQuoteId(null)}
          onEdit={() => setEditingQuote(viewingQuote)}
          onConvertToJob={() => setConvertingQuote(viewingQuote)}
        />
        {convertingQuote && (
          <JobModal
            job={null}
            initialValues={buildJobPrefillFromQuote(convertingQuote)}
            onClose={() => setConvertingQuote(null)}
            onSave={async (jobData) => {
              const createdJobId = await addJob(jobData);
              await updateQuote({
                ...convertingQuote,
                convertedJobId: createdJobId,
              });
              setConvertingQuote(null);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="space-y-[5px]">
      {/* Header Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-xs space-y-[5px]">
        <div className="flex items-center justify-between gap-[5px]">
          <div className="flex items-center gap-[5px] min-w-0">
            <FileText className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h1 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-100 truncate">
              Preventivi
            </h1>
          </div>

          <div className="flex items-center gap-[5px] shrink-0">
            <button
              type="button"
              onClick={() => setShowCompanyModal(true)}
              className="px-2.5 py-1.5 rounded-[6px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-[5px] transition-colors cursor-pointer"
              title="Dati Aziendali per PDF"
            >
              <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Dati Aziendali</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCreatingQuote(true)}
              className="w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-[6px] bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-[5px] shadow-xs transition-colors cursor-pointer shrink-0"
              title="Nuovo Preventivo"
              aria-label="Nuovo Preventivo"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nuovo Preventivo</span>
            </button>
          </div>
        </div>

        {/* Single-row 4 KPI summary cards */}
        <div className="grid grid-cols-4 gap-[5px]">
          <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Totali
            </div>
            <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {stats.totalCount}
            </div>
          </div>

          <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 truncate">
              In attesa
            </div>
            <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {stats.pendingCount}
            </div>
          </div>

          <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
              Accettati
            </div>
            <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {stats.acceptedCount}
            </div>
          </div>

          <div className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
              Valore Acc.
            </div>
            <div className="text-xs sm:text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
              € {Math.round(stats.acceptedValue).toLocaleString('it-IT')}
            </div>
          </div>
        </div>

        {/* Search & Status Filters (all 6 fit in 1 row on mobile) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-[5px]">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca per numero, cliente o oggetto..."
              className="w-full pl-7 pr-2 py-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex w-full sm:w-auto items-center gap-[3px] sm:gap-[5px]">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`flex-auto sm:flex-initial min-w-0 px-0.5 sm:px-2.5 py-1.5 rounded-[5px] text-[10px] sm:text-[11px] font-bold whitespace-nowrap text-center transition-colors cursor-pointer border ${
                statusFilter === 'all'
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              Tutti
            </button>
            {QUOTE_STATUS_ORDER.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`flex-auto sm:flex-initial min-w-0 px-0.5 sm:px-2.5 py-1.5 rounded-[5px] text-[10px] sm:text-[11px] font-bold whitespace-nowrap text-center transition-colors cursor-pointer border ${
                  statusFilter === st
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {QUOTE_STATUS_META[st].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quotes List */}
      {filteredQuotes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-8 text-center space-y-2">
          <FileText className="w-7 h-7 text-slate-300 dark:text-slate-700 mx-auto" />
          <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
            {quotes.length === 0 ? 'Nessun preventivo salvato' : 'Nessun preventivo trovato'}
          </div>
          {quotes.length === 0 && (
            <button
              type="button"
              onClick={() => setIsCreatingQuote(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuovo Preventivo</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-[5px]">
          {filteredQuotes.map((quote) => {
            const linkedClient = quote.clientId ? clientMap.get(quote.clientId) : undefined;
            const clientColor = linkedClient ? getClientColor(linkedClient) : null;
            const statusMeta = QUOTE_STATUS_META[quote.status] || QUOTE_STATUS_META.draft;
            const linkedJob = quote.convertedJobId ? jobMap.get(quote.convertedJobId) : undefined;

            return (
              <div
                key={quote.id}
                onClick={() => setViewingQuoteId(quote.id)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-2xs hover:border-emerald-400/70 dark:hover:border-emerald-700/70 transition-colors space-y-[5px] cursor-pointer"
              >
                {/* Top row: Client + Number + Price + Status */}
                <div className="flex items-start justify-between gap-[5px]">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-[5px]">
                      <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {quote.number}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {formatDateIT(quote.date)}
                      </span>
                      {quote.validUntil && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            Val. {formatDateIT(quote.validUntil)}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-[5px] min-w-0">
                      {clientColor && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: clientColor }}
                        />
                      )}
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate text-left">
                        {quote.clientName}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-[5px] gap-y-0.5">
                      {quote.subject && (
                        <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-full">
                          {quote.subject}
                        </span>
                      )}
                      <span>
                        {quote.items.length} {quote.items.length === 1 ? 'voce' : 'voci'}
                      </span>
                      <span>
                        {quote.vatRate > 0 ? `IVA ${quote.vatRate}%` : 'Senza IVA'}
                      </span>
                      {quote.discountAmount > 0 && (
                        <span className="text-amber-700 dark:text-amber-400 font-mono">
                          Sconto -€ {formatCurrencyIT(quote.discountAmount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Total & Inline Status Selector */}
                  <div className="flex flex-col items-end gap-[5px] shrink-0">
                    <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      € {formatCurrencyIT(quote.totalAmount)}
                    </div>

                    <select
                      value={quote.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => handleStatusChange(quote, e.target.value as QuoteStatus)}
                      className={`px-2 py-0.5 rounded-[5px] border text-[10px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none ${statusMeta.badgeClass}`}
                      aria-label="Stato preventivo"
                    >
                      {QUOTE_STATUS_ORDER.map((st) => (
                        <option key={st} value={st} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                          {QUOTE_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Bottom Actions Row */}
                <div className="pt-[5px] border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-[5px]">
                  <div className="flex flex-wrap items-center gap-[5px]">
                    {quote.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConvertingQuote(quote);
                        }}
                        className="px-2.5 py-1 rounded-[5px] bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-[5px] transition-colors cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>{linkedJob ? 'Nuovo Intervento' : 'Crea Intervento'}</span>
                      </button>
                    )}

                    {linkedJob && (
                      <span className="inline-flex items-center gap-[5px] px-2 py-1 rounded-[5px] bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        <Calendar className="w-3 h-3" />
                        <span>Intervento {formatDateIT(linkedJob.date)}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-[5px] ml-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingQuote(quote);
                      }}
                      className="px-2 py-1 rounded-[5px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-[5px] transition-colors cursor-pointer"
                      title="Modifica preventivo"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span className="hidden sm:inline">Modifica</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadPdf(quote);
                      }}
                      disabled={downloadingId === quote.id}
                      className="px-2 py-1 rounded-[5px] bg-slate-900 hover:bg-slate-800 dark:bg-emerald-900/70 dark:hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-[5px] transition-colors cursor-pointer disabled:opacity-60"
                      title="Salva in PDF"
                    >
                      <FileDown className="w-3 h-3" />
                      <span>{downloadingId === quote.id ? '...' : 'PDF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicate(quote);
                      }}
                      className="p-1.5 rounded-[5px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                      title="Duplica preventivo"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQuoteToDelete(quote);
                      }}
                      className="p-1.5 rounded-[5px] bg-slate-100 hover:bg-rose-100 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      title="Elimina preventivo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Company Profile Modal */}
      {showCompanyModal && (
        <CompanyProfileModal onClose={() => setShowCompanyModal(false)} />
      )}

      {/* Convert Accepted Quote to Calendar Job */}
      {convertingQuote && (
        <JobModal
          job={null}
          initialValues={buildJobPrefillFromQuote(convertingQuote)}
          onClose={() => setConvertingQuote(null)}
          onSave={async (jobData) => {
            const createdJobId = await addJob(jobData);
            await updateQuote({
              ...convertingQuote,
              convertedJobId: createdJobId,
            });
            setConvertingQuote(null);
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {quoteToDelete && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 p-[7px] backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] max-w-sm w-full p-4 shadow-2xl space-y-3">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina Preventivo</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Confermi l'eliminazione del preventivo{' '}
              <strong className="font-mono text-slate-900 dark:text-slate-100">
                {quoteToDelete.number}
              </strong>{' '}
              ({quoteToDelete.clientName})?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setQuoteToDelete(null)}
                className="px-3 py-1.5 text-xs font-semibold rounded-[6px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = quoteToDelete.id;
                  setQuoteToDelete(null);
                  await deleteQuote(id);
                }}
                className="px-3 py-1.5 text-xs font-bold rounded-[6px] bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                Elimina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
