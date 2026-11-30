import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileDown,
  Check,
  Search,
  UserCheck,
  Ruler,
  Percent,
  Euro,
  FileText,
  Hash,
} from 'lucide-react';
import {
  Client,
  Quote,
  QuoteDiscountType,
  QuoteLineItem,
  QuotePricingMode,
  QuoteStatus,
  QuoteVatRate,
} from '../../types';
import { useApp } from '../../context/AppContext';
import {
  calculateLineItemTotal,
  calculateQuoteTotals,
  formatCurrencyIT,
  generateNextQuoteNumber,
  mapClientPaymentMethodToLabel,
  PAYMENT_METHOD_OPTIONS,
  QUOTE_STATUS_META,
  QUOTE_STATUS_ORDER,
} from '../../utils/quoteUtils';
import { generateQuotePdf } from '../../utils/quotePdfGenerator';

interface QuoteEditorPageProps {
  quote?: Quote | null;
  preselectedClient?: Client | null;
  onClose: () => void;
  onSaved?: (saved: Quote) => void;
}

const createEmptyItem = (mode: QuotePricingMode = 'lump_sum'): QuoteLineItem => ({
  id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  description: '',
  pricingMode: mode,
  quantity: mode === 'per_sqm' ? 0 : mode === 'unit_price' ? 1 : undefined,
  unitPrice: 0,
  total: 0,
});

export const QuoteEditorPage: React.FC<QuoteEditorPageProps> = ({
  quote,
  preselectedClient,
  onClose,
  onSaved,
}) => {
  const { clients, quotes, companyProfile, addQuote, updateQuote } = useApp();

  const todayISO = new Date().toISOString().split('T')[0];

  const [number, setNumber] = useState<string>(
    quote?.number || generateNextQuoteNumber(quotes, todayISO)
  );
  const [date, setDate] = useState<string>(quote?.date || todayISO);
  const [validUntil, setValidUntil] = useState<string>(quote?.validUntil || '');
  const [status, setStatus] = useState<QuoteStatus>(quote?.status || 'draft');
  const [subject, setSubject] = useState<string>(quote?.subject || '');

  // Client state
  const [clientId, setClientId] = useState<string>(
    quote?.clientId || preselectedClient?.id || ''
  );
  const [clientName, setClientName] = useState<string>(
    quote?.clientName || preselectedClient?.name || ''
  );
  const [clientAddress, setClientAddress] = useState<string>(
    quote?.clientAddress || preselectedClient?.address || ''
  );
  const [clientPhone, setClientPhone] = useState<string>(
    quote?.clientPhone || preselectedClient?.phone || ''
  );
  const [clientEmail, setClientEmail] = useState<string>(
    quote?.clientEmail || preselectedClient?.email || ''
  );
  const [clientVatOrTaxCode, setClientVatOrTaxCode] = useState<string>(
    quote?.clientVatOrTaxCode || preselectedClient?.vatOrTaxCode || ''
  );
  const [cantiereId, setCantiereId] = useState<string>(quote?.cantiereId || '');
  const [cantiereName, setCantiereName] = useState<string>(quote?.cantiereName || '');
  const [clientSquareMeters, setClientSquareMeters] = useState<number | undefined>(
    quote?.clientSquareMeters ?? preselectedClient?.gardenNotes?.squareMeters
  );

  // Client search dropdown
  const [clientSearch, setClientSearch] = useState<string>('');
  const [showClientPicker, setShowClientPicker] = useState<boolean>(false);

  // Items
  const [items, setItems] = useState<QuoteLineItem[]>(() => {
    if (quote?.items && quote.items.length > 0) {
      return quote.items.map((it) => ({ ...it }));
    }
    return [createEmptyItem('lump_sum')];
  });

  // Financial & PDF options
  const [discountType, setDiscountType] = useState<QuoteDiscountType>(
    quote?.discountType || 'none'
  );
  const [discountValue, setDiscountValue] = useState<number>(quote?.discountValue || 0);
  const [vatRate, setVatRate] = useState<QuoteVatRate>(quote?.vatRate ?? 0);
  const [paymentMethod, setPaymentMethod] = useState<string>(
    quote?.paymentMethod ??
      (preselectedClient ? mapClientPaymentMethodToLabel(preselectedClient.preferredPaymentMethod) : '')
  );
  const [notes, setNotes] = useState<string>(quote?.notes || '');
  const [includeSignatureBox, setIncludeSignatureBox] = useState<boolean>(
    quote?.includeSignatureBox ?? false
  );

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [generatingPdf, setGeneratingPdf] = useState<boolean>(false);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) || null,
    [clients, clientId]
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted.slice(0, 12);
    return sorted
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.address || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [clients, clientSearch]);

  const totals = useMemo(
    () => calculateQuoteTotals(items, discountType, discountValue, vatRate),
    [items, discountType, discountValue, vatRate]
  );

  const handleSelectClient = (client: Client) => {
    setClientId(client.id);
    setClientName(client.name);
    setClientAddress(client.address || '');
    setClientPhone(client.phone || '');
    setClientEmail(client.email || '');
    setClientVatOrTaxCode(client.vatOrTaxCode || '');
    setCantiereId('');
    setCantiereName('');
    setClientSquareMeters(client.gardenNotes?.squareMeters);
    if (!paymentMethod && client.preferredPaymentMethod) {
      setPaymentMethod(mapClientPaymentMethodToLabel(client.preferredPaymentMethod));
    }
    setClientSearch('');
    setShowClientPicker(false);
  };

  const handleUnlinkClient = () => {
    setClientId('');
    setCantiereId('');
    setCantiereName('');
    setClientSquareMeters(undefined);
  };

  const handleSelectGarden = (siteId: string) => {
    if (!selectedClient) return;
    if (!siteId) {
      setCantiereId('');
      setCantiereName('');
      setClientAddress(selectedClient.address || '');
      setClientSquareMeters(selectedClient.gardenNotes?.squareMeters);
      return;
    }
    const site = (selectedClient.cantieri || []).find((s) => s.id === siteId);
    if (site) {
      setCantiereId(site.id);
      setCantiereName(site.name);
      if (site.address) setClientAddress(site.address);
      setClientSquareMeters(site.gardenNotes?.squareMeters ?? selectedClient.gardenNotes?.squareMeters);
    }
  };

  const updateItem = (id: string, patch: Partial<QuoteLineItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const merged: QuoteLineItem = { ...item, ...patch };
        if (patch.pricingMode === 'per_sqm' && (merged.quantity === undefined || merged.quantity === 0)) {
          merged.quantity = clientSquareMeters || 0;
        } else if (patch.pricingMode === 'unit_price' && (merged.quantity === undefined || merged.quantity === 0)) {
          merged.quantity = 1;
        }
        merged.total = calculateLineItemTotal(merged);
        return merged;
      })
    );
  };

  const addItem = (mode: QuotePricingMode = 'lump_sum') => {
    const fresh = createEmptyItem(mode);
    if (mode === 'per_sqm' && clientSquareMeters) {
      fresh.quantity = clientSquareMeters;
    }
    setItems((prev) => [...prev, fresh]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      if (prev.length <= 1) return [createEmptyItem('lump_sum')];
      return prev.filter((item) => item.id !== id);
    });
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    setItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const buildPayload = (): Omit<Quote, 'id' | 'createdAt' | 'updatedAt'> | null => {
    if (!clientName.trim()) {
      setErrorMsg('Inserisci o seleziona un cliente.');
      return null;
    }
    if (!number.trim()) {
      setErrorMsg('Inserisci il numero del preventivo.');
      return null;
    }
    const cleanItems = totals.items.filter(
      (i) => i.description.trim().length > 0 || i.total > 0
    );
    if (cleanItems.length === 0) {
      setErrorMsg('Aggiungi almeno una voce al preventivo.');
      return null;
    }

    setErrorMsg('');
    const recalculated = calculateQuoteTotals(cleanItems, discountType, discountValue, vatRate);

    return {
      number: number.trim(),
      date,
      validUntil: validUntil || undefined,
      status,
      subject: subject.trim() || undefined,
      clientId: clientId || undefined,
      clientName: clientName.trim(),
      clientAddress: clientAddress.trim() || undefined,
      clientPhone: clientPhone.trim() || undefined,
      clientEmail: clientEmail.trim() || undefined,
      clientVatOrTaxCode: clientVatOrTaxCode.trim() || undefined,
      cantiereId: cantiereId || undefined,
      cantiereName: cantiereName.trim() || undefined,
      clientSquareMeters: clientSquareMeters || undefined,
      items: recalculated.items,
      subtotal: recalculated.subtotal,
      discountType,
      discountValue: discountType === 'none' ? 0 : Math.max(0, Number(discountValue) || 0),
      discountAmount: recalculated.discountAmount,
      taxableAmount: recalculated.taxableAmount,
      vatRate,
      vatAmount: recalculated.vatAmount,
      totalAmount: recalculated.totalAmount,
      paymentMethod: paymentMethod.trim() || undefined,
      notes: notes.trim() || undefined,
      includeSignatureBox,
      convertedJobId: quote?.convertedJobId,
    };
  };

  const persistQuote = async (): Promise<Quote | null> => {
    const payload = buildPayload();
    if (!payload) return null;

    if (quote) {
      const updated: Quote = {
        ...quote,
        ...payload,
      };
      await updateQuote(updated);
      onSaved?.(updated);
      return updated;
    }

    const created = await addQuote(payload);
    onSaved?.(created);
    return created;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const result = await persistQuote();
      if (result) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndPdf = async () => {
    setGeneratingPdf(true);
    try {
      const saved = await persistQuote();
      if (!saved) return;
      await generateQuotePdf(saved, companyProfile);
      onClose();
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-[5px] text-xs">
      {/* Top Page Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] flex items-center justify-between gap-[5px] shadow-xs">
        <div className="flex items-center gap-[5px] min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="p-[5px] rounded-[6px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            title="Torna indietro"
            aria-label="Torna indietro"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h1 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-100 truncate">
            {quote ? `Modifica ${quote.number}` : 'Nuovo Preventivo'}
          </h1>
        </div>

        <div className="flex items-center gap-[5px] shrink-0">
          <button
            type="submit"
            disabled={saving || generatingPdf}
            className="px-2.5 py-1.5 rounded-[6px] bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-[5px] transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{saving ? '...' : 'Salva'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAndPdf}
            disabled={saving || generatingPdf}
            className="px-2.5 py-1.5 rounded-[6px] bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-[5px] transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{generatingPdf ? 'PDF...' : 'Salva in PDF'}</span>
            <span className="sm:hidden">{generatingPdf ? '...' : 'PDF'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-[5px] rounded-[6px] bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Card 1: Document metadata */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-[5px]">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-[3px]">
              Numero *
            </label>
            <input
              type="text"
              required
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] font-mono font-bold text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-[3px]">
              Data *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] font-mono text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-[3px]">
              Validità offerta
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] font-mono text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-[3px]">
              Stato
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as QuoteStatus)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] font-semibold text-xs focus:outline-none focus:border-emerald-600"
            >
              {QUOTE_STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {QUOTE_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Card 2: Client Link & Auto-fill */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-xs space-y-[5px]">
        <div className="flex flex-wrap items-center justify-between gap-[5px]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-[5px]">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Cliente</span>
          </span>

          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={clientSearch}
              onFocus={() => setShowClientPicker(true)}
              onChange={(e) => {
                setClientSearch(e.target.value);
                setShowClientPicker(true);
              }}
              placeholder="Collega cliente da rubrica..."
              className="w-full pl-7 pr-2 py-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
            />

            {showClientPicker && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setShowClientPicker(false)}
                />
                <div className="absolute right-0 left-0 top-full mt-[5px] z-20 max-h-52 overflow-y-auto rounded-[6px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredClients.length === 0 ? (
                    <div className="p-[5px] text-center text-slate-400 text-[11px]">
                      Nessun cliente trovato
                    </div>
                  ) : (
                    filteredClients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectClient(c)}
                        className="w-full p-[5px] text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer flex items-center justify-between gap-[5px]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {c.name}
                          </div>
                          {c.address && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {c.address}
                            </div>
                          )}
                        </div>
                        {c.gardenNotes?.squareMeters ? (
                          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                            {c.gardenNotes.squareMeters} mq
                          </span>
                        ) : null}
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {selectedClient && (
          <div className="flex flex-wrap items-center justify-between gap-[5px] p-[5px] rounded-[5px] bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/70 text-[11px]">
            <div className="flex flex-wrap items-center gap-[5px]">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                Collegato: {selectedClient.name}
              </span>
              {clientSquareMeters ? (
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  ({clientSquareMeters} mq)
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-[5px]">
              {selectedClient.cantieri && selectedClient.cantieri.length > 0 && (
                <select
                  value={cantiereId}
                  onChange={(e) => handleSelectGarden(e.target.value)}
                  className="p-[5px] py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]"
                >
                  <option value="">Giardino principale</option>
                  {selectedClient.cantieri.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.gardenNotes?.squareMeters ? ` (${s.gardenNotes.squareMeters} mq)` : ''}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleUnlinkClient}
                className="text-[10px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                Scollega
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[5px]">
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-[3px]">
              Nome / Ragione Sociale *
            </label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs font-semibold focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-[3px]">
              Indirizzo
            </label>
            <input
              type="text"
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[5px]">
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-[3px]">
              P.IVA / Codice Fiscale
            </label>
            <input
              type="text"
              value={clientVatOrTaxCode}
              onChange={(e) => setClientVatOrTaxCode(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] font-mono text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-[3px]">
              Telefono
            </label>
            <input
              type="text"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-[3px]">
              Email
            </label>
            <input
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-[3px]">
            Oggetto
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      {/* Card 3: Fast Line Items */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-xs space-y-[5px]">
        <div className="flex flex-wrap items-center justify-between gap-[5px]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Voci Preventivo ({items.length})
          </span>
          <div className="flex flex-wrap items-center gap-[5px]">
            <button
              type="button"
              onClick={() => addItem('lump_sum')}
              className="px-2 py-1 rounded-[5px] bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] flex items-center gap-[5px] cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>A corpo</span>
            </button>
            <button
              type="button"
              onClick={() => addItem('per_sqm')}
              className="px-2 py-1 rounded-[5px] bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-[11px] flex items-center gap-[5px] cursor-pointer transition-colors"
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>Al mq</span>
            </button>
            <button
              type="button"
              onClick={() => addItem('unit_price')}
              className="px-2 py-1 rounded-[5px] bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-[11px] flex items-center gap-[5px] cursor-pointer transition-colors"
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Prezzo unitario</span>
            </button>
          </div>
        </div>

        <div className="space-y-[5px]">
          {items.map((item, idx) => {
            const lineTotal = calculateLineItemTotal(item);
            const isLast = idx === items.length - 1;

            return (
              <div
                key={item.id}
                className="p-[5px] rounded-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-[5px]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-[5px]">
                  {/* Index + Description */}
                  <div className="flex items-center gap-[5px] flex-1 min-w-0">
                    <span className="text-[10px] font-mono font-bold text-slate-400 w-4 shrink-0 text-right">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      placeholder="Descrizione lavorazione"
                      className="w-full p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[5px] text-xs focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  {/* Mode Toggle */}
                  <div className="inline-flex rounded-[5px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shrink-0 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { pricingMode: 'lump_sum' })}
                      className={`px-2 py-1 rounded-[4px] text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        item.pricingMode === 'lump_sum'
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      A corpo
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { pricingMode: 'per_sqm' })}
                      className={`px-2 py-1 rounded-[4px] text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        item.pricingMode === 'per_sqm'
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Al mq
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(item.id, { pricingMode: 'unit_price' })}
                      className={`px-2 py-1 rounded-[4px] text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        item.pricingMode === 'unit_price'
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Prezzo unitario
                    </button>
                  </div>
                </div>

                {/* Numeric Controls Row */}
                <div className="flex flex-wrap items-center justify-between gap-[5px] pl-[5px]">
                  <div className="flex flex-wrap items-center gap-[5px]">
                    {item.pricingMode === 'per_sqm' ? (
                      <>
                        <div className="flex items-center gap-[5px]">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.quantity === undefined || item.quantity === 0 ? '' : item.quantity}
                            onChange={(e) =>
                              updateItem(item.id, {
                                quantity: e.target.value === '' ? 0 : parseFloat(e.target.value),
                              })
                            }
                            placeholder="mq"
                            className="w-20 p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[5px] font-mono tabular-nums text-xs text-right focus:outline-none focus:border-emerald-600"
                          />
                          <span className="text-[10px] font-semibold text-slate-500">mq</span>
                        </div>

                        {clientSquareMeters && item.quantity !== clientSquareMeters ? (
                          <button
                            type="button"
                            onClick={() => updateItem(item.id, { quantity: clientSquareMeters })}
                            className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10px] font-mono text-emerald-700 dark:text-emerald-300 cursor-pointer"
                            title="Usa superficie del cliente"
                          >
                            {clientSquareMeters} mq
                          </button>
                        ) : null}

                        <span className="text-slate-400 text-xs">×</span>

                        <div className="flex items-center gap-[5px]">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.unitPrice === 0 ? '' : item.unitPrice}
                            onChange={(e) =>
                              updateItem(item.id, {
                                unitPrice: e.target.value === '' ? 0 : parseFloat(e.target.value),
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && isLast) {
                                e.preventDefault();
                                addItem('per_sqm');
                              }
                            }}
                            placeholder="0,00"
                            className="w-20 p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[5px] font-mono tabular-nums text-xs text-right focus:outline-none focus:border-emerald-600"
                          />
                          <span className="text-[10px] font-semibold text-slate-500">€/mq</span>
                        </div>
                      </>
                    ) : item.pricingMode === 'unit_price' ? (
                      <>
                        <div className="flex items-center gap-[5px]">
                          <span className="text-[10px] font-semibold text-slate-500">€</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.unitPrice === 0 ? '' : item.unitPrice}
                            onChange={(e) =>
                              updateItem(item.id, {
                                unitPrice: e.target.value === '' ? 0 : parseFloat(e.target.value),
                              })
                            }
                            placeholder="Prezzo unit."
                            className="w-24 p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[5px] font-mono tabular-nums text-xs text-right focus:outline-none focus:border-emerald-600"
                          />
                        </div>

                        <span className="text-slate-400 text-xs">×</span>

                        <div className="flex items-center gap-[5px]">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.quantity === undefined || item.quantity === 0 ? '' : item.quantity}
                            onChange={(e) =>
                              updateItem(item.id, {
                                quantity: e.target.value === '' ? 0 : parseFloat(e.target.value),
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && isLast) {
                                e.preventDefault();
                                addItem('unit_price');
                              }
                            }}
                            placeholder="Qtà"
                            className="w-16 p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[5px] font-mono tabular-nums text-xs text-right focus:outline-none focus:border-emerald-600"
                          />
                          <span className="text-[10px] font-semibold text-slate-500">qtà</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-[5px]">
                        <span className="text-[10px] font-semibold text-slate-500">€</span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={item.unitPrice === 0 ? '' : item.unitPrice}
                          onChange={(e) =>
                            updateItem(item.id, {
                              unitPrice: e.target.value === '' ? 0 : parseFloat(e.target.value),
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && isLast) {
                              e.preventDefault();
                              addItem('lump_sum');
                            }
                          }}
                          placeholder="0,00"
                          className="w-28 p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[5px] font-mono tabular-nums text-xs text-right focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                    )}
                  </div>

                  {/* Row Total + Actions */}
                  <div className="flex items-center gap-[5px] ml-auto">
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 text-xs min-w-[72px] text-right">
                      € {formatCurrencyIT(lineTotal)}
                    </span>

                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                      title="Sposta su"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={isLast}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                      title="Sposta giù"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Rimuovi voce"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Card Grid 4: Options + Live Totals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[5px]">
        {/* Left: Optional PDF settings */}
        <div className="p-[5px] rounded-[7px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-[5px]">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-[3px]">
              Modalità di pagamento
            </label>
            <input
              type="text"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600"
            />
            <div className="flex flex-wrap gap-[5px] mt-[5px]">
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPaymentMethod(opt.value)}
                  className={`px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold border transition-colors cursor-pointer ${
                    paymentMethod === opt.value
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-[3px]">
              Note
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] text-xs focus:outline-none focus:border-emerald-600 resize-y"
            />
          </div>

          <label className="flex items-center justify-between gap-[5px] pt-[5px] border-t border-slate-100 dark:border-slate-800 cursor-pointer select-none">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Spazio firma cliente per accettazione nel PDF
            </span>
            <input
              type="checkbox"
              checked={includeSignatureBox}
              onChange={(e) => setIncludeSignatureBox(e.target.checked)}
              className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
            />
          </label>
        </div>

        {/* Right: Discount, VAT & Live Totals */}
        <div className="p-[5px] rounded-[7px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-[5px]">
          <div className="space-y-[5px]">
            {/* Discount selector */}
            <div className="flex items-center justify-between gap-[5px]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Sconto finale
              </span>
              <div className="flex items-center gap-[5px]">
                <div className="inline-flex rounded-[5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountType('none');
                      setDiscountValue(0);
                    }}
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-bold cursor-pointer ${
                      discountType === 'none'
                        ? 'bg-slate-800 text-white dark:bg-slate-600'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('amount')}
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-bold cursor-pointer flex items-center ${
                      discountType === 'amount'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Euro className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('percent')}
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-bold cursor-pointer flex items-center ${
                      discountType === 'percent'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Percent className="w-3 h-3" />
                  </button>
                </div>

                {discountType !== 'none' && (
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max={discountType === 'percent' ? 100 : undefined}
                    value={discountValue === 0 ? '' : discountValue}
                    onChange={(e) =>
                      setDiscountValue(e.target.value === '' ? 0 : parseFloat(e.target.value))
                    }
                    placeholder="0"
                    className="w-20 p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[5px] font-mono tabular-nums text-xs text-right focus:outline-none focus:border-emerald-600"
                  />
                )}
              </div>
            </div>

            {/* VAT selector */}
            <div className="flex items-center justify-between gap-[5px]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                IVA
              </span>
              <div className="inline-flex rounded-[5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                {([0, 10, 22] as QuoteVatRate[]).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setVatRate(rate)}
                    className={`px-2.5 py-0.5 rounded-[4px] text-[10px] font-bold cursor-pointer transition-colors ${
                      vatRate === rate
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {rate === 0 ? 'Nessuna' : `${rate}%`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Totals breakdown */}
          <div className="pt-[5px] border-t border-slate-200 dark:border-slate-800 space-y-[3px]">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Imponibile</span>
              <span className="font-mono tabular-nums font-semibold">
                € {formatCurrencyIT(totals.subtotal)}
              </span>
            </div>

            {totals.discountAmount > 0 && (
              <>
                <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                  <span>
                    Sconto{discountType === 'percent' ? ` (${discountValue}%)` : ''}
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    - € {formatCurrencyIT(totals.discountAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span>Imponibile scontato</span>
                  <span className="font-mono tabular-nums font-semibold">
                    € {formatCurrencyIT(totals.taxableAmount)}
                  </span>
                </div>
              </>
            )}

            {vatRate > 0 && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>IVA ({vatRate}%)</span>
                <span className="font-mono tabular-nums font-semibold">
                  € {formatCurrencyIT(totals.vatAmount)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between pt-[5px] border-t border-slate-200 dark:border-slate-800 text-sm font-extrabold text-emerald-800 dark:text-emerald-400">
              <span>TOTALE</span>
              <span className="font-mono tabular-nums">
                € {formatCurrencyIT(totals.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-xs flex items-center justify-end gap-[5px]">
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-[6px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          Annulla
        </button>

        <button
          type="submit"
          disabled={saving || generatingPdf}
          className="px-3.5 py-1.5 rounded-[6px] bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-60 text-white font-bold flex items-center gap-[5px] transition-colors cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{saving ? 'Salvataggio...' : 'Salva'}</span>
        </button>

        <button
          type="button"
          onClick={handleSaveAndPdf}
          disabled={saving || generatingPdf}
          className="px-4 py-1.5 rounded-[6px] bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white font-bold flex items-center gap-[5px] shadow-xs transition-colors cursor-pointer"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>{generatingPdf ? 'Generazione PDF...' : 'Salva in PDF'}</span>
        </button>
      </div>
    </form>
  );
};
