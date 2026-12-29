import React, { useState, useMemo } from 'react';
import { Batch, DailyRecord, ExpenseRecord, ExpenseCategory, FarmSettings } from '../types/poultry';
import { exportExpensesCSV, isExpenseForBatch } from '../lib/storage';
import { analyzeExpensesList, analyzeExpenseRow } from '../lib/expenseAnalyzer';
import { NumberInput } from './NumberInput';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  Download,
  DollarSign,
  TrendingDown,
  Wheat,
  Pill,
  Fuel,
  Zap,
  Home,
  Clock,
  CheckCircle2,
  FileSpreadsheet,
  Calendar,
  Trash2,
  Pencil,
  BarChart3
} from 'lucide-react';

interface ExpensesViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  settings: FarmSettings;
  onSaveExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  batches: Batch[];
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  batch,
  records,
  expenses,
  settings,
  onSaveExpense,
  onDeleteExpense,
  batches,
}) => {
  const [activeFilterCategory, setActiveFilterCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);

  // Form State
  const [category, setCategory] = useState<ExpenseCategory>('feed');
  const [itemName, setItemName] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState<string>('كيس (50 كغم)');
  const [unitPrice, setUnitPrice] = useState<number>(36500);
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'unpaid' | 'partial'>('paid');
  const [amountPaid, setAmountPaid] = useState<number>(36500);
  const [supplierName, setSupplierName] = useState<string>('');
  const [isGeneralExpense, setIsGeneralExpense] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  // Helper to get current HH:mm in 24hr format
  const getCurrentTimeHHMM = (): string => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  // Helper to normalize any time string (like "08:30 AM", "2:30 PM", "٠٢:٣٠", "14:30") to "HH:mm" for <input type="time">
  const normalizeToTimeInput = (timeStr?: string): string => {
    if (!timeStr) return getCurrentTimeHHMM();
    let clean = timeStr.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).trim();
    const isPM = /pm|م|مساء/i.test(clean);
    const isAM = /am|ص|صباح/i.test(clean);
    clean = clean.replace(/am|pm|ص|م|صباحاً|مساءً|صباح|مساء/gi, '').trim();

    const match = clean.match(/^(\d{1,2}):(\d{1,2})/);
    if (match) {
      let hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      if (isPM && hours < 12) hours += 12;
      if (isAM && hours === 12) hours = 0;
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
    return clean.length === 5 && clean.includes(':') ? clean : getCurrentTimeHHMM();
  };

  // Helper for displaying time cleanly with Arabic AM/PM
  const formatDisplayTime = (timeStr?: string): string => {
    if (!timeStr) return '';
    const hhmm = normalizeToTimeInput(timeStr);
    const parts = hhmm.split(':');
    if (parts.length < 2) return timeStr;
    const h = parseInt(parts[0], 10);
    const m = parts[1];
    const period = h >= 12 ? 'م' : 'ص';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${String(displayH).padStart(2, '0')}:${m} ${period}`;
  };

  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState<string>(getCurrentTimeHHMM());

  // Quick Time Editor Modal State (allows editing time of old or new expenses directly)
  const [quickTimeModalExpense, setQuickTimeModalExpense] = useState<ExpenseRecord | null>(null);
  const [quickTimeDate, setQuickTimeDate] = useState<string>('');
  const [quickTimeVal, setQuickTimeVal] = useState<string>('');

  const totalPrice = quantity * unitPrice;

  // Key Calculations
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const avgWeight = lastRecord ? lastRecord.averageWeightGrams : batch.initialWeightGrams;
  const totalLiveKg = (currentBirds * avgWeight) / 1000;

  // Filter expenses for this batch (or general distributed to this batch)
  const relevantExpenses = expenses.filter((e) => isExpenseForBatch(e, batch.id));

  const totalBatchCost = relevantExpenses.reduce((sum, e) => {
    if (e.batchId === 'general' && e.distribution && e.distribution[batch.id]) {
      return sum + (e.totalPrice * e.distribution[batch.id]) / 100;
    }
    return sum + (e.batchId === batch.id ? e.totalPrice : 0);
  }, 0);

  const costPerBird = currentBirds > 0 ? totalBatchCost / currentBirds : 0;
  const costPerKg = totalLiveKg > 0 ? totalBatchCost / totalLiveKg : 0;

  // Today's expense
  const todayStr = new Date().toISOString().split('T')[0];
  const todayExpense = relevantExpenses
    .filter((e) => e.date === todayStr)
    .reduce((sum, e) => sum + e.totalPrice, 0);

  // Category breakdowns
  const categoryTotals: { [key in ExpenseCategory]?: number } = {};
  relevantExpenses.forEach((e) => {
    categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.totalPrice;
  });

  const categoryLabels: { [key in ExpenseCategory]: { label: string; icon: string } } = {
    chicks: { label: 'شراء الصيصان', icon: '🐣' },
    feed: { label: 'الأعلاف', icon: '🌾' },
    bedding: { label: 'النشارة والفرشة', icon: '🪵' },
    medication: { label: 'الأدوية والعلاجات', icon: '💊' },
    vaccine: { label: 'اللقاحات', icon: '💉' },
    supplements: { label: 'الفيتامينات والمكملات', icon: '🧪' },
    water: { label: 'المياه والصرف', icon: '💧' },
    electricity: { label: 'الكهرباء والمولدة', icon: '⚡' },
    fuel: { label: 'الجاز والوقود', icon: '⛽' },
    heating: { label: 'التدفئة والمحروقات', icon: '🔥' },
    transport: { label: 'النقل والشحن', icon: '🚚' },
    labor: { label: 'أجور العمالة', icon: '👷' },
    cleaning: { label: 'التنظيف والتطهير', icon: '🧹' },
    maintenance: { label: 'صيانة وتصليحات', icon: '🏠' },
    equipment: { label: 'معدات ومستلزمات', icon: '🛠️' },
    packaging: { label: 'أكياس وتعبئة', icon: '📦' },
    general_farm: { label: 'مصاريف حقل عامة', icon: '🏢' },
    other: { label: 'أخرى', icon: '💵' },
  };

  const getDefaultUnitForCategory = (cat: ExpenseCategory): string => {
    switch (cat) {
      case 'feed':
        return 'كيس (50 كغم)';
      case 'heating':
      case 'fuel':
        return 'دبة غاز';
      case 'chicks':
        return 'صوص';
      case 'medication':
      case 'vaccine':
      case 'supplements':
        return 'عبوة / علبة';
      case 'water':
        return 'لتر / تنكة';
      case 'bedding':
        return 'بالة / طن';
      default:
        return 'وحدة';
    }
  };

  const handleOpenAddModal = (defaultCat?: ExpenseCategory) => {
    setEditingExpenseId(null);
    const chosenCat = defaultCat || (activeFilterCategory !== 'all' ? (activeFilterCategory as ExpenseCategory) : 'feed');
    setCategory(chosenCat);
    setUnit(getDefaultUnitForCategory(chosenCat));
    setItemName('');
    setQuantity(1);
    setUnitPrice(0);
    setAmountPaid(0);
    setPaymentStatus('paid');
    setSupplierName('');
    setNotes('');
    setIsGeneralExpense(false);
    setDate(new Date().toISOString().split('T')[0]);
    setTime(getCurrentTimeHHMM());
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (exp: ExpenseRecord) => {
    setEditingExpenseId(exp.id);
    setCategory(exp.category);
    setItemName(exp.itemName);
    setQuantity(exp.quantity);
    setUnit(exp.unit);
    setUnitPrice(exp.unitPrice);
    setPaymentStatus(exp.paymentStatus);
    setAmountPaid(exp.amountPaid);
    setSupplierName(exp.supplierName || '');
    setIsGeneralExpense(exp.batchId === 'general');
    setNotes(exp.notes || '');
    setDate(exp.date);
    setTime(normalizeToTimeInput(exp.time));
    setIsAddModalOpen(true);
  };

  const handleOpenQuickTimeModal = (exp: ExpenseRecord) => {
    setQuickTimeModalExpense(exp);
    setQuickTimeDate(exp.date);
    setQuickTimeVal(normalizeToTimeInput(exp.time));
  };

  const handleSaveQuickTime = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTimeModalExpense) return;

    const updatedExpense: ExpenseRecord = {
      ...quickTimeModalExpense,
      date: quickTimeDate,
      time: quickTimeVal,
    };

    onSaveExpense(updatedExpense);
    setQuickTimeModalExpense(null);
  };

  const handleDeleteExpense = (exp: ExpenseRecord) => {
    if (window.confirm(`هل أنت متأكد من مسح فاتورة "${exp.itemName}" بقيمة ${exp.totalPrice.toLocaleString()} ${settings.currencySymbol}؟`)) {
      onDeleteExpense(exp.id);
    }
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();

    const expenseId = editingExpenseId || `EXP-${Date.now()}`;
    const originalExpense = editingExpenseId ? expenses.find((e) => e.id === editingExpenseId) : undefined;

    const newExpense: ExpenseRecord = {
      id: expenseId,
      batchId: isGeneralExpense ? 'general' : (originalExpense ? originalExpense.batchId : batch.id),
      date,
      time: normalizeToTimeInput(time),
      category,
      itemName: itemName || categoryLabels[category].label,
      quantity,
      unit,
      unitPrice,
      totalPrice,
      paymentStatus,
      amountPaid: paymentStatus === 'paid' ? totalPrice : amountPaid,
      amountDue: paymentStatus === 'paid' ? 0 : totalPrice - amountPaid,
      supplierName,
      distribution: isGeneralExpense ? { [batch.id]: 100 } : undefined,
      notes,
      isConsumed: true,
      auditLog: originalExpense?.auditLog,
    };

    onSaveExpense(newExpense);
    setIsAddModalOpen(false);
    setEditingExpenseId(null);
  };

  const handleDownloadCSV = () => {
    const csv = exportExpensesCSV(batch.id);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `مصروفات_الوجبة_${batch.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredExpenses = relevantExpenses.filter((e) => {
    const matchesCategory = activeFilterCategory === 'all' || e.category === activeFilterCategory;
    const q = searchTerm.trim();
    const matchesSearch =
      !q ||
      e.itemName.includes(q) ||
      (e.notes && e.notes.includes(q)) ||
      (e.supplierName && e.supplierName.includes(q)) ||
      e.date.includes(q);
    return matchesCategory && matchesSearch;
  });

  const filteredBreakdown = useMemo(
    () =>
      analyzeExpensesList(filteredExpenses, {
        batch,
        categoryFilter: activeFilterCategory,
      }),
    [filteredExpenses, batch, activeFilterCategory]
  );

  const allExpensesBreakdown = useMemo(
    () =>
      analyzeExpensesList(relevantExpenses, {
        batch,
        categoryFilter: 'all',
      }),
    [relevantExpenses, batch]
  );

  const filteredPaidTotal = useMemo(
    () =>
      filteredExpenses.reduce(
        (sum, e) => sum + (e.paymentStatus === 'paid' ? e.totalPrice : Number(e.amountPaid) || 0),
        0
      ),
    [filteredExpenses]
  );

  const filteredDueTotal = useMemo(
    () =>
      filteredExpenses.reduce(
        (sum, e) => sum + (e.paymentStatus === 'paid' ? 0 : Math.max(0, Number(e.amountDue) || e.totalPrice - (Number(e.amountPaid) || 0))),
        0
      ),
    [filteredExpenses]
  );

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>💰 نظام المصروفات والتكاليف الحقلية</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              Farm Expense Manager
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            إدارة مالية دقيقة لكل دينار يُصرف، مع حساب تكلفة الطير والكيلو وفصل الشراء عن الاستهلاك.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleOpenAddModal()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold rounded-xl text-xs sm:text-sm shadow-lg shadow-emerald-900/30 transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>➕ إضافة مصروف جديد</span>
          </button>
          <button
            onClick={handleDownloadCSV}
            className="p-2 sm:px-3 sm:py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-400 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            title="تصدير كشف المصروفات Excel"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span className="hidden sm:inline">تصدير CSV</span>
          </button>
        </div>
      </div>

      {/* Main Financial Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">إجمالي تكلفة الوجبة حتى اليوم</span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">
            {totalBatchCost.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">{settings.currencySymbol} ({relevantExpenses.length} حركة صرف)</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">تكلفة الطير الحي الحالي</span>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono">
            {Math.round(costPerBird).toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">{settings.currencySymbol} / طير (بناءً على {currentBirds.toLocaleString()} طير)</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">تكلفة إنتاج 1 كغم لحم حي</span>
          <div className="text-2xl sm:text-3xl font-black text-amber-300 font-mono">
            {Math.round(costPerKg).toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">{settings.currencySymbol} / كغم (وزن حالي {avgWeight}غ)</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">مصروفات اليوم</span>
          <div className="text-2xl sm:text-3xl font-black text-cyan-300 font-mono">
            {todayExpense.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">{settings.currencySymbol} في تاريخ اليوم</span>
        </div>
      </div>

      {/* Category Quick Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setActiveFilterCategory('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition ${
            activeFilterCategory === 'all'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          الكل ({relevantExpenses.length})
        </button>
        {Object.entries(categoryLabels).map(([key, cat]) => {
          const total = categoryTotals[key as ExpenseCategory] || 0;
          if (total === 0) return null;
          return (
            <button
              key={key}
              onClick={() => setActiveFilterCategory(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition flex items-center gap-1.5 ${
                activeFilterCategory === key
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
              <span className="text-[10px] opacity-75 font-mono">({Math.round(total / 1000)}k)</span>
            </button>
          );
        })}
      </div>

      {/* 📊 SMART CATEGORY & QUANTITY BREAKDOWN SUMMARY (Always visible right under category buttons!) */}
      {filteredExpenses.length > 0 && (activeFilterCategory !== 'all' || searchTerm.trim() !== '') ? (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-emerald-500/40 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-sm sm:text-base text-white flex items-center gap-1.5 flex-wrap">
                  <span>
                    مجموع وتفصيل:{' '}
                    {activeFilterCategory === 'all'
                      ? 'نتائج البحث'
                      : `${categoryLabels[activeFilterCategory as ExpenseCategory]?.icon || ''} ${
                          categoryLabels[activeFilterCategory as ExpenseCategory]?.label || activeFilterCategory
                        }`}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-emerald-300 font-mono">
                    {filteredBreakdown.totalEntries} فاتورة
                  </span>
                </h3>
                {filteredBreakdown.headlineText && (
                  <p className="text-xs text-emerald-300 font-bold mt-0.5 leading-relaxed">
                    {filteredBreakdown.headlineText}
                  </p>
                )}
              </div>
            </div>

            <div className="bg-slate-950/90 border border-emerald-500/40 rounded-xl px-3.5 py-2 text-right sm:text-left shrink-0">
              <span className="text-[10px] text-slate-400 block">إجمالي المبلغ المصروف</span>
              <strong className="text-lg sm:text-xl font-black font-mono text-emerald-400">
                {Math.round(filteredBreakdown.totalCost).toLocaleString()} {settings.currencySymbol}
              </strong>
              {filteredDueTotal > 0 && (
                <span className="text-[10px] text-amber-300 block font-mono">
                  واصل: {Math.round(filteredPaidTotal).toLocaleString()} | دين: {Math.round(filteredDueTotal).toLocaleString()}
                </span>
              )}
            </div>
          </div>

          {/* Grouped Sub-items Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredBreakdown.groups.map((grp) => (
              <div
                key={grp.groupKey}
                className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-emerald-500/50 transition flex items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-white truncate">{grp.label}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {grp.entriesCount} {grp.entriesCount === 1 ? 'سجل' : 'سجلات'} •{' '}
                    <span className="text-amber-300 font-bold">
                      {Math.round(grp.totalCost).toLocaleString()} {settings.currencySymbol}
                    </span>
                  </div>
                </div>
                <div className="text-left shrink-0 bg-emerald-950/60 border border-emerald-500/40 rounded-lg px-2.5 py-1.5">
                  <div className="text-sm sm:text-base font-black text-emerald-300 font-mono leading-tight">
                    {grp.totalQuantity.toLocaleString()} <span className="text-[11px] font-bold">{grp.unit}</span>
                  </div>
                  {grp.totalTonEquivalent !== undefined && grp.totalTonEquivalent > 0 && (
                    <div className="text-[10px] text-cyan-300 font-mono">
                      ({grp.totalTonEquivalent} طن)
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : relevantExpenses.length > 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>ملخص سريع للكميات:</span>
            </span>
            {allExpensesBreakdown.feedTotalBags !== undefined && (
              <button
                type="button"
                onClick={() => setActiveFilterCategory('feed')}
                className="px-2.5 py-1 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-emerald-300 font-bold transition"
              >
                🌾 العلف: {allExpensesBreakdown.feedTotalBags.toLocaleString()} كيس ({allExpensesBreakdown.feedTotalTons} طن)
              </button>
            )}
            {allExpensesBreakdown.gasTotalCylinders !== undefined && (
              <button
                type="button"
                onClick={() => setActiveFilterCategory(categoryTotals.heating ? 'heating' : 'fuel')}
                className="px-2.5 py-1 rounded-xl bg-amber-950/70 hover:bg-amber-900/70 border border-amber-500/40 text-amber-300 font-bold transition"
              >
                ⛽ الغاز: {allExpensesBreakdown.gasTotalCylinders.toLocaleString()} دبة
              </button>
            )}
          </div>
          <span className="text-[11px] text-slate-400">
            اختر أي قسم من الأعلى لعرض مجموعه وتوزيع كمياته بالتفصيل
          </span>
        </div>
      ) : null}

      {/* Expense List and Search */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-slate-400" />
            <h3 className="font-bold text-base text-white">سجل الفواتير والمصروفات</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
              {filteredExpenses.length} مصروف
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="بحث بالمادة أو المورد أو التاريخ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">التاريخ والوقت</th>
                <th className="py-2.5 px-3">الفئة</th>
                <th className="py-2.5 px-3">اسم المادة / المصروف</th>
                <th className="py-2.5 px-3">الكمية</th>
                <th className="py-2.5 px-3">سعر الوحدة</th>
                <th className="py-2.5 px-3">الإجمالي</th>
                <th className="py-2.5 px-3">حالة الدفع</th>
                <th className="py-2.5 px-3">المورد</th>
                <th className="py-2.5 px-3 text-center">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    لا توجد فواتير أو مصروفات مسجلة
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => {
                  const analyzed = analyzeExpenseRow(exp, batch.id);
                  return (
                  <tr key={exp.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="flex flex-col">
                          <span className="text-xs text-slate-200 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                            {exp.date}
                          </span>
                          <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-emerald-500 shrink-0" />
                            {formatDisplayTime(exp.time)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenQuickTimeModal(exp)}
                          className="p-1 rounded-lg bg-slate-800 hover:bg-emerald-950 text-slate-400 hover:text-emerald-400 border border-slate-700/80 transition"
                          title="تعديل وقت وتاريخ هذا المصروف"
                        >
                          <Clock className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700">
                        {categoryLabels[exp.category]?.icon} {categoryLabels[exp.category]?.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-white max-w-xs truncate">
                      {exp.itemName}
                      {exp.notes && (
                        <span className="block text-[10px] font-normal text-slate-400 truncate">
                          {exp.notes}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-200 whitespace-nowrap">
                      <div>{exp.quantity} {exp.unit}</div>
                      {(analyzed.wasSmartParsed || (exp.category === 'feed' && analyzed.tonEquivalent)) && (
                        <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-bold">
                          المجموع: {analyzed.parsedQuantity} {analyzed.parsedUnit}
                          {analyzed.tonEquivalent ? ` (${analyzed.tonEquivalent} طن)` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-300">
                      {exp.unitPrice.toLocaleString()} {settings.currencySymbol}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-400 text-sm">
                      {exp.totalPrice.toLocaleString()} {settings.currencySymbol}
                    </td>
                    <td className="py-2.5 px-3">
                      {exp.paymentStatus === 'paid' ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-medium">
                          مدفوع بالكامل
                        </span>
                      ) : exp.paymentStatus === 'partial' ? (
                        <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 font-medium">
                          متبقي دين ({exp.amountDue.toLocaleString()})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800 font-medium">
                          دين آجل (غير مدفوع)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{exp.supplierName || '—'}</td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenQuickTimeModal(exp)}
                          className="px-2 py-1 rounded-lg bg-blue-950/70 hover:bg-blue-900 text-blue-300 border border-blue-800/80 font-bold transition flex items-center gap-1 text-[11px] shadow-xs active:scale-95"
                          title="تعديل وقت وتاريخ الصرف فقط"
                        >
                          <Clock className="w-3.5 h-3.5 text-blue-400" />
                          <span>الوقت</span>
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(exp)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/80 font-bold transition flex items-center gap-1 text-[11px] shadow-xs active:scale-95"
                          title="تعديل بيانات وسعر وتوقيت هذه الفاتورة"
                        >
                          <Pencil className="w-3.5 h-3.5 text-emerald-400" />
                          <span>تعديل</span>
                        </button>
                        <button
                          onClick={() => handleDeleteExpense(exp)}
                          className="px-2.5 py-1 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/80 font-bold transition flex items-center gap-1 text-[11px] shadow-xs active:scale-95"
                          title="مسح وحذف هذه الفاتورة نهائياً"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          <span>مسح</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
            {filteredExpenses.length > 0 && (
              <tfoot className="bg-slate-950/90 border-t-2 border-emerald-600/40 font-bold text-xs">
                <tr>
                  <td colSpan={3} className="py-3 px-3 text-emerald-300">
                    📊 المجموع الكلي ({filteredBreakdown.totalEntries} حركة)
                  </td>
                  <td className="py-3 px-3 font-mono text-cyan-300 whitespace-nowrap">
                    {activeFilterCategory === 'feed' && filteredBreakdown.feedTotalBags !== undefined
                      ? `${filteredBreakdown.feedTotalBags.toLocaleString()} كيس (${filteredBreakdown.feedTotalTons} طن)`
                      : (activeFilterCategory === 'heating' || activeFilterCategory === 'fuel') &&
                        filteredBreakdown.gasTotalCylinders !== undefined
                      ? `${filteredBreakdown.gasTotalCylinders.toLocaleString()} دبة غاز`
                      : filteredBreakdown.groups.length === 1
                      ? `${filteredBreakdown.groups[0].totalQuantity.toLocaleString()} ${filteredBreakdown.groups[0].unit}`
                      : `${filteredBreakdown.groups.length} أصناف`}
                  </td>
                  <td className="py-3 px-3 text-slate-500">—</td>
                  <td className="py-3 px-3 font-mono text-emerald-400 text-sm whitespace-nowrap">
                    {Math.round(filteredBreakdown.totalCost).toLocaleString()} {settings.currencySymbol}
                  </td>
                  <td colSpan={3} className="py-3 px-3 text-[11px] text-slate-300">
                    {filteredDueTotal > 0 ? (
                      <span>
                        مدفوع: <strong className="text-emerald-400 font-mono">{Math.round(filteredPaidTotal).toLocaleString()}</strong> | متبقي دين:{' '}
                        <strong className="text-amber-300 font-mono">{Math.round(filteredDueTotal).toLocaleString()}</strong>
                      </span>
                    ) : (
                      <span className="text-emerald-400">مدفوع بالكامل ✅</span>
                    )}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  <span>{editingExpenseId ? '✏️ تعديل الفاتورة والمصروف' : '➕ تسجيل فاتورة أو مصروف جديد'}</span>
                </h3>
                {editingExpenseId && (
                  <p className="text-[11px] text-emerald-400 font-mono mt-0.5">
                    رقم الفاتورة: {editingExpenseId}
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingExpenseId(null);
                }}
                className="text-slate-400 hover:text-white text-lg font-bold p-1 rounded-lg hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              {/* Date & Time of Expense (تاريخ ووقت الصرف المسجل) */}
              <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    <span>توقيت وتاريخ صرف الفاتورة</span>
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/80 px-2.5 py-0.5 rounded-md border border-emerald-900">
                    {editingExpenseId ? 'تعديل توقيت مسجل سابقاً' : 'تسجيل توقيت جديد'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* التاريخ */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-slate-300 font-medium flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>تاريخ الصرف</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setDate(new Date().toISOString().split('T')[0])}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 transition"
                      >
                        اليوم
                      </button>
                    </div>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  {/* الوقت */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-slate-300 font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>وقت الصرف المسجل</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setTime(getCurrentTimeHHMM())}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 transition"
                      >
                        الوقت الآن
                      </button>
                    </div>
                    <input
                      type="time"
                      required
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Time Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-slate-400">توقيتات سريعة:</span>
                  {[
                    { label: 'صباحاً', time: '08:00' },
                    { label: 'ظهراً', time: '12:00' },
                    { label: 'عصراً', time: '16:00' },
                    { label: 'مساءً', time: '19:30' },
                    { label: 'ليلاً', time: '22:00' },
                  ].map((preset) => (
                    <button
                      key={preset.time}
                      type="button"
                      onClick={() => setTime(preset.time)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono transition border ${
                        time === preset.time
                          ? 'bg-emerald-600 text-white border-emerald-500 font-bold'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {preset.label} ({preset.time})
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">فئة المصروف</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const nextCat = e.target.value as ExpenseCategory;
                      setCategory(nextCat);
                      if (!editingExpenseId) {
                        setUnit(getDefaultUnitForCategory(nextCat));
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {Object.entries(categoryLabels).map(([key, cat]) => (
                      <option key={key} value={key}>
                        {cat.icon} {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">اسم المادة / الوصف</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: علف نامي 21%، نشارة خشب، جاز..."
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">الكمية</label>
                  <NumberInput
                    min="0.1"
                    step="any"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">الوحدة</label>
                  <input
                    type="text"
                    required
                    placeholder="كيس، لتر، طن، صوص..."
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">سعر الوحدة ({settings.currencySymbol})</label>
                  <NumberInput
                    min="0"
                    step="any"
                    required
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">الإجمالي المحسوب آلياً:</span>
                <span className="text-lg font-bold text-emerald-400 font-mono">
                  {totalPrice.toLocaleString()} {settings.currencySymbol}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">حالة السداد</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="paid">مدفوع نقداً بالكامل (Paid)</option>
                    <option value="unpaid">دين آجل / غير مدفوع (Due)</option>
                    <option value="partial">مدفوع جزئياً (Partial)</option>
                  </select>
                </div>

                {paymentStatus === 'partial' && (
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">المبلغ المدفوع حالياً</label>
                    <NumberInput
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                    />
                  </div>
                )}

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">اسم المورد أو المعمل (اختياري)</label>
                  <input
                    type="text"
                    placeholder="مثال: شركة الواحة، مذخر الأمل..."
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="generalCheck"
                  checked={isGeneralExpense}
                  onChange={(e) => setIsGeneralExpense(e.target.checked)}
                  className="rounded bg-slate-950 border-slate-700 text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="generalCheck" className="text-xs text-slate-300">
                  مصروف عام للحقل (مثل صيانة وتصليحات) يُوزع بنسبة على الوجبات
                </label>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">ملاحظات الفاتورة</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="رقم الفاتورة أو شروط التوصيل..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingExpenseId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/40 transition active:scale-95"
                >
                  {editingExpenseId ? 'حفظ التعديلات على الفاتورة' : 'حفظ الفاتورة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Time Adjustment Modal (تعديل سريع لتوقيت وتاريخ أي مصروف مسجل قديم أو حديث) */}
      {quickTimeModalExpense && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-400" />
                  <span>تعديل توقيت المصروف المسجل</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate max-w-xs font-medium">
                  {quickTimeModalExpense.itemName} ({quickTimeModalExpense.totalPrice.toLocaleString()} {settings.currencySymbol})
                </p>
              </div>
              <button
                onClick={() => setQuickTimeModalExpense(null)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1 rounded-lg hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuickTime} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>تاريخ الفاتورة / المصروف</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickTimeDate(new Date().toISOString().split('T')[0])}
                    className="text-[10px] text-emerald-400 hover:text-emerald-300 transition"
                  >
                    اليوم
                  </button>
                </div>
                <input
                  type="date"
                  required
                  value={quickTimeDate}
                  onChange={(e) => setQuickTimeDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>وقت الصرف المسجل</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickTimeVal(getCurrentTimeHHMM())}
                    className="text-[10px] text-emerald-400 hover:text-emerald-300 transition"
                  >
                    الوقت الآن
                  </button>
                </div>
                <input
                  type="time"
                  required
                  value={quickTimeVal}
                  onChange={(e) => setQuickTimeVal(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {/* Quick presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-slate-400">توقيتات سريعة:</span>
                {[
                  { label: 'صباحاً', time: '08:00' },
                  { label: 'ظهراً', time: '12:00' },
                  { label: 'عصراً', time: '16:00' },
                  { label: 'مساءً', time: '19:30' },
                  { label: 'ليلاً', time: '22:00' },
                ].map((preset) => (
                  <button
                    key={preset.time}
                    type="button"
                    onClick={() => setQuickTimeVal(preset.time)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-mono transition border ${
                      quickTimeVal === preset.time
                        ? 'bg-emerald-600 text-white border-emerald-500 font-bold'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {preset.label} ({preset.time})
                  </button>
                ))}
              </div>

              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
                <span>💡</span>
                <span>سيتم تحديث توقيت هذا المصروف فوراً وحفظه محلياً وعلى السحابة.</span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setQuickTimeModalExpense(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/40 transition active:scale-95 flex items-center gap-1.5"
                >
                  <Clock className="w-4 h-4" />
                  <span>حفظ الوقت الجديد</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
