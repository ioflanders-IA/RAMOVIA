import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Building2,
  X,
  Plus,
  Edit2,
  Trash2,
  Check,
  FolderTree,
  Receipt,
  Layers,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CompanyCostArea, ExpenseRecord, PaymentMethod } from '../../types';
import { isSameCategory } from '../../utils/categoryUtils';
import { getCostCategoryInfo } from '../clients/ClientsView';

interface CompanyCostManagerPageProps {
  onBack: () => void;
}

const getMethodLabel = (method?: PaymentMethod | string) => {
  switch (method) {
    case 'bonifico':
      return 'Bonifico';
    case 'pos_carta':
      return 'POS / Carta';
    case 'contanti':
      return 'Contanti';
    case 'assegno':
      return 'Assegno';
    case 'riba_30_60':
      return 'RiBa 30/60 gg';
    default:
      return method || 'Contanti';
  }
};

const getCompactAreaLabel = (name: string): string => {
  const lower = name.trim().toLowerCase();
  if (lower === 'mezzi & furgoni') return 'Mezzi';
  if (lower === 'attrezzature & sicurezza') return 'Attrezzature';
  if (lower === 'sede & amministrazione' || lower === 'sede / amm.') return 'Sede';
  return name;
};

export const CompanyCostManagerPage: React.FC<CompanyCostManagerPageProps> = ({
  onBack,
}) => {
  const {
    expenses,
    companyCostAreas,
    addExpense,
    updateExpense,
    deleteExpense,
    updateCompanyCostAreas,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'costs' | 'structure'>('costs');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('all');

  const allSubcategoryRefs = useMemo(() => {
    const list: Array<{ areaId: string; areaName: string; subcategory: string }> = [];
    companyCostAreas.forEach((area) => {
      area.subcategories.forEach((sub) => {
        list.push({ areaId: area.id, areaName: area.name, subcategory: sub });
      });
    });
    return list;
  }, [companyCostAreas]);

  const defaultSub = allSubcategoryRefs[0]?.subcategory || 'Spese Generali';

  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(defaultSub);
  const [title, setTitle] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bonifico');
  const [vendor, setVendor] = useState<string>('');
  const [savingExpense, setSavingExpense] = useState<boolean>(false);

  // Subcategory / Area management state
  const [newSubName, setNewSubName] = useState<string>('');
  const [newSubAreaId, setNewSubAreaId] = useState<string>(companyCostAreas[0]?.id || '');
  const [newAreaName, setNewAreaName] = useState<string>('');

  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [editingAreaName, setEditingAreaName] = useState<string>('');

  const [editingSubTarget, setEditingSubTarget] = useState<{
    areaId: string;
    oldName: string;
  } | null>(null);
  const [editingSubNewName, setEditingSubNewName] = useState<string>('');

  // Identify all registered expenses belonging to company organigramma
  const allSubNamesLower = useMemo(() => {
    const set = new Set<string>();
    companyCostAreas.forEach((a) =>
      a.subcategories.forEach((s) => set.add(s.trim().toLowerCase()))
    );
    return set;
  }, [companyCostAreas]);

  const companyExpenses = useMemo(() => {
    return expenses
      .filter((exp) => {
        if (exp.jobId || exp.jobCostId) return false;
        if (exp.isCompanyCost) return true;
        const catLower = (exp.category || '').trim().toLowerCase();
        const subLower = (exp.subcategory || '').trim().toLowerCase();
        return allSubNamesLower.has(catLower) || (subLower && allSubNamesLower.has(subLower));
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [expenses, allSubNamesLower]);

  const findAreaForSubcategory = (subName: string): CompanyCostArea | undefined => {
    return companyCostAreas.find((a) =>
      a.subcategories.some((s) => isSameCategory(s, subName))
    );
  };

  const filteredCompanyExpenses = useMemo(() => {
    if (selectedAreaFilter === 'all') return companyExpenses;
    const areaObj = companyCostAreas.find((a) => a.id === selectedAreaFilter);
    if (!areaObj) return companyExpenses;

    return companyExpenses.filter((exp) => {
      if (exp.companyArea && exp.companyArea.toLowerCase() === areaObj.name.toLowerCase()) {
        return true;
      }
      const subName = exp.subcategory || exp.category;
      return areaObj.subcategories.some((s) => isSameCategory(s, subName));
    });
  }, [companyExpenses, selectedAreaFilter, companyCostAreas]);

  const totalCompanyCosts = useMemo(
    () => companyExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [companyExpenses]
  );

  const filteredTotal = useMemo(
    () => filteredCompanyExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [filteredCompanyExpenses]
  );

  const resetForm = () => {
    setEditingExpense(null);
    setTitle('');
    setAmount('');
    setVendor('');
    setDate(new Date().toISOString().split('T')[0]);
    setPaymentMethod('bonifico');
    if (selectedAreaFilter !== 'all') {
      const area = companyCostAreas.find((a) => a.id === selectedAreaFilter);
      if (area && area.subcategories.length > 0) {
        setSelectedSubcategory(area.subcategories[0]);
        return;
      }
    }
    setSelectedSubcategory(allSubcategoryRefs[0]?.subcategory || 'Spese Generali');
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) return;

    const chosenSub = selectedSubcategory.trim() || defaultSub;
    const matchedArea = findAreaForSubcategory(chosenSub);
    const finalTitle = title.trim() || chosenSub;

    setSavingExpense(true);
    try {
      if (editingExpense) {
        await updateExpense({
          ...editingExpense,
          title: finalTitle,
          amount: Number(numAmount),
          category: chosenSub,
          subcategory: chosenSub,
          companyArea: matchedArea?.name || editingExpense.companyArea,
          isCompanyCost: true,
          paymentMethod,
          recipientOrVendor: vendor.trim() || undefined,
          date,
        });
      } else {
        await addExpense({
          title: finalTitle,
          amount: Number(numAmount),
          category: chosenSub,
          subcategory: chosenSub,
          companyArea: matchedArea?.name,
          isCompanyCost: true,
          paymentMethod,
          recipientOrVendor: vendor.trim() || undefined,
          date,
          status: 'paid',
        });
      }
      resetForm();
    } finally {
      setSavingExpense(false);
    }
  };

  const handleStartEditExpense = (exp: ExpenseRecord) => {
    setEditingExpense(exp);
    setTitle(exp.title || '');
    setAmount(String(exp.amount || ''));
    setDate(exp.date || new Date().toISOString().split('T')[0]);
    setPaymentMethod(exp.paymentMethod || 'bonifico');
    setVendor(exp.recipientOrVendor || '');
    setSelectedSubcategory(exp.subcategory || exp.category || defaultSub);
    setActiveTab('costs');
  };

  const handleAddArea = async () => {
    const trimmed = newAreaName.trim();
    if (!trimmed) return;
    if (companyCostAreas.some((a) => a.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewAreaName('');
      return;
    }
    const createdId = `area_${Date.now()}`;
    const updated = [
      ...companyCostAreas,
      { id: createdId, name: trimmed, subcategories: [] },
    ];
    await updateCompanyCostAreas(updated);
    setNewSubAreaId(createdId);
    setNewAreaName('');
  };

  const handleSaveRenameArea = async (areaId: string) => {
    const trimmed = editingAreaName.trim();
    const targetArea = companyCostAreas.find((a) => a.id === areaId);
    if (!trimmed || !targetArea || trimmed === targetArea.name) {
      setEditingAreaId(null);
      return;
    }

    const oldName = targetArea.name;
    const updatedAreas = companyCostAreas.map((a) =>
      a.id === areaId ? { ...a, name: trimmed } : a
    );
    await updateCompanyCostAreas(updatedAreas);

    const matchingExpenses = companyExpenses.filter(
      (e) => e.companyArea && e.companyArea.toLowerCase() === oldName.toLowerCase()
    );
    for (const exp of matchingExpenses) {
      await updateExpense({ ...exp, companyArea: trimmed });
    }

    setEditingAreaId(null);
    setEditingAreaName('');
  };

  const handleDeleteArea = async (areaId: string) => {
    const updated = companyCostAreas.filter((a) => a.id !== areaId);
    await updateCompanyCostAreas(updated);
    if (selectedAreaFilter === areaId) {
      setSelectedAreaFilter('all');
    }
    if (newSubAreaId === areaId) {
      setNewSubAreaId(updated[0]?.id || '');
    }
  };

  const handleAddSubcategory = async () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;

    const targetAreaId = newSubAreaId || companyCostAreas[0]?.id;
    let updated: CompanyCostArea[];

    if (!targetAreaId) {
      const createdId = `area_${Date.now()}`;
      updated = [{ id: createdId, name: 'Organigramma', subcategories: [trimmed] }];
      setNewSubAreaId(createdId);
    } else {
      updated = companyCostAreas.map((a) => {
        if (a.id !== targetAreaId) return a;
        if (a.subcategories.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
          return a;
        }
        return { ...a, subcategories: [...a.subcategories, trimmed] };
      });
    }

    await updateCompanyCostAreas(updated);
    setSelectedSubcategory(trimmed);
    setNewSubName('');
  };

  const handleSaveRenameSubcategory = async () => {
    if (!editingSubTarget) return;
    const { areaId, oldName } = editingSubTarget;
    const trimmedNew = editingSubNewName.trim();

    if (!trimmedNew || trimmedNew.toLowerCase() === oldName.toLowerCase()) {
      setEditingSubTarget(null);
      return;
    }

    const updatedAreas = companyCostAreas.map((a) => {
      if (a.id !== areaId) return a;
      return {
        ...a,
        subcategories: a.subcategories.map((s) =>
          s.toLowerCase() === oldName.toLowerCase() ? trimmedNew : s
        ),
      };
    });
    await updateCompanyCostAreas(updatedAreas);

    const matchingExpenses = expenses.filter(
      (e) =>
        isSameCategory(e.category, oldName) ||
        (e.subcategory && isSameCategory(e.subcategory, oldName))
    );
    for (const exp of matchingExpenses) {
      const shouldUpdateTitle = exp.title.trim().toLowerCase() === oldName.trim().toLowerCase();
      await updateExpense({
        ...exp,
        category: trimmedNew,
        subcategory: trimmedNew,
        title: shouldUpdateTitle ? trimmedNew : exp.title,
      });
    }

    if (selectedSubcategory.toLowerCase() === oldName.toLowerCase()) {
      setSelectedSubcategory(trimmedNew);
    }

    setEditingSubTarget(null);
    setEditingSubNewName('');
  };

  const handleDeleteSubcategory = async (areaId: string, subName: string) => {
    const updatedAreas = companyCostAreas.map((a) => {
      if (a.id !== areaId) return a;
      return {
        ...a,
        subcategories: a.subcategories.filter((s) => s !== subName),
      };
    });
    await updateCompanyCostAreas(updatedAreas);

    if (selectedSubcategory === subName) {
      const fallback = updatedAreas.flatMap((a) => a.subcategories)[0] || 'Spese Generali';
      setSelectedSubcategory(fallback);
    }
  };

  const activeAreaForChips =
    selectedAreaFilter !== 'all'
      ? companyCostAreas.find((a) => a.id === selectedAreaFilter)
      : undefined;

  const quickChips = activeAreaForChips
    ? activeAreaForChips.subcategories
    : companyCostAreas.flatMap((a) => a.subcategories);

  return (
    <div className="space-y-[5px] text-xs">
      {/* Top Page Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] flex items-center justify-between gap-[5px] shadow-xs">
        <div className="flex items-center gap-[5px] min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-[5px] rounded-[6px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            title="Torna alle Spese"
            aria-label="Torna indietro"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h1 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-100 truncate">
            Gestione Costi
          </h1>
        </div>

        <span className="font-mono font-extrabold text-xs sm:text-sm text-rose-600 dark:text-rose-400 shrink-0 px-1">
          € {totalCompanyCosts.toFixed(0)}
        </span>
      </div>

      {/* Navigation Tabs */}
      <div className="grid grid-cols-2 gap-[5px]">
        <button
          type="button"
          onClick={() => setActiveTab('costs')}
          className={`py-1.5 px-2 rounded-[6px] font-bold text-xs flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
            activeTab === 'costs'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Receipt className="w-3.5 h-3.5 shrink-0" />
          <span>Costi ({companyExpenses.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('structure')}
          className={`py-1.5 px-2 rounded-[6px] font-bold text-xs flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
            activeTab === 'structure'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <FolderTree className="w-3.5 h-3.5 shrink-0" />
          <span>Subcategorie ({allSubcategoryRefs.length})</span>
        </button>
      </div>

      {activeTab === 'costs' ? (
        <>
          {/* Single-Row Area Filter Buttons (all visible without scrolling) */}
          <div
            className={
              companyCostAreas.length <= 3
                ? 'flex w-full items-center gap-[4px]'
                : 'flex flex-wrap items-center gap-[4px]'
            }
          >
            <button
              type="button"
              onClick={() => setSelectedAreaFilter('all')}
              className={`${
                companyCostAreas.length <= 3 ? 'flex-auto min-w-0' : ''
              } px-1.5 py-1.5 rounded-[5px] text-[10.5px] sm:text-xs font-bold whitespace-nowrap text-center border transition-colors cursor-pointer ${
                selectedAreaFilter === 'all'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              Tutte
            </button>
            {companyCostAreas.map((area) => (
              <button
                key={area.id}
                type="button"
                onClick={() => {
                  setSelectedAreaFilter(area.id);
                  if (area.subcategories.length > 0 && !editingExpense) {
                    setSelectedSubcategory(area.subcategories[0]);
                  }
                }}
                className={`${
                  companyCostAreas.length <= 3 ? 'flex-auto min-w-0 truncate' : ''
                } px-1.5 py-1.5 rounded-[5px] text-[10.5px] sm:text-xs font-bold whitespace-nowrap text-center border transition-colors cursor-pointer ${
                  selectedAreaFilter === area.id
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
                title={area.name}
              >
                {getCompactAreaLabel(area.name)}
              </button>
            ))}
          </div>

          {/* Quick Subcategory Chips + Form */}
          <form
            onSubmit={handleSaveExpense}
            className="p-[5px] sm:p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] shadow-xs space-y-[5px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1">
                {editingExpense ? (
                  <>
                    <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                    <span>Modifica Spesa Aziendale</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Segna Nuova Spesa</span>
                  </>
                )}
              </span>

              {editingExpense && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[10.5px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Annulla modifica
                </button>
              )}
            </div>

            {/* Quick Subcategory Select Chips */}
            {quickChips.length > 0 && (
              <div className="flex flex-wrap gap-[4px] max-h-24 overflow-y-auto">
                {quickChips.map((sub) => {
                  const isSelected = selectedSubcategory.toLowerCase() === sub.toLowerCase();
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSelectedSubcategory(sub)}
                      className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[5px]">
              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Subcategoria *
                </label>
                <select
                  value={selectedSubcategory}
                  onChange={(e) => setSelectedSubcategory(e.target.value)}
                  className="w-full p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                >
                  {companyCostAreas.map((area) =>
                    area.subcategories.length > 0 ? (
                      <optgroup key={area.id} label={area.name}>
                        {area.subcategories.map((sub) => (
                          <option key={`${area.id}_${sub}`} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </optgroup>
                    ) : null
                  )}
                  {allSubcategoryRefs.length === 0 && (
                    <option value="Spese Generali">Spese Generali</option>
                  )}
                </select>
              </div>

              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Descrizione / Dettaglio (opzionale)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`es. ${selectedSubcategory}`}
                  className="w-full p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-[5px]">
              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Importo (€) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] font-mono font-bold text-rose-600 dark:text-rose-400 text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Data *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                >
                  <option value="bonifico">Bonifico</option>
                  <option value="pos_carta">POS / Carta</option>
                  <option value="contanti">Contanti</option>
                  <option value="assegno">Assegno</option>
                  <option value="riba_30_60">RiBa 30/60 gg</option>
                </select>
              </div>

              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Fornitore / Targa
                </label>
                <input
                  type="text"
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                  placeholder="Opzionale"
                  className="w-full p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex justify-end pt-0.5">
              <button
                type="submit"
                disabled={savingExpense}
                className="px-3.5 py-1.5 rounded-[5px] bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {savingExpense
                    ? 'Salvataggio...'
                    : editingExpense
                      ? 'Aggiorna Spesa'
                      : 'Registra Spesa'}
                </span>
              </button>
            </div>
          </form>

          {/* Registered Company Costs List */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] p-[5px] shadow-xs space-y-[5px]">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Storico Costi ({filteredCompanyExpenses.length})
              </span>
              <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">
                Totale: € {filteredTotal.toFixed(2)}
              </span>
            </div>

            {filteredCompanyExpenses.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/30 rounded-[6px] border border-slate-200 dark:border-slate-800">
                Nessuna spesa aziendale registrata in questa vista.
              </div>
            ) : (
              <div className="space-y-[4px]">
                {filteredCompanyExpenses.map((exp) => {
                  const catInfo = getCostCategoryInfo(exp.subcategory || exp.category);
                  return (
                    <div
                      key={exp.id}
                      className="p-[6px] bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-[6px] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                            {exp.title}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{exp.date}</span>
                          <span>·</span>
                          <span>{getMethodLabel(exp.paymentMethod)}</span>
                          {exp.recipientOrVendor && (
                            <>
                              <span>·</span>
                              <span className="truncate max-w-[140px]">
                                {exp.recipientOrVendor}
                              </span>
                            </>
                          )}
                          {exp.companyArea && (
                            <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-700/60 px-1 rounded">
                              {getCompactAreaLabel(exp.companyArea)}
                            </span>
                          )}
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded border ${catInfo.badgeClass}`}
                          >
                            {catInfo.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono font-bold text-xs sm:text-sm text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          - € {Number(exp.amount || 0).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStartEditExpense(exp)}
                          className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-600 cursor-pointer"
                          title="Modifica spesa"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExpense(exp.id)}
                          className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                          title="Elimina spesa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* TAB 2: ORGANIGRAMMA AREAS & SUBCATEGORIES MANAGEMENT */
        <div className="space-y-[5px]">
          {/* Add New Subcategory */}
          <div className="p-[5px] sm:p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] shadow-xs space-y-[5px]">
            <span className="font-bold text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-200 block">
              Aggiungi Subcategoria
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-[5px]">
              <select
                value={newSubAreaId}
                onChange={(e) => setNewSubAreaId(e.target.value)}
                className="sm:col-span-5 p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                {companyCostAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubcategory();
                  }
                }}
                placeholder="es. Revisione furgone, Assicurazione..."
                className="sm:col-span-5 p-[6px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddSubcategory}
                className="sm:col-span-2 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-[5px] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aggiungi</span>
              </button>
            </div>
          </div>

          {/* Add New Area Organigramma */}
          <div className="p-[5px] sm:p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] shadow-xs flex items-center gap-[5px]">
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <input
              type="text"
              value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddArea();
                }
              }}
              placeholder="Nuova area (es. Magazzino, Marketing)..."
              className="flex-1 p-[5px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-[5px] text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleAddArea}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-[5px] font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Area</span>
            </button>
          </div>

          {/* Areas & Subcategories Tree */}
          <div className="space-y-[5px]">
            {companyCostAreas.map((area) => {
              const isEditingArea = editingAreaId === area.id;

              return (
                <div
                  key={area.id}
                  className="p-[5px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[7px] shadow-xs space-y-[5px]"
                >
                  {/* Area Header */}
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                    {isEditingArea ? (
                      <div className="flex items-center gap-1 flex-1 min-w-0">
                        <input
                          type="text"
                          value={editingAreaName}
                          onChange={(e) => setEditingAreaName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveRenameArea(area.id);
                            }
                          }}
                          className="flex-1 p-1 bg-slate-50 dark:bg-slate-800 border border-emerald-500 rounded text-xs font-bold text-slate-900 dark:text-slate-100"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRenameArea(area.id)}
                          className="p-1 bg-emerald-600 text-white rounded cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAreaId(null)}
                          className="p-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
                            {area.name}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            ({area.subcategories.length})
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAreaId(area.id);
                              setEditingAreaName(area.name);
                            }}
                            className="p-1 text-slate-400 hover:text-emerald-600 cursor-pointer"
                            title="Rinomina Area"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteArea(area.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Elimina Area"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Subcategories inside Area */}
                  {area.subcategories.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic py-1 px-1">
                      Nessuna subcategoria in questa area.
                    </div>
                  ) : (
                    <div className="space-y-[3px]">
                      {area.subcategories.map((sub) => {
                        const isEditingSub =
                          editingSubTarget?.areaId === area.id &&
                          editingSubTarget?.oldName === sub;

                        return (
                          <div
                            key={sub}
                            className="p-1 px-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-[5px] flex items-center justify-between gap-2"
                          >
                            {isEditingSub ? (
                              <div className="flex items-center gap-1 flex-1 min-w-0">
                                <input
                                  type="text"
                                  value={editingSubNewName}
                                  onChange={(e) => setEditingSubNewName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveRenameSubcategory();
                                    }
                                  }}
                                  className="flex-1 p-1 bg-white dark:bg-slate-900 border border-emerald-500 rounded text-xs font-semibold text-slate-900 dark:text-slate-100"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={handleSaveRenameSubcategory}
                                  className="p-1 bg-emerald-600 text-white rounded cursor-pointer"
                                  title="Salva"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSubTarget(null)}
                                  className="p-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded cursor-pointer"
                                  title="Annulla"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedSubcategory(sub);
                                    setSelectedAreaFilter(area.id);
                                    setActiveTab('costs');
                                  }}
                                  className="font-semibold text-slate-800 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 truncate text-left cursor-pointer"
                                  title="Clicca per segnare una spesa in questa subcategoria"
                                >
                                  {sub}
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSubTarget({ areaId: area.id, oldName: sub });
                                      setEditingSubNewName(sub);
                                    }}
                                    className="p-1 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                                    title="Rinomina subcategoria"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSubcategory(area.id, sub)}
                                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                    title="Elimina subcategoria"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
