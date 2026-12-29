import React, { useState, useMemo } from 'react';
import {
  Batch,
  DailyRecord,
  ExpenseRecord,
  SaleRecord,
  SaleInvoice,
  CrateBundleItem,
  ManureSaleRecord,
  FarmSettings,
  BuyerContact,
  AggregatedBuyerSummary,
} from '../types/poultry';
import {
  getAllBuyersAggregated,
  saveBuyerContact,
  deleteBuyerContact,
  restoreAllDeletedBuyers,
  getDeletedBuyerIdsCount,
  isExpenseForBatch,
} from '../lib/storage';
import { NumberInput } from './NumberInput';
import { analyzeExpensesList, analyzeExpenseRow } from '../lib/expenseAnalyzer';
import {
  DollarSign,
  TrendingUp,
  Scale,
  Award,
  CheckCircle,
  FileSpreadsheet,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  Printer,
  Truck,
  AlertCircle,
  Receipt,
  Phone,
  PhoneCall,
  PhoneOff,
  Sparkles,
  Lock,
  Unlock,
  Layers,
  Sliders,
  Check,
  ChevronDown,
  ChevronUp,
  Users,
  UserPlus,
  Copy,
  RotateCcw,
  Filter,
} from 'lucide-react';

interface SalesEconomicsViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  settings: FarmSettings;
  saleInvoices?: SaleInvoice[];
  manureSales?: ManureSaleRecord[];
  isRecordsLocked?: boolean;
  onToggleRecordsLock?: (locked: boolean) => void;
  onSaveSale: (sale: SaleRecord) => void;
  onSaveSaleInvoice?: (invoice: SaleInvoice) => void;
  onDeleteSaleInvoice?: (id: string) => void;
  onSaveManureSale?: (sale: ManureSaleRecord) => void;
  onDeleteManureSale?: (id: string) => void;
  onCompleteBatch?: (batchId: string, notes?: string) => void;
  onOpenNewBatchModal?: () => void;
  onShowWhyModal: (title: string, reason: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const SalesEconomicsView: React.FC<SalesEconomicsViewProps> = ({
  batch,
  records,
  expenses,
  settings,
  saleInvoices = [],
  manureSales = [],
  isRecordsLocked,
  onToggleRecordsLock,
  onSaveSale,
  onSaveSaleInvoice,
  onDeleteSaleInvoice,
  onSaveManureSale,
  onDeleteManureSale,
  onCompleteBatch,
  onOpenNewBatchModal,
}) => {
  const recordsLocked =
    typeof isRecordsLocked === 'boolean'
      ? isRecordsLocked
      : typeof batch.isRecordsLocked === 'boolean'
      ? batch.isRecordsLocked
      : batch.status === 'completed' || batch.status === 'archived';
  // Primary Tabs:
  // 1. 'invoices': قائمة وصولات البيع ووزن الصناديق (الصفاط) - Default top view!
  // 2. 'hall_details': تفاصيل الحقل الكاملة وتوقعات الربح والجدوى
  // 3. 'manure': مبيعات روث الدجاج / الدرج والسماد
  // 4. 'buyers': قائمة المشترين والتجار ودليل الاتصال للتسويق
  const [activeTab, setActiveTab] = useState<'invoices' | 'hall_details' | 'manure' | 'buyers'>('invoices');
  const [selectedExpenseCategory, setSelectedExpenseCategory] = useState<string | null>(null);

  const expenseCategoryLabels: Record<string, string> = {
    chicks: '🐣 شراء الصيصان',
    feed: '🌾 العلف',
    bedding: '🪵 النشارة والفرشة',
    medication: '💊 الأدوية والعلاجات',
    vaccine: '💉 اللقاحات',
    supplements: '🧪 الفيتامينات',
    water: '💧 الماء',
    electricity: '⚡ الكهرباء',
    fuel: '⛽ المحروقات والغاز',
    heating: '🔥 التدفئة',
    transport: '🚚 النقل',
    labor: '👷 العمالة',
    cleaning: '🧹 التنظيف والتطهير',
    maintenance: '🏠 الصيانة',
    equipment: '🛠️ المعدات',
    general_farm: '🏢 مصاريف عامة',
    other: '💵 أخرى',
  };

  const filteredExpensesForCategory = useMemo(() => {
    if (!selectedExpenseCategory) return [];
    return expenses.filter(
      (e) => isExpenseForBatch(e, batch.id) && e.category === selectedExpenseCategory
    );
  }, [expenses, batch.id, selectedExpenseCategory]);

  const selectedCategoryBreakdown = useMemo(() => {
    if (!selectedExpenseCategory) {
      return {
        totalCost: 0,
        totalEntries: 0,
        groups: [],
        rows: [],
        headlineText: '',
      };
    }
    return analyzeExpensesList(filteredExpensesForCategory, {
      batch,
      categoryFilter: selectedExpenseCategory,
    });
  }, [filteredExpensesForCategory, batch, selectedExpenseCategory]);

  const aggregatedExpenseItemsForCategory = useMemo(() => {
    return selectedCategoryBreakdown.groups.map((grp) => ({
      name: grp.label,
      totalQuantity: grp.totalQuantity,
      unit: grp.unit,
      totalTonEquivalent: grp.totalTonEquivalent,
      totalCost: grp.totalCost,
      count: grp.entriesCount,
    }));
  }, [selectedCategoryBreakdown]);

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentFlockAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);

  // Initial live birds in hall before sales invoices
  const initialChicks = batch.initialChicksCount || 0;
  const totalFlockMortality = records.reduce((s, r) => s + (r.mortalityCount || 0) + (r.cullsCount || 0), 0);
  const totalFlockConsumption = records.reduce((s, r) => s + (r.consumptionCount || 0), 0);
  const preSalesLiveBirds = Math.max(0, initialChicks - totalFlockMortality - totalFlockConsumption);

  // Latest recorded average weight from daily records
  const recordsWithWeight = [...records].filter(
    (r) => r.averageWeightGrams && r.averageWeightGrams > 0
  );
  const latestWeightRecord =
    recordsWithWeight.length > 0
      ? recordsWithWeight[recordsWithWeight.length - 1]
      : undefined;

  const currentAverageWeightKg = latestWeightRecord
    ? Math.round((latestWeightRecord.averageWeightGrams / 1000) * 1000) / 1000
    : lastRecord?.averageWeightGrams
    ? Math.round((lastRecord.averageWeightGrams / 1000) * 1000) / 1000
    : Math.round(((batch.initialWeightGrams || 42) / 1000) * 1000) / 1000;

  // Actual total expenses for current batch
  const totalCostActual = useMemo(() => {
    return expenses
      .filter((e) => isExpenseForBatch(e, batch.id))
      .reduce((sum, e) => {
        if (e.batchId === 'general' && e.distribution && e.distribution[batch.id]) {
          return sum + (e.totalPrice * e.distribution[batch.id]) / 100;
        }
        return sum + (e.batchId === batch.id ? e.totalPrice : 0);
      }, 0);
  }, [expenses, batch.id]);

  // Expenses breakdown by category
  const expensesByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    expenses
      .filter((e) => isExpenseForBatch(e, batch.id))
      .forEach((e) => {
        let amount = e.totalPrice;
        if (e.batchId === 'general' && e.distribution && e.distribution[batch.id]) {
          amount = (e.totalPrice * e.distribution[batch.id]) / 100;
        }
        map[e.category] = (map[e.category] || 0) + amount;
      });
    return map;
  }, [expenses, batch.id]);

  // Invoices for this batch
  const batchInvoices = useMemo(() => {
    return (saleInvoices || []).filter((inv) => inv.batchId === batch.id);
  }, [saleInvoices, batch.id]);

  // Manure sales for this batch
  const batchManureSales = useMemo(() => {
    return (manureSales || []).filter((m) => m.batchId === batch.id);
  }, [manureSales, batch.id]);

  // Chicken Invoices Aggregations
  const totalBirdsSoldInInvoices = useMemo(() => {
    return batchInvoices.reduce((sum, inv) => sum + (inv.birdsCount || 0), 0);
  }, [batchInvoices]);

  const remainingBirdsInHall = Math.max(0, preSalesLiveBirds - totalBirdsSoldInInvoices);
  const isFlockSoldOut = remainingBirdsInHall === 0 && preSalesLiveBirds > 0;

  const totalInvoicesGrossRevenue = useMemo(() => {
    return batchInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
  }, [batchInvoices]);

  const totalInvoicesCashReceived = useMemo(() => {
    return batchInvoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0);
  }, [batchInvoices]);

  const totalInvoicesOutstandingDebt = useMemo(() => {
    return batchInvoices.reduce((sum, inv) => sum + (inv.amountDue || 0), 0);
  }, [batchInvoices]);

  const totalWeightSoldKg = useMemo(() => {
    const raw = batchInvoices.reduce((sum, inv) => sum + (inv.totalWeightKg || 0), 0);
    return Math.round(raw * 100) / 100;
  }, [batchInvoices]);

  // Overall Field Average Weight per Bird from Sales ("معدل الوزن الكلي للحقل")
  const overallFieldAverageWeightKg =
    totalBirdsSoldInInvoices > 0 ? totalWeightSoldKg / totalBirdsSoldInInvoices : 0;
  const overallFieldAverageWeightGrams = Math.round(overallFieldAverageWeightKg * 1000);

  // Manure Sales Aggregations
  const totalManureRevenue = useMemo(() => {
    return batchManureSales.reduce((sum, m) => sum + (m.totalAmount || 0), 0);
  }, [batchManureSales]);

  const totalManureCashReceived = useMemo(() => {
    return batchManureSales.reduce((sum, m) => sum + (m.amountPaid || 0), 0);
  }, [batchManureSales]);

  const totalManureOutstandingDebt = useMemo(() => {
    return batchManureSales.reduce((sum, m) => sum + (m.amountDue || 0), 0);
  }, [batchManureSales]);

  // Combined Farm Economics (الدجاج + روث الدجاج / الدرج)
  const totalCombinedRevenue = totalInvoicesGrossRevenue + totalManureRevenue;
  const totalCombinedCashReceived = totalInvoicesCashReceived + totalManureCashReceived;
  const totalCombinedDebt = totalInvoicesOutstandingDebt + totalManureOutstandingDebt;

  // Final Net Profit calculations
  const finalNetProfitExpected = totalCombinedRevenue - totalCostActual;
  const finalNetCashProfitCurrent = totalCombinedCashReceived - totalCostActual;

  // Unit costs
  const costPerLiveBird = preSalesLiveBirds > 0 ? totalCostActual / preSalesLiveBirds : 0;
  const totalLiveBiomassKg = preSalesLiveBirds * currentAverageWeightKg;
  const costPerKgMeat = totalLiveBiomassKg > 0 ? totalCostActual / totalLiveBiomassKg : 0;

  // European Production Efficiency Factor (EPEF)
  const livabilityPercent =
    initialChicks > 0
      ? Math.max(0, ((initialChicks - totalFlockMortality) / initialChicks) * 100)
      : 0;
  const totalFeedKg = records.reduce((s, r) => s + (r.feedIntakeKg || 0), 0);
  const totalLiveWeightSoldOrHarvested =
    totalWeightSoldKg > 0 ? totalWeightSoldKg : totalLiveBiomassKg;
  const calculatedFcr =
    totalLiveWeightSoldOrHarvested > 0 && totalFeedKg > 0 ? totalFeedKg / totalLiveWeightSoldOrHarvested : 0;
  const epefWeightGrams =
    isFlockSoldOut && overallFieldAverageWeightKg > 0
      ? overallFieldAverageWeightKg * 1000
      : currentAverageWeightKg * 1000;
  const epef =
    currentFlockAge > 0 && calculatedFcr > 0
      ? Math.round(
          ((livabilityPercent * epefWeightGrams) /
            (currentFlockAge * calculatedFcr * 10))
        )
      : 0;

  // Search & Filter state for Invoices
  const [invoiceSearchTerm, setInvoiceSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    let list = [...batchInvoices];
    if (statusFilter !== 'all') {
      list = list.filter((inv) => inv.paymentStatus === statusFilter);
    }
    if (invoiceSearchTerm.trim()) {
      const q = invoiceSearchTerm.toLowerCase();
      list = list.filter(
        (inv) =>
          inv.customerName.toLowerCase().includes(q) ||
          (inv.customerPhone && inv.customerPhone.includes(q)) ||
          inv.invoiceNumber.toLowerCase().includes(q) ||
          (inv.weighbridgeSlipNumber && inv.weighbridgeSlipNumber.toLowerCase().includes(q)) ||
          (inv.truckNumber && inv.truckNumber.toLowerCase().includes(q)) ||
          (inv.notes && inv.notes.toLowerCase().includes(q)) ||
          inv.date.includes(q)
      );
    }
    return list;
  }, [batchInvoices, statusFilter, invoiceSearchTerm]);

  // ============================================================
  // 📞 BUYERS DIRECTORY & CROSS-BATCH AGGREGATION STATE
  // ============================================================
  const [buyersRefreshKey, setBuyersRefreshKey] = useState<number>(0);
  const [buyersScope, setBuyersScope] = useState<'all_batches' | 'current_batch'>('all_batches');
  const [buyerSearchQuery, setBuyerSearchQuery] = useState<string>('');
  const [buyerTypeFilter, setBuyerTypeFilter] = useState<'all' | 'chicken' | 'manure' | 'both'>('all');
  const [buyerStatusFilter, setBuyerStatusFilter] = useState<'all' | 'not_contacted' | 'called' | 'agreed' | 'busy' | 'no_answer'>('all');
  const [copiedPhoneBuyerId, setCopiedPhoneBuyerId] = useState<string | null>(null);

  // Modals for Buyer Directory
  const [isBuyerModalOpen, setIsBuyerModalOpen] = useState<boolean>(false);
  const [editingBuyer, setEditingBuyer] = useState<AggregatedBuyerSummary | BuyerContact | null>(null);
  const [buyerFormName, setBuyerFormName] = useState<string>('');
  const [buyerFormPhone, setBuyerFormPhone] = useState<string>('');
  const [buyerFormType, setBuyerFormType] = useState<'chicken' | 'manure' | 'both'>('chicken');
  const [buyerFormStatus, setBuyerFormStatus] = useState<'not_contacted' | 'called' | 'agreed' | 'busy' | 'no_answer'>('not_contacted');
  const [buyerFormNotes, setBuyerFormNotes] = useState<string>('');

  // Delete & Clear Confirmation Modals
  const [deleteBuyerTarget, setDeleteBuyerTarget] = useState<AggregatedBuyerSummary | null>(null);
  const [showClearContactedConfirm, setShowClearContactedConfirm] = useState<boolean>(false);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState<boolean>(false);

  // All Buyers aggregated across ALL batches
  const allAggregatedBuyers = useMemo(() => {
    void buyersRefreshKey;
    return getAllBuyersAggregated();
  }, [buyersRefreshKey, saleInvoices, manureSales]);

  // Current batch buyer names (for quick filtering)
  const currentBatchBuyerKeys = useMemo(() => {
    const set = new Set<string>();
    batchInvoices.forEach((i) => {
      if (i.customerName) set.add(i.customerName.trim().toLowerCase());
    });
    batchManureSales.forEach((m) => {
      if (m.buyerName) set.add(m.buyerName.trim().toLowerCase());
    });
    return set;
  }, [batchInvoices, batchManureSales]);

  // Filtered buyers list
  const filteredBuyers = useMemo(() => {
    return allAggregatedBuyers.filter((b) => {
      if (buyersScope === 'current_batch' && !currentBatchBuyerKeys.has(b.name.trim().toLowerCase())) {
        return false;
      }
      if (buyerTypeFilter !== 'all') {
        if (buyerTypeFilter === 'both' && b.type !== 'both') return false;
        if (buyerTypeFilter === 'chicken' && b.type !== 'chicken' && b.type !== 'both') return false;
        if (buyerTypeFilter === 'manure' && b.type !== 'manure' && b.type !== 'both') return false;
      }
      if (buyerStatusFilter !== 'all') {
        const status = b.callStatus || 'not_contacted';
        if (status !== buyerStatusFilter) return false;
      }
      if (buyerSearchQuery.trim()) {
        const q = buyerSearchQuery.trim().toLowerCase();
        const matchName = b.name.toLowerCase().includes(q);
        const matchPhone = b.phone.toLowerCase().includes(q);
        const matchNotes = (b.notes || '').toLowerCase().includes(q);
        const matchBatches = b.batchesInvolved.some((batchName) => batchName.toLowerCase().includes(q));
        if (!matchName && !matchPhone && !matchNotes && !matchBatches) return false;
      }
      return true;
    });
  }, [allAggregatedBuyers, buyersScope, currentBatchBuyerKeys, buyerTypeFilter, buyerStatusFilter, buyerSearchQuery]);

  // Distinct buyers for invoice auto-complete
  const previousBuyers = useMemo(() => {
    if (allAggregatedBuyers.length > 0) {
      return allAggregatedBuyers.map((b) => ({ name: b.name, phone: b.phone }));
    }
    const map = new Map<string, string>();
    batchInvoices.forEach((inv) => {
      if (inv.customerName && inv.customerName.trim()) {
        const name = inv.customerName.trim();
        const phone = inv.customerPhone || map.get(name) || '';
        map.set(name, phone);
      }
    });
    return Array.from(map.entries()).map(([name, phone]) => ({ name, phone }));
  }, [allAggregatedBuyers, batchInvoices]);

  // Buyer Handlers
  const handleCopyPhone = (phone: string, id: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(phone);
    }
    setCopiedPhoneBuyerId(id);
    setTimeout(() => setCopiedPhoneBuyerId(null), 2000);
  };

  const handleQuickUpdateStatus = (
    buyer: AggregatedBuyerSummary,
    newStatus: 'not_contacted' | 'called' | 'agreed' | 'busy' | 'no_answer'
  ) => {
    saveBuyerContact({
      id: buyer.id,
      name: buyer.name,
      phone: buyer.phone,
      type: buyer.type,
      callStatus: newStatus,
      notes: buyer.notes,
      lastCallDate: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    setBuyersRefreshKey((k) => k + 1);
  };

  const handleOpenAddBuyerModal = () => {
    setEditingBuyer(null);
    setBuyerFormName('');
    setBuyerFormPhone('');
    setBuyerFormType('chicken');
    setBuyerFormStatus('not_contacted');
    setBuyerFormNotes('');
    setIsBuyerModalOpen(true);
  };

  const handleOpenEditBuyerModal = (b: AggregatedBuyerSummary) => {
    setEditingBuyer(b);
    setBuyerFormName(b.name);
    setBuyerFormPhone(b.phone || '');
    setBuyerFormType(b.type);
    setBuyerFormStatus(b.callStatus || 'not_contacted');
    setBuyerFormNotes(b.notes || '');
    setIsBuyerModalOpen(true);
  };

  const handleSaveBuyerModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerFormName.trim()) {
      alert('يرجى كتابة اسم المشتري أو التاجر');
      return;
    }

    saveBuyerContact({
      id: editingBuyer ? editingBuyer.id : `buyer-${buyerFormName.trim().toLowerCase()}`,
      name: buyerFormName.trim(),
      phone: buyerFormPhone.trim(),
      type: buyerFormType,
      callStatus: buyerFormStatus,
      notes: buyerFormNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    });

    setIsBuyerModalOpen(false);
    setEditingBuyer(null);
    setBuyersRefreshKey((k) => k + 1);
  };

  const handleConfirmDeleteBuyer = () => {
    if (!deleteBuyerTarget) return;
    deleteBuyerContact(deleteBuyerTarget.id, deleteBuyerTarget.name);
    setDeleteBuyerTarget(null);
    setBuyersRefreshKey((k) => k + 1);
  };

  const handleClearContactedBuyers = () => {
    allAggregatedBuyers.forEach((b) => {
      if (b.callStatus === 'called' || b.callStatus === 'agreed') {
        deleteBuyerContact(b.id, b.name);
      }
    });
    setShowClearContactedConfirm(false);
    setBuyersRefreshKey((k) => k + 1);
  };

  const handleClearAllBuyers = () => {
    allAggregatedBuyers.forEach((b) => {
      deleteBuyerContact(b.id, b.name);
    });
    setShowClearAllConfirm(false);
    setBuyersRefreshKey((k) => k + 1);
  };

  const handleRestoreDeletedBuyers = () => {
    restoreAllDeletedBuyers();
    setBuyersRefreshKey((k) => k + 1);
  };

  // ============================================================
  // ⚖️ MODAL: CREATE / EDIT INVOICE & CRATE WEIGHING ENGINE
  // ============================================================
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState<boolean>(false);
  const [editingInvoice, setEditingInvoice] = useState<SaleInvoice | null>(null);

  // Sub-tab inside invoice modal: Crate Bundles vs Direct Weight Entry
  const [invoiceWeighMode, setInvoiceWeighMode] = useState<'crate_bundles' | 'direct_weight'>('crate_bundles');

  // Collapsible dropdown for Empty Crates Calibration
  const [isCrateWeightDropdownOpen, setIsCrateWeightDropdownOpen] = useState<boolean>(false);

  // Calibration state using string inputs to avoid number reset issues
  const [emptySampleCountStr, setEmptySampleCountStr] = useState<string>('6');
  const [emptySampleWeightStr, setEmptySampleWeightStr] = useState<string>('30');
  const [singleCrateWeightKg, setSingleCrateWeightKg] = useState<number>(5.0);

  // Sticky inputs for Bundles (user requested these stay persisted as defaults!)
  const [cratesPerBundleStr, setCratesPerBundleStr] = useState<string>('6');
  const [birdsPerCrateStr, setBirdsPerCrateStr] = useState<string>('10');
  const [nextBundleGrossInput, setNextBundleGrossInput] = useState<string>('');

  // Bundles Logger state
  const [bundles, setBundles] = useState<CrateBundleItem[]>([]);

  // Invoice General Form fields
  const [invNumber, setInvNumber] = useState<string>('');
  const [invDate, setInvDate] = useState<string>('');
  const [invTime, setInvTime] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [truckNumber, setTruckNumber] = useState<string>('');
  const [weighbridgeSlip, setWeighbridgeSlip] = useState<string>('');
  const [pricingMode, setPricingMode] = useState<'per_kg' | 'per_bird'>('per_kg');
  const [pricePerKg, setPricePerKg] = useState<number>(2650);
  const [pricePerBird, setPricePerBird] = useState<number>(5500);
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [invNotes, setInvNotes] = useState<string>('');

  // Direct manual weight override fields (used when mode is 'direct_weight')
  const [manualBirdsCountStr, setManualBirdsCountStr] = useState<string>('500');
  const [manualTotalWeightStr, setManualTotalWeightStr] = useState<string>('1125');
  const [manualAvgWeightStr, setManualAvgWeightStr] = useState<string>('2.25');

  // Computed totals from Bundles
  const bundlesSummary = useMemo(() => {
    const totalBundlesCount = bundles.length;
    const totalCrates = bundles.reduce((s, b) => s + b.cratesCount, 0);
    const totalBirds = bundles.reduce((s, b) => s + b.birdsCount, 0);
    const totalGross = bundles.reduce((s, b) => s + b.grossWeightKg, 0);
    const totalCratesWeightDeducted = bundles.reduce((s, b) => s + b.cratesTareWeightKg, 0);
    const totalNetChickenKg = Math.max(0, totalGross - totalCratesWeightDeducted);
    const avgNetWeightKg = totalBirds > 0 ? totalNetChickenKg / totalBirds : 0;
    return {
      totalBundlesCount,
      totalCrates,
      totalBirds,
      totalGross,
      totalCratesWeightDeducted,
      totalNetChickenKg: Math.round(totalNetChickenKg * 10) / 10,
      avgNetWeightKg: Math.round(avgNetWeightKg * 1000) / 1000,
    };
  }, [bundles]);

  // Effective invoice weight & birds count based on active weigh mode
  const effectiveBirdsCount = invoiceWeighMode === 'crate_bundles' && bundles.length > 0
    ? bundlesSummary.totalBirds
    : parseInt(manualBirdsCountStr) || 0;

  const effectiveTotalWeightKg = invoiceWeighMode === 'crate_bundles' && bundles.length > 0
    ? bundlesSummary.totalNetChickenKg
    : parseFloat(manualTotalWeightStr) || 0;

  const effectiveAverageWeightKg = invoiceWeighMode === 'crate_bundles' && bundles.length > 0
    ? bundlesSummary.avgNetWeightKg
    : parseFloat(manualAvgWeightStr) || 0;

  // Invoice Calculated Amounts
  const computedTotalAmount = useMemo(() => {
    if (pricingMode === 'per_bird') {
      return Math.round(effectiveBirdsCount * pricePerBird);
    }
    return Math.round(effectiveTotalWeightKg * pricePerKg);
  }, [pricingMode, effectiveBirdsCount, pricePerBird, effectiveTotalWeightKg, pricePerKg]);

  const computedAmountDue = Math.max(0, computedTotalAmount - amountPaid);
  const computedPaymentStatus: 'paid' | 'partial' | 'unpaid' =
    amountPaid >= computedTotalAmount && computedTotalAmount > 0
      ? 'paid'
      : amountPaid > 0
      ? 'partial'
      : 'unpaid';

  // Handle Calibrate Empty Crate Weight (Sample Count & Total Sample Weight)
  const handleRecalibrateSingleCrate = (sampleCountText: string, sampleWeightText: string) => {
    setEmptySampleCountStr(sampleCountText);
    setEmptySampleWeightStr(sampleWeightText);
    const count = parseFloat(sampleCountText);
    const weight = parseFloat(sampleWeightText);
    if (!isNaN(count) && count > 0 && !isNaN(weight) && weight > 0) {
      const perCrate = Math.round((weight / count) * 1000) / 1000;
      setSingleCrateWeightKg(perCrate);
      // Re-calculate existing bundles crate weights with new single crate weight
      setBundles((prev) =>
        prev.map((b) => {
          const crateDeduction = Math.round(b.cratesCount * perCrate * 10) / 10;
          return {
            ...b,
            cratesTareWeightKg: crateDeduction,
            netChickenWeightKg: Math.round(Math.max(0, b.grossWeightKg - crateDeduction) * 10) / 10,
          };
        })
      );
    }
  };

  // Add a bundle row
  const handleAddBundle = () => {
    const gross = parseFloat(nextBundleGrossInput);
    if (!gross || isNaN(gross) || gross <= 0) {
      alert('يرجى إدخال الوزن الخابط للرزمة (كغم)');
      return;
    }

    const crates = parseInt(cratesPerBundleStr) || 1;
    const birdsPerCrate = parseInt(birdsPerCrateStr) || 10;
    const totalBirds = crates * birdsPerCrate;
    const crateWeightDeducted = Math.round(crates * singleCrateWeightKg * 10) / 10;
    const netChicken = Math.round(Math.max(0, gross - crateWeightDeducted) * 10) / 10;

    const newBundle: CrateBundleItem = {
      id: `BUNDLE-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      bundleIndex: bundles.length + 1,
      cratesCount: crates,
      birdsPerCrate: birdsPerCrate,
      birdsCount: totalBirds,
      grossWeightKg: gross,
      cratesTareWeightKg: crateWeightDeducted,
      netChickenWeightKg: netChicken,
    };

    const nextList = [...bundles, newBundle];
    setBundles(nextList);
    // Only clear the gross weight input; keep crates & birds per crate sticky!
    setNextBundleGrossInput('');

    // Auto-update amount paid if it was full
    const newSummaryNet = nextList.reduce((s, b) => s + b.netChickenWeightKg, 0);
    const newTotal = pricingMode === 'per_bird'
      ? nextList.reduce((s, b) => s + b.birdsCount, 0) * pricePerBird
      : Math.round(newSummaryNet * pricePerKg);
    setAmountPaid(newTotal);
  };

  // Update specific bundle inline (vital for last crate or fine tuning)
  const handleUpdateBundleRow = (
    id: string,
    field: 'cratesCount' | 'birdsPerCrate' | 'grossWeightKg',
    valueStr: string
  ) => {
    const val = parseFloat(valueStr);
    setBundles((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const newCrates = field === 'cratesCount' ? (isNaN(val) ? 0 : val) : b.cratesCount;
        const newBirdsPerCrate = field === 'birdsPerCrate' ? (isNaN(val) ? 0 : val) : (b.birdsPerCrate ?? 10);
        const newGross = field === 'grossWeightKg' ? (isNaN(val) ? 0 : val) : b.grossWeightKg;
        const totalBirds = Math.round(newCrates * newBirdsPerCrate);
        const crateWeightDeducted = Math.round(newCrates * singleCrateWeightKg * 10) / 10;
        const netChicken = Math.round(Math.max(0, newGross - crateWeightDeducted) * 10) / 10;

        return {
          ...b,
          cratesCount: newCrates,
          birdsPerCrate: newBirdsPerCrate,
          birdsCount: totalBirds,
          grossWeightKg: newGross,
          cratesTareWeightKg: crateWeightDeducted,
          netChickenWeightKg: netChicken,
        };
      })
    );
  };

  const handleDeleteBundle = (id: string) => {
    setBundles((prev) =>
      prev
        .filter((b) => b.id !== id)
        .map((b, idx) => ({ ...b, bundleIndex: idx + 1 }))
    );
  };

  // Open Create Invoice Modal
  const handleOpenCreateInvoice = () => {
    if (recordsLocked) return;
    setEditingInvoice(null);
    setInvoiceWeighMode('crate_bundles');
    setIsCrateWeightDropdownOpen(false);

    const nextBirds = remainingBirdsInHall > 0 ? Math.min(1000, remainingBirdsInHall) : 500;
    const nextTotalWeight = Math.round(nextBirds * currentAverageWeightKg * 10) / 10;
    const computedTotal = Math.round(nextTotalWeight * 2650);

    setInvNumber(`وصل #${batchInvoices.length + 1}`);
    setInvDate(new Date().toISOString().split('T')[0]);
    setInvTime(new Date().toTimeString().slice(0, 5));
    setCustomerName('');
    setCustomerPhone('');
    setTruckNumber('');
    setWeighbridgeSlip('');
    setPricingMode('per_kg');
    setPricePerKg(2650);
    setPricePerBird(5500);
    setAmountPaid(computedTotal);
    setInvNotes('');

    // Empty Crates Defaults (e.g. 6 crates = 30 kg -> 5.0 kg per crate)
    setEmptySampleCountStr('6');
    setEmptySampleWeightStr('30');
    setSingleCrateWeightKg(5.0);

    // Sticky Bundle Defaults (6 crates, 10 birds per crate)
    setCratesPerBundleStr('6');
    setBirdsPerCrateStr('10');
    setNextBundleGrossInput('');
    setBundles([]);

    // Direct weight defaults
    setManualBirdsCountStr(String(nextBirds));
    setManualAvgWeightStr(String(currentAverageWeightKg));
    setManualTotalWeightStr(String(nextTotalWeight));

    setIsInvoiceModalOpen(true);
  };

  // Open Edit Invoice Modal
  const handleOpenEditInvoice = (inv: SaleInvoice) => {
    if (recordsLocked) return;
    setEditingInvoice(inv);
    setInvNumber(inv.invoiceNumber);
    setInvDate(inv.date);
    setInvTime(inv.time || new Date().toTimeString().slice(0, 5));
    setCustomerName(inv.customerName);
    setCustomerPhone(inv.customerPhone || '');
    setTruckNumber(inv.truckNumber || '');
    setWeighbridgeSlip(inv.weighbridgeSlipNumber || '');
    setPricingMode(inv.pricingMode);
    setPricePerKg(inv.pricePerKg);
    setPricePerBird(inv.pricePerBird || Math.round(inv.averageWeightKg * inv.pricePerKg));
    setAmountPaid(inv.amountPaid);
    setInvNotes(inv.notes || '');

    if (inv.bundles && inv.bundles.length > 0) {
      setInvoiceWeighMode('crate_bundles');
      setBundles(inv.bundles);
      setEmptySampleCountStr(String(inv.emptyCratesSampleCount || 6));
      setEmptySampleWeightStr(String(inv.emptyCratesSampleWeightKg || 30));
      setSingleCrateWeightKg(inv.tareWeightPerCrateKg || 5.0);
    } else {
      setInvoiceWeighMode('direct_weight');
      setBundles([]);
      setManualBirdsCountStr(String(inv.birdsCount));
      setManualTotalWeightStr(String(inv.totalWeightKg));
      setManualAvgWeightStr(String(inv.averageWeightKg));
    }

    setIsInvoiceModalOpen(true);
  };

  // Save Invoice Submit
  const handleSaveInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveSaleInvoice) return;

    if (!customerName.trim()) {
      alert('يرجى كتابة اسم المشتري أو التاجر ("فلان")');
      return;
    }

    if (effectiveBirdsCount <= 0) {
      alert('يرجى إدخال عدد طيور مباعة صحيح أكبر من الصفر');
      return;
    }

    if (effectiveTotalWeightKg <= 0) {
      alert('يرجى التأكد من أن صافي الوزن أكبر من الصفر');
      return;
    }

    const savedInvoice: SaleInvoice = {
      id: editingInvoice ? editingInvoice.id : `INV-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      invoiceNumber: invNumber.trim() || `وصل #${batchInvoices.length + 1}`,
      date: invDate,
      time: invTime,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim() || undefined,
      birdsCount: effectiveBirdsCount,
      pricingMode,
      averageWeightKg: effectiveAverageWeightKg,
      totalWeightKg: effectiveTotalWeightKg,
      grossWeightKg: invoiceWeighMode === 'crate_bundles' ? bundlesSummary.totalGross : undefined,
      totalTareWeightKg: invoiceWeighMode === 'crate_bundles' ? bundlesSummary.totalCratesWeightDeducted : undefined,
      tareWeightPerCrateKg: singleCrateWeightKg,
      emptyCratesSampleCount: parseInt(emptySampleCountStr) || 6,
      emptyCratesSampleWeightKg: parseFloat(emptySampleWeightStr) || 30,
      cratesCount: invoiceWeighMode === 'crate_bundles' ? bundlesSummary.totalCrates : undefined,
      bundles: invoiceWeighMode === 'crate_bundles' && bundles.length > 0 ? bundles : undefined,
      pricePerKg,
      pricePerBird: pricingMode === 'per_bird' ? pricePerBird : undefined,
      totalAmount: computedTotalAmount,
      amountPaid,
      amountDue: computedAmountDue,
      paymentStatus: computedPaymentStatus,
      weighbridgeSlipNumber: weighbridgeSlip.trim() || undefined,
      truckNumber: truckNumber.trim() || undefined,
      notes: invNotes.trim() || undefined,
      createdAt: editingInvoice ? editingInvoice.createdAt : new Date().toISOString(),
    };

    onSaveSaleInvoice(savedInvoice);

    // Auto-sync buyer to directory
    if (customerName.trim()) {
      saveBuyerContact({
        id: `buyer-${customerName.trim().toLowerCase()}`,
        name: customerName.trim(),
        phone: customerPhone.trim(),
        type: 'chicken',
        createdAt: new Date().toISOString(),
      });
      setBuyersRefreshKey((k) => k + 1);
    }

    setIsInvoiceModalOpen(false);
    setEditingInvoice(null);
  };

  // ============================================================
  // 🌾 MODAL: MANURE / CHICKEN LITTER SALES (بيع روث الدجاج / الدرج)
  // ============================================================
  const [isManureModalOpen, setIsManureModalOpen] = useState<boolean>(false);
  const [editingManure, setEditingManure] = useState<ManureSaleRecord | null>(null);

  const [manureDate, setManureDate] = useState<string>('');
  const [manureTime, setManureTime] = useState<string>('');
  const [manureBuyerName, setManureBuyerName] = useState<string>('');
  const [manureBuyerPhone, setManureBuyerPhone] = useState<string>('');
  const [manureQuantity, setManureQuantity] = useState<number>(1);
  const [manureUnit, setManureUnit] = useState<'سيارة (قلاب)' | 'طن' | 'كيس (شوال)' | 'مقطورة'>('سيارة (قلاب)');
  const [manurePricePerUnit, setManurePricePerUnit] = useState<number>(150000);
  const [manureAmountPaid, setManureAmountPaid] = useState<number>(150000);
  const [manureVehiclePlate, setManureVehiclePlate] = useState<string>('');
  const [manureNotes, setManureNotes] = useState<string>('');

  const computedManureTotal = Math.round(manureQuantity * manurePricePerUnit);
  const computedManureDue = Math.max(0, computedManureTotal - manureAmountPaid);
  const computedManureStatus: 'paid' | 'partial' | 'unpaid' =
    manureAmountPaid >= computedManureTotal && computedManureTotal > 0
      ? 'paid'
      : manureAmountPaid > 0
      ? 'partial'
      : 'unpaid';

  const handleOpenCreateManure = () => {
    if (recordsLocked) return;
    setEditingManure(null);
    setManureDate(new Date().toISOString().split('T')[0]);
    setManureTime(new Date().toTimeString().slice(0, 5));
    setManureBuyerName('');
    setManureBuyerPhone('');
    setManureQuantity(1);
    setManureUnit('سيارة (قلاب)');
    setManurePricePerUnit(150000);
    setManureAmountPaid(150000);
    setManureVehiclePlate('');
    setManureNotes('');
    setIsManureModalOpen(true);
  };

  const handleOpenEditManure = (m: ManureSaleRecord) => {
    if (recordsLocked) return;
    setEditingManure(m);
    setManureDate(m.date);
    setManureTime(m.time || new Date().toTimeString().slice(0, 5));
    setManureBuyerName(m.buyerName);
    setManureBuyerPhone(m.buyerPhone || '');
    setManureQuantity(m.quantity);
    setManureUnit(m.unit);
    setManurePricePerUnit(m.pricePerUnit);
    setManureAmountPaid(m.amountPaid);
    setManureVehiclePlate(m.vehiclePlate || '');
    setManureNotes(m.notes || '');
    setIsManureModalOpen(true);
  };

  const handleSaveManureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveManureSale) return;

    if (!manureBuyerName.trim()) {
      alert('يرجى كتابة اسم المشتري أو الفلاح');
      return;
    }

    if (manureQuantity <= 0 || manurePricePerUnit <= 0) {
      alert('يرجى إدخال كمية وسعر صحيح');
      return;
    }

    const record: ManureSaleRecord = {
      id: editingManure ? editingManure.id : `MANURE-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      date: manureDate,
      time: manureTime,
      buyerName: manureBuyerName.trim(),
      buyerPhone: manureBuyerPhone.trim() || undefined,
      quantity: manureQuantity,
      unit: manureUnit,
      pricePerUnit: manurePricePerUnit,
      totalAmount: computedManureTotal,
      amountPaid: manureAmountPaid,
      amountDue: computedManureDue,
      paymentStatus: computedManureStatus,
      vehiclePlate: manureVehiclePlate.trim() || undefined,
      notes: manureNotes.trim() || undefined,
      createdAt: editingManure ? editingManure.createdAt : new Date().toISOString(),
    };

    onSaveManureSale(record);

    // Auto-sync buyer to directory
    if (manureBuyerName.trim()) {
      saveBuyerContact({
        id: `buyer-${manureBuyerName.trim().toLowerCase()}`,
        name: manureBuyerName.trim(),
        phone: manureBuyerPhone.trim(),
        type: 'manure',
        createdAt: new Date().toISOString(),
      });
      setBuyersRefreshKey((k) => k + 1);
    }

    setIsManureModalOpen(false);
    setEditingManure(null);
  };

  // ============================================================
  // 🏁 MODAL: BATCH COMPLETION & ARCHIVING ("إتمام وتجاوز الوجبة")
  // ============================================================
  const [isCompleteBatchModalOpen, setIsCompleteBatchModalOpen] = useState<boolean>(false);
  const [completionNotes, setCompletionNotes] = useState<string>(
    'تم تسويق كامل القطيع بنجاح وتصفية الحسابات. جاهز لبدء تفريغ الفرشة وغسل القاعة بالماء المضغوط والتطهير بمطهر معتمد وإراحتها للوجبة القادمة.'
  );

  const handleConfirmBatchCompletion = () => {
    if (onCompleteBatch) {
      onCompleteBatch(batch.id, completionNotes);
    }
    if (onSaveSale) {
      const finalSale: SaleRecord = {
        id: `SALE-${batch.id}`,
        batchId: batch.id,
        saleDate: new Date().toISOString().split('T')[0],
        birdsSold: totalBirdsSoldInInvoices > 0 ? totalBirdsSoldInInvoices : preSalesLiveBirds,
        totalWeightKg: totalWeightSoldKg > 0 ? totalWeightSoldKg : totalLiveBiomassKg,
        averageWeightKg: currentAverageWeightKg,
        pricePerKg: totalWeightSoldKg > 0 ? Math.round(totalInvoicesGrossRevenue / totalWeightSoldKg) : 2650,
        grossRevenue: totalCombinedRevenue,
        netProfit: finalNetProfitExpected,
        totalCost: totalCostActual,
        costPerBird: costPerLiveBird,
        costPerKg: costPerKgMeat,
        mortalityRatePercent: initialChicks > 0 ? (totalFlockMortality / initialChicks) * 100 : 0,
        fcrFinal: calculatedFcr,
        epef,
        notes: completionNotes,
      };
      onSaveSale(finalSale);
    }
    setIsCompleteBatchModalOpen(false);
    if (onOpenNewBatchModal) {
      onOpenNewBatchModal();
    }
  };

  // Preview & Delete states
  const [previewInvoice, setPreviewInvoice] = useState<SaleInvoice | null>(null);
  const [deleteInvoiceId, setDeleteInvoiceId] = useState<string | null>(null);
  const [deleteManureId, setDeleteManureId] = useState<string | null>(null);

  // Projected Hall Profit Simulator (for Tab 2: Full Hall Details)
  const [simPricePerKg, setSimPricePerKg] = useState<number>(2650);
  const [simTargetWeightKg, setSimTargetWeightKg] = useState<number>(currentAverageWeightKg);
  const projectedRemainingRevenue = remainingBirdsInHall * simTargetWeightKg * simPricePerKg;
  const projectedTotalRevenueWithRemaining = totalCombinedRevenue + projectedRemainingRevenue;
  const projectedFinalProfitWithRemaining = projectedTotalRevenueWithRemaining - totalCostActual;

  return (
    <div className="space-y-5 animate-fade-in pb-16">
      {/* ============================================================ */}
      {/* 🌟 TOP HERO: TITLE & QUICK COMMERCIAL ACTIONS */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white flex items-center justify-center font-black text-2xl shadow-lg shadow-emerald-900/30">
              💰
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-white">
                  التسويق النهائي والمبيعات والأرباح
                </h2>
                {batch.status === 'completed' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-xs font-bold flex items-center gap-1 font-sans">
                    <Lock className="w-3 h-3 text-slate-400" />
                    <span>وجبة مؤرشفة مكتملة</span>
                  </span>
                ) : isFlockSoldOut ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1 font-sans">
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>تم تسويق القطيع كاملاً</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center gap-1 font-sans">
                    <span>قيد التسويق والبيع</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                وزن الصناديق بواسطة الصفاط، تسجيل وصولات التجار، مبيعات روث الدجاج (الدرج)، وحساب صافي الربح
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* New Sale Invoice Button */}
            <button
              onClick={handleOpenCreateInvoice}
              disabled={recordsLocked}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-emerald-900/30 active:scale-95 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>وصل بيع جديد (مع وزن الصفاط)</span>
            </button>

            {/* Add Manure Sale Button */}
            <button
              onClick={handleOpenCreateManure}
              disabled={recordsLocked}
              className="px-3.5 py-2.5 rounded-2xl bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-amber-950/40 active:scale-95 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>بيع روث الدجاج / الدرج</span>
            </button>

            {/* Complete Batch Button */}
            {batch.status !== 'completed' && (
              <button
                onClick={() => setIsCompleteBatchModalOpen(true)}
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold transition flex items-center gap-1.5 active:scale-95 ${
                  isFlockSoldOut
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-900/40 animate-pulse'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title="إتمام وتجاوز الوجبة والبدء بغسل القاعة"
              >
                <Sparkles className="w-4 h-4 text-purple-300" />
                <span>إتمام وتجاوز الوجبة</span>
              </button>
            )}
          </div>
        </div>

        {/* ============================================================ */}
        {/* 🔒 MASTER LOCK / UNLOCK CONTROL (قفل السجلات والمحادثة للمراجعة) */}
        {/* ============================================================ */}
        <div
          className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border transition ${
            recordsLocked
              ? 'bg-gradient-to-r from-rose-950/70 via-slate-900 to-amber-950/50 border-rose-500/60 shadow-lg shadow-rose-950/30'
              : 'bg-gradient-to-r from-emerald-950/50 via-slate-900 to-slate-900 border-emerald-500/40'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                recordsLocked
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {recordsLocked ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
            </div>
            <div>
              <strong className="block text-sm text-white font-black">
                {recordsLocked
                  ? '🔒 قفل السجلات والمحادثة مُفعّل (وضع المراجعة فقط)'
                  : '🔓 السجلات والمحادثة مفتوحة للتعديل'}
              </strong>
              <span className="text-slate-300 leading-relaxed block mt-0.5">
                {recordsLocked
                  ? 'السجلات اليومية، الهلاكات، العلف، الأوزان، المصاريف، الوصولات، وتحكم المحادثة بالسجل كلها مقفلة تماماً ضد أي تغيير أو نسيان. افتح القفل هنا إذا أردت التعديل ثم أرجع اقفله.'
                  : batch.status === 'completed'
                  ? 'تم فتح القفل مؤقتاً لهذه الوجبة المكتملة — يمكنك الآن تعديل السجلات والمحادثة، ولا تنسَ إعادة إقفال القفل بعد الانتهاء!'
                  : 'الوجبة مفتوحة للتسجيل والتعديل. يمكنك قفل جميع السجلات والمحادثة في أي وقت من هنا.'}
              </span>
            </div>
          </div>

          {onToggleRecordsLock && (
            <button
              type="button"
              onClick={() => onToggleRecordsLock(!recordsLocked)}
              className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 shrink-0 transition active:scale-95 shadow-md cursor-pointer ${
                recordsLocked
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-950/40'
                  : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/40'
              }`}
            >
              {recordsLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{recordsLocked ? '🔓 فتح القفل للتعديل' : '🔒 إقفال السجلات والمحادثة'}</span>
            </button>
          )}
        </div>

        {/* ============================================================ */}
        {/* 🔒 ZERO-BIRD / SOLD-OUT STATUS BANNER */}
        {/* ============================================================ */}
        {isFlockSoldOut && batch.status !== 'completed' && (
          <div className="bg-gradient-to-r from-emerald-950/70 via-slate-900 to-indigo-950/70 border border-emerald-500/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-lg shrink-0">
                ✨
              </div>
              <div>
                <strong className="block text-sm text-white font-bold">
                  تم تسويق كامل قطيع الوجبة (المتبقي بالقاعة: 0 دجاجة)
                </strong>
                <span className="text-slate-300">
                  يمكنك إضافة مبيعات روث الدجاج (الدرج) ثم الضغط على "إتمام وتجاوز الوجبة" لبدء غسل القاعة والتعقيم وقفل السجلات للمراجعة.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setIsCompleteBatchModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>إتمام الوجبة وبدء غسل الحقل</span>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 📊 KEY COMMERCIAL KPIS */}
        {/* ============================================================ */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          {/* Card 1: Birds & Remaining */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">الطيور المباعة / المتبقية</span>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-xl font-bold font-mono text-emerald-400">
                {totalBirdsSoldInInvoices.toLocaleString()}
              </strong>
              <span className="text-[11px] text-slate-400">طير مباع</span>
            </div>
            <div className="text-[11px] font-mono flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="text-slate-500">باقي بالقاعة:</span>
              <strong className={remainingBirdsInHall === 0 ? 'text-emerald-400' : 'text-amber-300'}>
                {remainingBirdsInHall.toLocaleString()} طير
              </strong>
            </div>
          </div>

          {/* Card 2: Meat Sold */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">الوزن الكلي المباع (صافي)</span>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-xl font-bold font-mono text-white">
                {totalWeightSoldKg.toLocaleString()}
              </strong>
              <span className="text-[11px] text-slate-400">كغم صافي</span>
            </div>
            <div className="text-[11px] font-mono flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="text-slate-500">إيراد الدجاج:</span>
              <strong className="text-emerald-400">
                {Math.round(totalInvoicesGrossRevenue).toLocaleString()} {settings.currencySymbol}
              </strong>
            </div>
          </div>

          {/* Card 3: Overall Field Average Weight per Bird (معدل الوزن الكلي للحقل) */}
          <div className="bg-gradient-to-b from-slate-950 to-sky-950/40 border border-sky-500/40 rounded-2xl p-3.5 space-y-1">
            <span className="text-[11px] text-sky-300 font-bold flex items-center gap-1">
              <Scale className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>معدل الوزن الكلي للحقل</span>
            </span>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-xl font-bold font-mono text-sky-300">
                {overallFieldAverageWeightKg > 0 ? overallFieldAverageWeightKg.toFixed(3) : '0.000'}
              </strong>
              <span className="text-[11px] text-slate-300">كغم / دجاجة</span>
            </div>
            <div className="text-[11px] font-mono flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="text-slate-400">بالغرام:</span>
              <strong className="text-white">
                {overallFieldAverageWeightGrams.toLocaleString()} غم
              </strong>
            </div>
          </div>

          {/* Card 4: Manure Sales */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">مبيعات روث الدجاج / الدرج</span>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-xl font-bold font-mono text-amber-300">
                {Math.round(totalManureRevenue).toLocaleString()}
              </strong>
              <span className="text-[11px] text-slate-400">{settings.currencySymbol}</span>
            </div>
            <div className="text-[11px] font-mono flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="text-slate-500">شحنات مسجلة:</span>
              <strong className="text-amber-400">{batchManureSales.length} شحنة</strong>
            </div>
          </div>

          {/* Card 5: Cash vs Debt */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">التحصيل والديون</span>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-xl font-bold font-mono text-teal-300">
                {Math.round(totalCombinedCashReceived).toLocaleString()}
              </strong>
              <span className="text-[11px] text-slate-400">واصل كاش</span>
            </div>
            <div className="text-[11px] font-mono flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="text-slate-500">باقي دين:</span>
              <strong className={totalCombinedDebt > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {Math.round(totalCombinedDebt).toLocaleString()} {settings.currencySymbol}
              </strong>
            </div>
          </div>

          {/* Card 6: Net Profit */}
          <div className="bg-gradient-to-b from-slate-950 to-emerald-950/40 border border-emerald-500/50 rounded-2xl p-3.5 space-y-1">
            <span className="text-[11px] text-emerald-300 font-bold block">صافي أرباح الوجبة النهائي</span>
            <div className="flex items-baseline gap-1.5">
              <strong
                className={`text-xl font-bold font-mono ${
                  finalNetProfitExpected >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {Math.round(finalNetProfitExpected).toLocaleString()}
              </strong>
              <span className="text-[11px] text-slate-400">{settings.currencySymbol}</span>
            </div>
            <div className="text-[11px] font-mono flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span className="text-slate-400">كاش حالي:</span>
              <strong
                className={finalNetCashProfitCurrent >= 0 ? 'text-teal-300' : 'text-rose-400'}
              >
                {Math.round(finalNetCashProfitCurrent).toLocaleString()} {settings.currencySymbol}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 📑 SUB-TAB NAVIGATION SWITCHER (Invoices on top!) */}
      {/* ============================================================ */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-900/95 p-1.5 rounded-2xl border border-slate-800 backdrop-blur-md">
        {/* Tab 1: Invoices */}
        <button
          onClick={() => setActiveTab('invoices')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
            activeTab === 'invoices'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-900/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Receipt className="w-4 h-4 text-emerald-300" />
          <span>1. قائمة وصولات البيع ووزن الصناديق (الصفاط)</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-black/40 text-emerald-200">
            {batchInvoices.length} وصل
          </span>
        </button>

        {/* Tab 2: Hall Full Details */}
        <button
          onClick={() => setActiveTab('hall_details')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
            activeTab === 'hall_details'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-900/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Award className="w-4 h-4 text-amber-300" />
          <span>2. تفاصيل الحقل الكاملة وتوقعات الربح والجدوى</span>
        </button>

        {/* Tab 3: Manure Sales */}
        <button
          onClick={() => setActiveTab('manure')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
            activeTab === 'manure'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-900/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 text-amber-400" />
          <span>3. مبيعات روث الدجاج / الدرج والسماد</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-black/40 text-amber-200">
            {batchManureSales.length}
          </span>
        </button>

        {/* Tab 4: Buyers & Traders Directory */}
        <button
          onClick={() => setActiveTab('buyers')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
            activeTab === 'buyers'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-900/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Users className="w-4 h-4 text-cyan-300" />
          <span>4. قائمة المشترين ودليل الاتصال</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-black/40 text-cyan-200">
            {allAggregatedBuyers.length} مشتري
          </span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* 🧾 TAB 1: INVOICES & CRATE WEIGHING VIEW */}
      {/* ============================================================ */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          {/* Outstanding Debt Alert (if any) */}
          {totalCombinedDebt > 0 && (
            <div className="bg-amber-950/40 border border-amber-600/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-amber-300">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <strong className="block text-sm text-white font-bold">
                    تنبيه ديون مستحقة: متبقي بذمة المشترين والتجار (
                    {Math.round(totalCombinedDebt).toLocaleString()} {settings.currencySymbol})
                  </strong>
                  <span className="text-slate-300">
                    يمكنك تعديل أي وصل مباشرة عند استلام الدفعة المتبقية ليتم تصفية الرصيد فوراً.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40 font-mono">
                  {batchInvoices.filter((i) => i.amountDue > 0).length} وصولات دجاج +{' '}
                  {batchManureSales.filter((m) => m.amountDue > 0).length} وصولات روث
                </span>
              </div>
            </div>
          )}

          {/* Invoices List Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-lg">
                  📑
                </div>
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <span>قائمة وصولات دفعات البيع للوجبة</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-300 font-mono">
                      {batchInvoices.length} وصل
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    توثيق كامل لكل تاجر وقصاب: اسم المشتري، رقم الهاتف، أوزان الصناديق (الصفاط)، الكاش، والدين
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="بحث باسم التاجر، الهاتف، الوصل..."
                    value={invoiceSearchTerm}
                    onChange={(e) => setInvoiceSearchTerm(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Status Filter */}
                <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                  <button
                    onClick={() => setStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      statusFilter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400'
                    }`}
                  >
                    الكل
                  </button>
                  <button
                    onClick={() => setStatusFilter('paid')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      statusFilter === 'paid' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    واصل كامل
                  </button>
                  <button
                    onClick={() => setStatusFilter('partial')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      statusFilter === 'partial' ? 'bg-amber-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    باقي دين
                  </button>
                </div>

                {/* Add button */}
                <button
                  onClick={handleOpenCreateInvoice}
                  disabled={recordsLocked}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>وصل جديد</span>
                </button>
              </div>
            </div>

            {filteredInvoices.length === 0 ? (
              <div className="text-center py-12 px-4 border border-dashed border-slate-800 rounded-2xl bg-slate-950/40">
                <Receipt className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-300">لا توجد وصولات بيع مسجلة حتى الآن</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  سجل وصولات دفعات البيع مع خصم وزن الصناديق الفارغة المتتالية بواسطة الصفاط واستخراج صافي وزن اللحم فوراً.
                </p>
                <button
                  onClick={handleOpenCreateInvoice}
                  disabled={recordsLocked}
                  className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل أول وصل بيع للوجبة</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-3">رقم الوصل والتاريخ</th>
                      <th className="py-3 px-3">اسم المشتري / التاجر ("فلان")</th>
                      <th className="py-3 px-3 text-center">الطيور المباعة</th>
                      <th className="py-3 px-3">صافي وزن الدجاج والصناديق</th>
                      <th className="py-3 px-3">سعر الوحدة</th>
                      <th className="py-3 px-3">إجمالي الوصل</th>
                      <th className="py-3 px-3 text-center">الواصل نقداً (كاش)</th>
                      <th className="py-3 px-3 text-center">المتبقي (دين)</th>
                      <th className="py-3 px-3 text-center">الحالة</th>
                      <th className="py-3 px-3 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-800/40 transition">
                        {/* Invoice No & Date */}
                        <td className="py-3 px-3 font-bold text-white">
                          <div className="text-emerald-400 font-bold">{inv.invoiceNumber}</div>
                          <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                            {inv.date} {inv.time && `• ${inv.time}`}
                          </div>
                          {inv.weighbridgeSlipNumber && (
                            <div className="text-[10px] text-slate-500 font-normal">
                              قبان: {inv.weighbridgeSlipNumber}
                            </div>
                          )}
                        </td>

                        {/* Customer Name & Phone & Truck */}
                        <td className="py-3 px-3 font-sans">
                          <strong className="text-white text-sm block">{inv.customerName}</strong>
                          {inv.customerPhone && (
                            <a
                              href={`tel:${inv.customerPhone}`}
                              className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 mt-0.5 font-mono"
                            >
                              <Phone className="w-3 h-3 text-emerald-500" />
                              <span>{inv.customerPhone}</span>
                            </a>
                          )}
                          {inv.truckNumber && (
                            <span className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Truck className="w-3 h-3 text-slate-500" />
                              <span>{inv.truckNumber}</span>
                            </span>
                          )}
                        </td>

                        {/* Birds Count */}
                        <td className="py-3 px-3 text-center">
                          <span className="inline-block px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 text-sm">
                            {inv.birdsCount.toLocaleString()} طير
                          </span>
                        </td>

                        {/* Net Weight & Crate Info */}
                        <td className="py-3 px-3 text-slate-300">
                          <div>
                            <strong>{inv.totalWeightKg.toLocaleString()} كغم صافي</strong>
                          </div>
                          <div className="text-[11px] text-slate-400 font-normal">
                            معدل: {inv.averageWeightKg.toFixed(2)} كغم
                          </div>
                          {inv.bundles && inv.bundles.length > 0 && (
                            <div className="text-[10px] text-teal-400 font-normal">
                              صفاط: {inv.bundles.length} رزمة ({inv.cratesCount || 0} صندوق)
                            </div>
                          )}
                        </td>

                        {/* Unit Price */}
                        <td className="py-3 px-3 text-slate-300">
                          {inv.pricingMode === 'per_bird' ? (
                            <div>
                              <span>{inv.pricePerBird?.toLocaleString()} {settings.currencySymbol}</span>
                              <span className="text-[10px] text-slate-500 block font-sans">للطير الواحد</span>
                            </div>
                          ) : (
                            <div>
                              <span>{inv.pricePerKg.toLocaleString()} {settings.currencySymbol}</span>
                              <span className="text-[10px] text-slate-500 block font-sans">للكيلوغرام</span>
                            </div>
                          )}
                        </td>

                        {/* Total Amount */}
                        <td className="py-3 px-3 text-white font-bold text-sm">
                          {Math.round(inv.totalAmount).toLocaleString()} {settings.currencySymbol}
                        </td>

                        {/* Paid Cash */}
                        <td className="py-3 px-3 text-center font-bold text-emerald-400">
                          <span className="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-950/70 border border-emerald-700/60">
                            {Math.round(inv.amountPaid).toLocaleString()}
                          </span>
                        </td>

                        {/* Due Debt */}
                        <td className="py-3 px-3 text-center font-bold">
                          {inv.amountDue > 0 ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-red-950/70 text-red-400 border border-red-700/60">
                              {Math.round(inv.amountDue).toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-emerald-400 text-xs">0 (خالص)</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3 text-center font-sans">
                          {inv.paymentStatus === 'paid' ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">
                              مسدد بالكامل
                            </span>
                          ) : inv.paymentStatus === 'partial' ? (
                            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">
                              واصل جزئي
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-red-500/20 text-red-300 border border-red-500/40 text-[11px] font-bold">
                              آجل دين
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-3 text-center font-sans">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setPreviewInvoice(inv)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                              title="معاينة وطباعة الوصل"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenEditInvoice(inv)}
                              disabled={recordsLocked}
                              className="p-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900 text-amber-300 border border-amber-800/70 transition disabled:opacity-40"
                              title="تعديل الوصل"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => !recordsLocked && setDeleteInvoiceId(inv.id)}
                              disabled={recordsLocked}
                              className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/70 transition disabled:opacity-40"
                              title="حذف الوصل"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {batchInvoices.length > 0 && (
                    <tfoot className="bg-slate-950/90 border-t-2 border-emerald-600/40 font-mono text-xs">
                      <tr>
                        <td colSpan={2} className="py-3.5 px-3 font-sans font-bold text-emerald-300">
                          الإجمالي الكلي لمبيعات الحقل ({batchInvoices.length} وصل)
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span className="inline-block px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 font-black border border-emerald-500/40">
                            {totalBirdsSoldInInvoices.toLocaleString()} طير
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="text-white font-black">
                            {totalWeightSoldKg.toLocaleString()} كغم كلي
                          </div>
                          <div className="text-[11px] text-sky-300 font-bold font-sans">
                            معدل الوزن للحقل: {overallFieldAverageWeightKg.toFixed(3)} كغم/طير ({overallFieldAverageWeightGrams.toLocaleString()} غم)
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-slate-400 text-[11px] font-sans">
                          متوسط عام
                        </td>
                        <td className="py-3.5 px-3 text-white font-black">
                          {Math.round(totalInvoicesGrossRevenue).toLocaleString()} {settings.currencySymbol}
                        </td>
                        <td className="py-3.5 px-3 text-center text-emerald-400 font-black">
                          {Math.round(totalInvoicesCashReceived).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-3 text-center font-black">
                          <span className={totalInvoicesOutstandingDebt > 0 ? 'text-red-400' : 'text-emerald-400'}>
                            {Math.round(totalInvoicesOutstandingDebt).toLocaleString()}
                          </span>
                        </td>
                        <td colSpan={2} className="py-3.5 px-3 text-center text-[11px] text-slate-400 font-sans">
                          {isFlockSoldOut ? '✅ مباع بالكامل' : `متبقي ${remainingBirdsInHall.toLocaleString()} طير`}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 📊 TAB 2: FULL HALL DETAILS & PROFIT PROJECTIONS */}
      {/* ============================================================ */}
      {activeTab === 'hall_details' && (
        <div className="space-y-6">
          {/* Hall Production Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <span className="text-xs text-slate-400">الطيور الحالية بالقاعة</span>
              <div className="text-2xl font-bold font-mono text-emerald-400">
                {remainingBirdsInHall.toLocaleString()} طير
              </div>
              <p className="text-[11px] text-slate-400">
                من أصل {initialChicks.toLocaleString()} صوص مستلم (هلاك: {totalFlockMortality}، استهلاك: {totalFlockConsumption}، بيع: {totalBirdsSoldInInvoices})
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <span className="text-xs text-slate-400">معدل الوزن والكتلة الحية</span>
              <div className="text-2xl font-bold font-mono text-white">
                {totalBirdsSoldInInvoices > 0
                  ? `${overallFieldAverageWeightKg.toFixed(3)} كغم`
                  : `${currentAverageWeightKg.toFixed(2)} كغم`}
              </div>
              {totalBirdsSoldInInvoices > 0 ? (
                <p className="text-[11px] text-sky-300 font-medium">
                  معدل الوزن الكلي للحقل ({overallFieldAverageWeightGrams.toLocaleString()} غم/طير) من {totalBirdsSoldInInvoices.toLocaleString()} دجاجة مباعة بوزن {totalWeightSoldKg.toLocaleString()} كغم
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">
                  الكتلة الحية المتبقية بالقاعة: {(remainingBirdsInHall * currentAverageWeightKg).toFixed(0)} كغم
                </p>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <span className="text-xs text-slate-400">إجمالي تكاليف الحقل الفعلية</span>
              <div className="text-2xl font-bold font-mono text-amber-300">
                {Math.round(totalCostActual).toLocaleString()} {settings.currencySymbol}
              </div>
              <p className="text-[11px] text-slate-400">
                تكلفة الطير الحي: {Math.round(costPerLiveBird).toLocaleString()} {settings.currencySymbol} | تكلفة الكيلو: {Math.round(costPerKgMeat).toLocaleString()} {settings.currencySymbol}
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <span className="text-xs text-slate-400">مؤشر الكفاءة الأوروبي (EPEF)</span>
              <div className="text-2xl font-bold font-mono text-teal-300">
                {epef}
              </div>
              <p className="text-[11px] text-slate-400">
                FCR: {calculatedFcr.toFixed(2)} | نسبة البقاء: {livabilityPercent.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Interactive Projected Revenue & Profit Simulator */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="border-b border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-white text-base">
                  حاسبة تقدير العائد والربح المتوقع لما تبقى في الحقل
                </h3>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                المتبقي للبيع: {remainingBirdsInHall.toLocaleString()} طير
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-300 font-bold block mb-1">
                  سعر البيع المتوقع للكيلو ({settings.currencySymbol})
                </label>
                <NumberInput
                  step={50}
                  value={simPricePerKg}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setSimPricePerKg(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-300 font-mono font-bold"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  نقطة التعادل (التكلفة للكيلو): {Math.round(costPerKgMeat).toLocaleString()} د.ع (أي سعر أعلى يعتبر ربحاً صافياً)
                </span>
              </div>

              <div>
                <label className="text-xs text-slate-300 font-bold block mb-1">
                  معدل الوزن المستهدف عند التسويق (كغم)
                </label>
                <NumberInput
                  step={0.05}
                  value={simTargetWeightKg}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setSimTargetWeightKg(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono font-bold"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  الوزن الحالي المسجل بالقاعة: {currentAverageWeightKg.toFixed(2)} كغم
                </span>
              </div>
            </div>

            {/* Simulation Results Box */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-950 to-emerald-950/40 border border-emerald-500/40 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">العائد المتوقع من بيع المتبقي:</span>
                <strong className="text-lg text-white font-mono font-bold block">
                  {Math.round(projectedRemainingRevenue).toLocaleString()} {settings.currencySymbol}
                </strong>
                <span className="text-[10px] text-slate-500 font-mono">
                  {remainingBirdsInHall} طير × {simTargetWeightKg} كغم × {simPricePerKg} د.ع
                </span>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5">إجمالي إيرادات الوجبة المتوقعة:</span>
                <strong className="text-lg text-emerald-400 font-mono font-bold block">
                  {Math.round(projectedTotalRevenueWithRemaining).toLocaleString()} {settings.currencySymbol}
                </strong>
                <span className="text-[10px] text-slate-500">
                  شامل ما تم بيعه مسبقاً ومبيعات روث الدجاج
                </span>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5">صافي الربح النهائي المتوقع للوجبة:</span>
                <strong
                  className={`text-lg font-mono font-bold block ${
                    projectedFinalProfitWithRemaining >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {Math.round(projectedFinalProfitWithRemaining).toLocaleString()} {settings.currencySymbol}
                </strong>
                <span className="text-[10px] text-slate-400">
                  (بعد طرح إجمالي المصاريف: {Math.round(totalCostActual).toLocaleString()} د.ع)
                </span>
              </div>
            </div>
          </div>

          {/* Hall Expenses Breakdown Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-amber-400" />
                <span>توزيع مصاريف وتكاليف الوجبة حسب الأبواب</span>
              </h3>
              <span className="text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-3 py-1 rounded-xl">
                💡 انقر على أي باب أدناه لعرض تفصيل الكميات والأنواع (مثل أكياس العلف، دبات الغاز، وغيرها)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              {Object.entries(expensesByCategory).map(([cat, amount]) => {
                const labels: Record<string, string> = {
                  chicks: '🐣 شراء الصيصان',
                  feed: '🌾 العلف',
                  bedding: '🪵 النشارة والفرشة',
                  medication: '💊 الأدوية والعلاجات',
                  vaccine: '💉 اللقاحات',
                  supplements: '🧪 الفيتامينات',
                  water: '💧 الماء',
                  electricity: '⚡ الكهرباء',
                  fuel: '⛽ المحروقات والغاز',
                  heating: '🔥 التدفئة',
                  transport: '🚚 النقل',
                  labor: '👷 العمالة',
                  cleaning: '🧹 التنظيف والتطهير',
                  maintenance: '🏠 الصيانة',
                  equipment: '🛠️ المعدات',
                  general_farm: '🏢 مصاريف عامة',
                  other: '💵 أخرى',
                };
                const percent = totalCostActual > 0 ? (amount / totalCostActual) * 100 : 0;
                return (
                  <div
                    key={cat}
                    onClick={() => setSelectedExpenseCategory(cat)}
                    className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 hover:border-emerald-500/70 hover:bg-slate-900 transition active:scale-95 cursor-pointer space-y-1 shadow-sm"
                    title="انقر لعرض التفصيل والكميات والأنواع لهذا الباب"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-300 font-bold truncate">{labels[cat] || cat}</span>
                      <span className="text-[10px] text-emerald-400 font-mono">عرض التفصيل 🔍</span>
                    </div>
                    <strong className="text-sm font-mono text-white block">
                      {Math.round(amount).toLocaleString()} {settings.currencySymbol}
                    </strong>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      {percent.toFixed(1)}% من التكلفة
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🌾 TAB 3: MANURE & CHICKEN LITTER SALES (روث الدجاج / الدرج) */}
      {/* ============================================================ */}
      {activeTab === 'manure' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold text-xl">
                  🌾
                </div>
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <span>سجل بيع روث الدجاج / الدرج والسماد العضوي</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 font-mono">
                      {batchManureSales.length} شحنة
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    بقايا فضلات الدجاج الصالحة للبيع: تضاف إيراداتها مباشرة وبشكل تلقائي لصافي أرباح الوجبة
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenCreateManure}
                  disabled={recordsLocked}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل بيع روث / درج جديد</span>
                </button>
              </div>
            </div>

            {/* Manure Summary Box */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">إجمالي إيراد بيع الروث والدرج:</span>
                <strong className="text-xl text-amber-300 font-mono font-bold block">
                  {Math.round(totalManureRevenue).toLocaleString()} {settings.currencySymbol}
                </strong>
                <span className="text-[10px] text-emerald-400 font-sans">
                  مضافة بالكامل لأرباح الوجبة ✅
                </span>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5">المستلم نقداً (واصل كاش):</span>
                <strong className="text-xl text-emerald-400 font-mono font-bold block">
                  {Math.round(totalManureCashReceived).toLocaleString()} {settings.currencySymbol}
                </strong>
              </div>

              <div>
                <span className="text-slate-400 block mb-0.5">المتبقي دين بذمة المشترين:</span>
                <strong
                  className={`text-xl font-mono font-bold block ${
                    totalManureOutstandingDebt > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {Math.round(totalManureOutstandingDebt).toLocaleString()} {settings.currencySymbol}
                </strong>
              </div>
            </div>

            {/* Manure Sales Table */}
            {batchManureSales.length === 0 ? (
              <div className="text-center py-10 px-4 border border-dashed border-slate-800 rounded-2xl bg-slate-950/40">
                <Layers className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-300">لا توجد مبيعات روث أو درج مسجلة</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  بعد تسويق الدجاج وقبل غسل القاعة، يتم بيع الفرشة وفضلات الدجاج كسماد عضوي (بالقلاب أو بالطن أو بالأكياس)، اضغط أدناه لتوثيق البيع وإضافته للأرباح.
                </p>
                <button
                  onClick={handleOpenCreateManure}
                  disabled={recordsLocked}
                  className="mt-3 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل أول وصل بيع سماد / درج</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-3">التاريخ والوقت</th>
                      <th className="py-3 px-3">اسم المشتري / الفلاح</th>
                      <th className="py-3 px-3 text-center">الكمية والوحدة</th>
                      <th className="py-3 px-3">سعر الوحدة</th>
                      <th className="py-3 px-3">المبلغ الإجمالي</th>
                      <th className="py-3 px-3 text-center">الواصل نقداً</th>
                      <th className="py-3 px-3 text-center">المتبقي (دين)</th>
                      <th className="py-3 px-3 text-center">الحالة</th>
                      <th className="py-3 px-3 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {batchManureSales.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-bold text-white">
                          <div>{m.date}</div>
                          {m.time && <div className="text-[11px] text-slate-400">{m.time}</div>}
                        </td>

                        <td className="py-3 px-3 font-sans">
                          <strong className="text-white text-sm block">{m.buyerName}</strong>
                          {m.buyerPhone && (
                            <a
                              href={`tel:${m.buyerPhone}`}
                              className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-mono"
                            >
                              <Phone className="w-3 h-3 text-amber-500" />
                              <span>{m.buyerPhone}</span>
                            </a>
                          )}
                          {m.vehiclePlate && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              سيارة: {m.vehiclePlate}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                            {m.quantity} {m.unit}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-slate-300">
                          {m.pricePerUnit.toLocaleString()} {settings.currencySymbol}
                        </td>

                        <td className="py-3 px-3 text-amber-300 font-bold text-sm">
                          {m.totalAmount.toLocaleString()} {settings.currencySymbol}
                        </td>

                        <td className="py-3 px-3 text-center font-bold text-emerald-400">
                          {m.amountPaid.toLocaleString()}
                        </td>

                        <td className="py-3 px-3 text-center font-bold">
                          {m.amountDue > 0 ? (
                            <span className="text-rose-400">{m.amountDue.toLocaleString()}</span>
                          ) : (
                            <span className="text-emerald-400 text-xs">خالص</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center font-sans">
                          {m.paymentStatus === 'paid' ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">
                              مسدد
                            </span>
                          ) : m.paymentStatus === 'partial' ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">
                              جزئي
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40 text-[11px] font-bold">
                              آجل
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center font-sans">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenEditManure(m)}
                              disabled={recordsLocked}
                              className="p-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900 text-amber-300 border border-amber-800/70 transition disabled:opacity-40"
                              title="تعديل"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => !recordsLocked && setDeleteManureId(m.id)}
                              disabled={recordsLocked}
                              className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/70 transition disabled:opacity-40"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 📞 TAB 4: BUYERS & TRADERS DIRECTORY (دليل الاتصال للتسويق) */}
      {/* ============================================================ */}
      {activeTab === 'buyers' && (
        <div className="space-y-4">
          {/* Top Banner / Action Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-xl border border-cyan-500/20 shrink-0">
                  📞
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-white flex items-center gap-2">
                    <span>دليل المشترين والتجار والاتصال للتسويق</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono border border-cyan-500/30">
                      {allAggregatedBuyers.length} تاجر مسجل
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    تجميع شامل لكافة مشتريات التجار والقصابين من كل الوجبات السابقة والحالية، مع اتصال هاتفي مباشر بنقرة واحدة وإمكانية التعديل والمسح بعد الاتصال
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenAddBuyerModal}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/40 active:scale-95 transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة مشتري جديد</span>
                </button>

                {allAggregatedBuyers.some((b) => b.callStatus === 'called' || b.callStatus === 'agreed') && (
                  <button
                    type="button"
                    onClick={() => setShowClearContactedConfirm(true)}
                    className="px-3.5 py-2.5 rounded-xl bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 font-bold text-xs flex items-center gap-1.5 border border-amber-800/70 active:scale-95 transition cursor-pointer"
                    title="مسح الذين تم الاتصال بهم من القائمة لتفريغها"
                  >
                    <Trash2 className="w-4 h-4 text-amber-400" />
                    <span>مسح من تم الاتصال بهم</span>
                  </button>
                )}

                {getDeletedBuyerIdsCount() > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreDeletedBuyers}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center gap-1.5 border border-slate-700 active:scale-95 transition cursor-pointer"
                    title="استرجاع المشترين المحذوفين إلى الدليل"
                  >
                    <RotateCcw className="w-4 h-4 text-cyan-400" />
                    <span>استرجاع المحذوفين ({getDeletedBuyerIdsCount()})</span>
                  </button>
                )}

                {allAggregatedBuyers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowClearAllConfirm(true)}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300 border border-slate-700 hover:border-red-800/70 active:scale-95 transition cursor-pointer"
                    title="مسح وتفريغ قائمة الاتصال بالكامل"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Quick KPI Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-slate-400 block">إجمالي المشترين</span>
                <strong className="text-lg font-bold font-mono text-white mt-0.5 block">
                  {allAggregatedBuyers.length}
                </strong>
                <span className="text-[10px] text-slate-500">مسجل بالدليل</span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-amber-300 block">بانتظار الاتصال</span>
                <strong className="text-lg font-bold font-mono text-amber-400 mt-0.5 block">
                  {allAggregatedBuyers.filter((b) => !b.callStatus || b.callStatus === 'not_contacted').length}
                </strong>
                <span className="text-[10px] text-slate-500">جاهز للاتصال به</span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-cyan-300 block">تم الاتصال بهم</span>
                <strong className="text-lg font-bold font-mono text-cyan-400 mt-0.5 block">
                  {allAggregatedBuyers.filter((b) => b.callStatus === 'called').length}
                </strong>
                <span className="text-[10px] text-slate-500">تم التواصل معهم</span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-emerald-300 block">جاهز للشراء / متفق</span>
                <strong className="text-lg font-bold font-mono text-emerald-400 mt-0.5 block">
                  {allAggregatedBuyers.filter((b) => b.callStatus === 'agreed').length}
                </strong>
                <span className="text-[10px] text-slate-500">طلب سحب طيور</span>
              </div>
            </div>

            {/* Filters Row: Scope Toggle + Type + Status + Search */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-800">
              {/* Scope Switcher: All Batches vs Current Batch */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setBuyersScope('all_batches')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    buyersScope === 'all_batches'
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>🌐 تجميع كل الوجبات</span>
                  <span className="px-1.5 py-0.2 rounded-md bg-black/40 text-[10px] font-mono">
                    {allAggregatedBuyers.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBuyersScope('current_batch')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    buyersScope === 'current_batch'
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>🎯 الوجبة الحالية فقط</span>
                  <span className="px-1.5 py-0.2 rounded-md bg-black/40 text-[10px] font-mono">
                    {allAggregatedBuyers.filter((b) => currentBatchBuyerKeys.has(b.name.trim().toLowerCase())).length}
                  </span>
                </button>
              </div>

              {/* Status and Type Pills & Search */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Type Filter */}
                <select
                  value={buyerTypeFilter}
                  onChange={(e) => setBuyerTypeFilter(e.target.value as any)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-sans"
                >
                  <option value="all">كل المنتجات (دجاج وسماد)</option>
                  <option value="chicken">دجاج لحم فقط</option>
                  <option value="manure">روث / سماد فقط</option>
                  <option value="both">كلاهما (دجاج + سماد)</option>
                </select>

                {/* Status Filter */}
                <select
                  value={buyerStatusFilter}
                  onChange={(e) => setBuyerStatusFilter(e.target.value as any)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 font-sans"
                >
                  <option value="all">كل حالات الاتصال</option>
                  <option value="not_contacted">⏳ لم يتم الاتصال به</option>
                  <option value="called">📞 تم الاتصال به</option>
                  <option value="agreed">🤝 جاهز للشراء / متفق</option>
                  <option value="no_answer">📵 لم يرد / مشغول</option>
                </select>

                {/* Search Input */}
                <div className="relative min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                  <input
                    type="text"
                    value={buyerSearchQuery}
                    onChange={(e) => setBuyerSearchQuery(e.target.value)}
                    placeholder="بحث بالاسم، الهاتف، الوجبة..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                  {buyerSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setBuyerSearchQuery('')}
                      className="absolute left-2.5 top-2 text-slate-500 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Buyers Cards Grid */}
          {filteredBuyers.length === 0 ? (
            <div className="bg-slate-900 border border-dashed border-slate-800 rounded-3xl p-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-500 flex items-center justify-center mx-auto text-2xl">
                👥
              </div>
              <h4 className="text-base font-bold text-white">لا توجد جهات اتصال تطابق البحث</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {buyerSearchQuery || buyerStatusFilter !== 'all' || buyerTypeFilter !== 'all'
                  ? 'جرّب تعديل خيارات البحث أو الفلترة لتظهر النتائج.'
                  : 'لم يتم تسجيل أي مشتري بعد، يمكنك إضافة مشترين وتجار يدوياً أو سيتم إضافتهم تلقائياً عند حفظ وصولات البيع.'}
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleOpenAddBuyerModal}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة مشتري جديد الآن</span>
                </button>
                {getDeletedBuyerIdsCount() > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreDeletedBuyers}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-4 h-4 text-cyan-400" />
                    <span>استرجاع المحذوفين</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredBuyers.map((b) => {
                const callStatus = b.callStatus || 'not_contacted';
                return (
                  <div
                    key={b.id}
                    className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-3xl p-5 shadow-lg flex flex-col justify-between gap-4 transition group"
                  >
                    {/* Top Row: Name, Phone & Quick Call */}
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center font-bold text-lg shrink-0">
                            {b.type === 'manure' ? '🌾' : b.type === 'both' ? '🌟' : '🐔'}
                          </div>
                          <div>
                            <h4 className="font-bold text-white text-base leading-tight">
                              {b.name}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] text-slate-400">
                                {b.type === 'chicken' ? 'دجاج لحم' : b.type === 'manure' ? 'سماد ودرج' : 'دجاج + سماد'}
                              </span>
                              {b.lastPurchaseDate && (
                                <span className="text-[10px] text-slate-500 font-mono">
                                  • آخر شراء: {b.lastPurchaseDate}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Call Status Dropdown Badge */}
                        <div className="shrink-0">
                          <select
                            value={callStatus}
                            onChange={(e) => handleQuickUpdateStatus(b, e.target.value as any)}
                            className={`text-[11px] font-bold px-2 py-1 rounded-xl border focus:outline-none transition cursor-pointer font-sans ${
                              callStatus === 'agreed'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                : callStatus === 'called'
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                                : callStatus === 'busy' || callStatus === 'no_answer'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : 'bg-slate-800 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            <option value="not_contacted">⏳ لم يتم الاتصال</option>
                            <option value="called">📞 تم الاتصال به</option>
                            <option value="agreed">🤝 جاهز للشراء</option>
                            <option value="no_answer">📵 لم يرد / مشغول</option>
                          </select>
                        </div>
                      </div>

                      {/* Phone & Direct Call CTA */}
                      <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-2.5 flex items-center justify-between gap-2">
                        {b.phone ? (
                          <>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <a
                                href={`tel:${b.phone}`}
                                onClick={() => handleQuickUpdateStatus(b, 'called')}
                                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/40 active:scale-95 transition"
                                title="اتصال هاتفي مباشر الآن"
                              >
                                <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                                <span className="font-mono tracking-wider">{b.phone}</span>
                              </a>

                              <button
                                type="button"
                                onClick={() => handleCopyPhone(b.phone, b.id)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
                                title="نسخ رقم الهاتف"
                              >
                                {copiedPhoneBuyerId === b.id ? (
                                  <span className="text-[10px] text-emerald-400 font-bold px-1">تم النسخ</span>
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            <span className="text-[10px] text-slate-500 font-sans shrink-0">
                              انقر للاتصال
                            </span>
                          </>
                        ) : (
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs text-slate-500 flex items-center gap-1">
                              <PhoneOff className="w-3.5 h-3.5 text-slate-600" />
                              <span>لا يوجد رقم هاتف مسجل</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditBuyerModal(b)}
                              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-bold underline"
                            >
                              + إضافة رقم
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Cumulative Purchases Metrics */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-xs">
                        {b.totalBirds > 0 && (
                          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-2">
                            <span className="text-[10px] text-slate-400 font-sans block">إجمالي الطيور:</span>
                            <strong className="text-white text-xs font-bold font-mono">
                              {b.totalBirds.toLocaleString()} طير
                            </strong>
                          </div>
                        )}

                        {b.totalWeightKg > 0 && (
                          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-2">
                            <span className="text-[10px] text-slate-400 font-sans block">صافي الوزن:</span>
                            <strong className="text-white text-xs font-bold font-mono">
                              {Math.round(b.totalWeightKg).toLocaleString()} كغم
                            </strong>
                          </div>
                        )}

                        <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-2 col-span-2 sm:col-span-1">
                          <span className="text-[10px] text-slate-400 font-sans block">إجمالي المشتريات:</span>
                          <strong className="text-emerald-400 text-xs font-bold font-mono">
                            {Math.round(b.totalSpent).toLocaleString()} {settings.currencySymbol}
                          </strong>
                        </div>
                      </div>

                      {/* Debt alert if any */}
                      {b.totalDebt > 0 && (
                        <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/40 border border-rose-800/40 text-[11px] flex items-center justify-between text-rose-300 font-mono">
                          <span className="font-sans text-[10px] text-rose-400">متبقي بذمته (دين):</span>
                          <strong>{Math.round(b.totalDebt).toLocaleString()} {settings.currencySymbol}</strong>
                        </div>
                      )}

                      {/* Batches Involved Tags */}
                      {b.batchesInvolved && b.batchesInvolved.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-500 block font-sans">
                            الوجبات التي اشترى منها ({b.batchesInvolved.length}):
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {b.batchesInvolved.map((batchName) => (
                              <span
                                key={batchName}
                                className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] text-slate-300"
                              >
                                {batchName}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Notes if any */}
                      {b.notes && (
                        <div className="p-2 rounded-xl bg-slate-950 border border-slate-800/70 text-[11px] text-slate-300 font-sans">
                          <strong className="text-slate-400 text-[10px] block">ملاحظات:</strong>
                          <span>{b.notes}</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                      <div className="text-[11px] text-slate-500 font-mono">
                        {b.invoicesCount > 0 && <span>{b.invoicesCount} وصل دجاج </span>}
                        {b.manureSalesCount > 0 && <span>• {b.manureSalesCount} وصل روث</span>}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditBuyerModal(b)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                          title="تعديل بيانات المشتري ورقم هاتفه"
                        >
                          <Pencil className="w-3.5 h-3.5 text-cyan-400" />
                          <span>تعديل</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteBuyerTarget(b)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-transparent hover:border-rose-800 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                          title="حذف ومسح من قائمة الاتصال بعد الاتصال به"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* ⚖️ MODAL: ADD / EDIT INVOICE & CRATE WEIGHING ENGINE */}
      {/* ============================================================ */}
      {isInvoiceModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="bg-slate-900 border border-emerald-600/70 rounded-3xl w-full max-w-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[94vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xl">
                  🧾
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    {editingInvoice ? 'تعديل وصل بيع / دفعة تاجر' : 'تسجيل وصل بيع جديد ووزن الصناديق'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    المتبقي بالقاعة: <strong className="text-amber-300 font-mono">{remainingBirdsInHall.toLocaleString()} طير</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsInvoiceModalOpen(false);
                  setEditingInvoice(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveInvoiceSubmit} className="space-y-4 text-xs">
              {/* Row 1: Invoice Number, Date, Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">رقم الوصل *</label>
                  <input
                    type="text"
                    required
                    value={invNumber}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setInvNumber(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    placeholder="وصل #1"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">تاريخ البيع *</label>
                  <input
                    type="date"
                    required
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوقت</label>
                  <input
                    type="time"
                    value={invTime}
                    onChange={(e) => setInvTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Customer Name ("فلان") & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    اسم المشتري / التاجر / القصاب ("فلان") *
                  </label>
                  {previousBuyers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="text-[10px] text-slate-400">تجار سابقون:</span>
                      {previousBuyers.slice(0, 5).map((b) => (
                        <button
                          key={b.name}
                          type="button"
                          onClick={() => {
                            setCustomerName(b.name);
                            if (b.phone) setCustomerPhone(b.phone);
                          }}
                          className={`text-[10px] px-2 py-0.5 rounded-lg border transition ${
                            customerName === b.name
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="مثال: أبو علي - تاجر الكرخ، قصاب حي الجامعة..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    رقم هاتف المشتري (للاتصال به في الوجبات القادمة)
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                    <input
                      type="tel"
                      value={customerPhone}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="مثال: 07801234567"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    يتم حفظ الرقم تلقائياً لطلب المشتري مباشرة عند تسويق الوجبة التالية
                  </span>
                </div>
              </div>

              {/* ============================================================ */}
              {/* ⚖️ WEIGHING ENGINE MODE SELECTOR */}
              {/* ============================================================ */}
              <div className="bg-slate-950 p-2 rounded-2xl border border-slate-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInvoiceWeighMode('crate_bundles')}
                  className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition ${
                    invoiceWeighMode === 'crate_bundles'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Scale className="w-4 h-4 text-emerald-300" />
                  <span>حاسبة وزن الصناديق والرزم (الصفاط)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInvoiceWeighMode('direct_weight')}
                  className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition ${
                    invoiceWeighMode === 'direct_weight'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                  <span>إدخال يدوي مباشر للوزن الصافي (قبان جاهز)</span>
                </button>
              </div>

              {/* ============================================================ */}
              {/* ⚖️ SECTION: CRATE WEIGHING ENGINE (وزن الصفاط) */}
              {/* ============================================================ */}
              {invoiceWeighMode === 'crate_bundles' ? (
                <div className="space-y-3 bg-slate-950/80 p-4 rounded-2xl border border-emerald-500/40">
                  {/* Step 1: Collapsible Dropdown for Empty Crate Calibration (معايرة وزن الصناديق الفارغة) */}
                  <div className="bg-slate-900/95 rounded-2xl border border-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsCrateWeightDropdownOpen(!isCrateWeightDropdownOpen)}
                      className="w-full p-3 flex items-center justify-between text-right hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                          <span className="font-bold text-white text-xs block">
                            وزن الصندوق الفارغ: {singleCrateWeightKg.toFixed(2)} كغم
                          </span>
                          <span className="text-[10px] text-slate-400">
                            (محسوب من عينة: {emptySampleCountStr || 0} صناديق = {emptySampleWeightStr || 0} كغم)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-700">
                        <span>{isCrateWeightDropdownOpen ? 'إغلاق القائمة' : 'تعديل أو معايرة وزن الصندوق'}</span>
                        {isCrateWeightDropdownOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </div>
                    </button>

                    {/* Collapsible Content */}
                    {isCrateWeightDropdownOpen && (
                      <div className="p-3.5 border-t border-slate-800 bg-slate-950/80 space-y-3 animate-fade-in">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[11px] text-slate-300 font-bold block mb-1">
                              عدد الصناديق الفارغة الموزونة
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={emptySampleCountStr}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleRecalibrateSingleCrate(e.target.value, emptySampleWeightStr)
                              }
                              placeholder="6"
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono text-center focus:border-emerald-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] text-slate-300 font-bold block mb-1">
                              إجمالي وزن عينة الصناديق (كغم)
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={emptySampleWeightStr}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleRecalibrateSingleCrate(emptySampleCountStr, e.target.value)
                              }
                              placeholder="30"
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono text-center focus:border-emerald-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] text-slate-300 font-bold block mb-1">
                              وزن الصندوق الفارغ الواحد (كغم)
                            </label>
                            <NumberInput
                              step="any"
                              min="0"
                              value={singleCrateWeightKg}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => {
                                const parsed = parseFloat(e.target.value);
                                const val = !isNaN(parsed) && parsed >= 0 ? parsed : 0;
                                setSingleCrateWeightKg(val);
                                setBundles((prev) =>
                                  prev.map((b) => {
                                    const crateDeduction = Math.round(b.cratesCount * val * 10) / 10;
                                    return {
                                      ...b,
                                      cratesTareWeightKg: crateDeduction,
                                      netChickenWeightKg: Math.round(Math.max(0, b.grossWeightKg - crateDeduction) * 10) / 10,
                                    };
                                  })
                                );
                              }}
                              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-emerald-300 font-mono font-bold text-center focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => setIsCrateWeightDropdownOpen(false)}
                            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                          >
                            حفظ وإغلاق القائمة
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Sticky Bundle Setup & Gross Weight Input */}
                  <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-800 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* Crates count in bundle */}
                      <div>
                        <label className="text-[11px] text-slate-300 font-bold block mb-1">
                          عدد الصناديق بالرزمة:
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={cratesPerBundleStr}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setCratesPerBundleStr(e.target.value)}
                          placeholder="6"
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-300 font-mono font-bold text-center focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      {/* Birds per crate */}
                      <div>
                        <label className="text-[11px] text-slate-300 font-bold block mb-1">
                          دجاج بالصندوق الواحد:
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={birdsPerCrateStr}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setBirdsPerCrateStr(e.target.value)}
                          placeholder="10"
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-emerald-300 font-mono font-bold text-center focus:border-emerald-500 focus:outline-none"
                        />
                      </div>

                      {/* Calculated total birds for this bundle */}
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">
                          إجمالي دجاج الرزمة:
                        </label>
                        <div className="bg-slate-950 border border-emerald-500/40 rounded-xl px-3 py-2 text-sm text-emerald-400 font-mono font-black text-center flex items-center justify-center gap-1">
                          <span>{Number(cratesPerBundleStr || 0) * Number(birdsPerCrateStr || 0)}</span>
                          <span className="text-[11px] font-sans font-normal text-slate-400">طير بالرزمة</span>
                        </div>
                      </div>
                    </div>

                    {/* Gross Weight input & Big Wide Button */}
                    <div className="space-y-2">
                      <div>
                        <label className="text-xs text-white font-bold flex items-center justify-between mb-1">
                          <span>الوزن الخابط للرزمة #{bundles.length + 1} (الدجاج + الصناديق) كغم:</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            يخصم {((Number(cratesPerBundleStr || 0)) * singleCrateWeightKg).toFixed(1)} كغم وزن الصناديق تلقائياً
                          </span>
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={nextBundleGrossInput}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setNextBundleGrossInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddBundle();
                            }
                          }}
                          placeholder="اكتب الوزن الخابط للرزمة هنا (مثلاً: 145.5)..."
                          className="w-full bg-slate-950 border-2 border-emerald-500/80 rounded-xl px-4 py-2.5 text-lg text-white font-mono font-black text-center focus:border-emerald-400 focus:outline-none"
                        />
                      </div>

                      {/* Prominent Wide Button */}
                      <button
                        type="button"
                        onClick={() => handleAddBundle()}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40 active:scale-98 transition"
                      >
                        <Plus className="w-5 h-5" />
                        <span>+ إضافة الرزمة للوصل (Enter)</span>
                      </button>
                    </div>
                  </div>

                  {/* Bundles table */}
                  {bundles.length > 0 && (
                    <div className="overflow-x-auto max-h-56 overflow-y-auto border border-slate-800 rounded-xl">
                      <table className="w-full text-right text-[11px] font-mono">
                        <thead className="bg-slate-950 text-slate-400 sticky top-0 border-b border-slate-800">
                          <tr>
                            <th className="py-2 px-2.5 text-center">الرزمة</th>
                            <th className="py-2 px-2 text-center">الصناديق</th>
                            <th className="py-2 px-2 text-center">دجاج بالصندوق</th>
                            <th className="py-2 px-2 text-center">إجمالي الدجاج</th>
                            <th className="py-2 px-2 text-center">الوزن الخابط (كغم)</th>
                            <th className="py-2 px-2 text-center">وزن الصناديق المخصوم</th>
                            <th className="py-2 px-2 text-center text-emerald-400">صافي وزن الدجاج</th>
                            <th className="py-2 px-2 text-center">حذف</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                          {bundles.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-800/50">
                              <td className="py-1.5 px-2.5 text-center font-bold text-slate-300">
                                #{b.bundleIndex}
                              </td>
                              <td className="py-1.5 px-2 text-center">
                                <NumberInput
                                  min="0"
                                  value={b.cratesCount}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleUpdateBundleRow(b.id, 'cratesCount', e.target.value)
                                  }
                                  className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center text-xs text-white"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-center">
                                <NumberInput
                                  min="0"
                                  value={b.birdsPerCrate ?? 10}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleUpdateBundleRow(b.id, 'birdsPerCrate', e.target.value)
                                  }
                                  className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center text-xs text-white"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-center text-emerald-300 font-bold">
                                {b.birdsCount} طير
                              </td>
                              <td className="py-1.5 px-2 text-center">
                                <NumberInput
                                  step="any"
                                  min="0"
                                  value={b.grossWeightKg}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleUpdateBundleRow(b.id, 'grossWeightKg', e.target.value)
                                  }
                                  className="w-16 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center text-xs text-white font-bold"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-center text-slate-400">
                                -{b.cratesTareWeightKg.toFixed(1)} كغم
                              </td>
                              <td className="py-1.5 px-2 text-center font-bold text-emerald-400">
                                {b.netChickenWeightKg.toFixed(1)} كغم
                              </td>
                              <td className="py-1.5 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBundle(b.id)}
                                  className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                                  title="حذف هذه الرزمة"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Bundles Summary Bar */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/40 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">إجمالي الرزم والصناديق:</span>
                      <strong className="text-white font-mono font-bold">
                        {bundlesSummary.totalBundlesCount} رزمة ({bundlesSummary.totalCrates} صندوق)
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">إجمالي عدد الطيور:</span>
                      <strong className="text-emerald-400 font-mono font-bold">
                        {bundlesSummary.totalBirds.toLocaleString()} طير
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">إجمالي وزن الصناديق المخصوم:</span>
                      <strong className="text-amber-400 font-mono font-bold">
                        -{bundlesSummary.totalCratesWeightDeducted.toLocaleString()} كغم
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-300 font-bold block">صافي وزن اللحم:</span>
                      <strong className="text-base text-emerald-400 font-mono font-black">
                        {bundlesSummary.totalNetChickenKg.toLocaleString()} كغم
                      </strong>
                      <span className="text-[10px] text-slate-400 block">
                        (معدل: {bundlesSummary.avgNetWeightKg.toFixed(2)} كغم)
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* ============================================================ */
                /* 📝 SECTION: DIRECT MANUAL WEIGHT ENTRY */
                /* ============================================================ */
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-950/80 p-4 rounded-2xl border border-slate-800">
                  <div>
                    <label className="text-slate-300 font-bold block mb-1">عدد الطيور المباعة *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={manualBirdsCountStr}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        setManualBirdsCountStr(e.target.value);
                        const count = parseInt(e.target.value) || 0;
                        const avg = parseFloat(manualAvgWeightStr) || 0;
                        setManualTotalWeightStr(String(Math.round(count * avg * 10) / 10));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">معدل وزن الطير (كغم)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={manualAvgWeightStr}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        setManualAvgWeightStr(e.target.value);
                        const count = parseInt(manualBirdsCountStr) || 0;
                        const avg = parseFloat(e.target.value) || 0;
                        setManualTotalWeightStr(String(Math.round(count * avg * 10) / 10));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">إجمالي الوزن الصافي (كغم) *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      value={manualTotalWeightStr}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        setManualTotalWeightStr(e.target.value);
                        const total = parseFloat(e.target.value) || 0;
                        const count = parseInt(manualBirdsCountStr) || 0;
                        if (count > 0 && total > 0) {
                          setManualAvgWeightStr(String(Math.round((total / count) * 1000) / 1000));
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold"
                    />
                  </div>
                </div>
              )}

              {/* Pricing & Financial Box */}
              <div className="bg-gradient-to-r from-slate-950 via-slate-950 to-emerald-950/60 p-4 rounded-2xl border border-emerald-500/40 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2 border-b border-slate-800">
                  <div>
                    <label className="text-slate-300 font-bold block mb-1">طريقة التسعير</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPricingMode('per_kg')}
                        className={`p-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                          pricingMode === 'per_kg'
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>بالكيلوغرام</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPricingMode('per_bird')}
                        className={`p-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                          pricingMode === 'per_bird'
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>بالطير المفرد</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">
                      {pricingMode === 'per_bird'
                        ? `سعر الطير الواحد (${settings.currencySymbol}) *`
                        : `سعر الكيلو الواحد (${settings.currencySymbol}) *`}
                    </label>
                    {pricingMode === 'per_bird' ? (
                      <NumberInput
                        required
                        value={pricePerBird}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setPricePerBird(parseFloat(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono font-bold"
                      />
                    ) : (
                      <NumberInput
                        required
                        value={pricePerKg}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setPricePerKg(parseFloat(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono font-bold"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Total Amount */}
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      المبلغ الإجمالي للوصل
                    </span>
                    <strong className="text-xl text-white font-mono font-black block">
                      {computedTotalAmount.toLocaleString()} {settings.currencySymbol}
                    </strong>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {pricingMode === 'per_bird'
                        ? `${effectiveBirdsCount} طير × ${pricePerBird} د.ع`
                        : `${effectiveTotalWeightKg} كغم × ${pricePerKg} د.ع`}
                    </span>
                  </div>

                  {/* Cash Received */}
                  <div className="bg-slate-900 p-3 rounded-xl border border-emerald-700/60">
                    <div className="flex items-center justify-between mb-0.5">
                      <label className="text-[11px] text-emerald-300 font-bold">
                        الواصل نقداً (كاش) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setAmountPaid(computedTotalAmount)}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                      >
                        كامل المبلغ
                      </button>
                    </div>
                    <NumberInput
                      min={0}
                      value={amountPaid}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setAmountPaid(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-emerald-500 rounded-lg px-2.5 py-1.5 text-base text-emerald-300 font-mono font-bold focus:outline-none"
                    />
                  </div>

                  {/* Debt Remaining */}
                  <div
                    className={`p-3 rounded-xl border ${
                      computedAmountDue > 0
                        ? 'bg-amber-950/40 border-amber-600/60'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      المتبقي دين بذمة المشتري
                    </span>
                    <strong
                      className={`text-xl font-mono font-black block ${
                        computedAmountDue > 0 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {computedAmountDue.toLocaleString()} {settings.currencySymbol}
                    </strong>
                    <span className="text-[10px] font-sans font-bold">
                      {computedPaymentStatus === 'paid'
                        ? '✅ واصل ومسدد بالكامل'
                        : computedPaymentStatus === 'partial'
                        ? '⚠️ واصل جزئي وباقي دين'
                        : '❌ آجل بالكامل بذمة التاجر'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Truck Plate & Weighbridge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">
                    رقم السيارة أو اسم السائق (اختياري)
                  </label>
                  <input
                    type="text"
                    value={truckNumber}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setTruckNumber(e.target.value)}
                    placeholder="مثال: كيا حمل 5821 بغداد / السائق محمد"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">
                    رقم وصل القبان (اختياري)
                  </label>
                  <input
                    type="text"
                    value={weighbridgeSlip}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setWeighbridgeSlip(e.target.value)}
                    placeholder="مثال: قبان رقم 4821"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-slate-400 block mb-1">ملاحظات الوصل</label>
                <textarea
                  rows={2}
                  value={invNotes}
                  onChange={(e) => setInvNotes(e.target.value)}
                  placeholder="أي اتفاقات خاصة مع التاجر أو مواعيد سداد الدفعة..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsInvoiceModalOpen(false);
                    setEditingInvoice(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-900/40 active:scale-95 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {editingInvoice ? 'حفظ تعديلات الوصل' : 'تثبيت الوصل وخصم الطيور من القاعة'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🌾 MODAL: ADD / EDIT MANURE SALE (بيع روث الدجاج / الدرج) */}
      {/* ============================================================ */}
      {isManureModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-600/70 rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xl">
                  🌾
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    {editingManure ? 'تعديل بيع روث الدجاج / الدرج' : 'تسجيل بيع روث الدجاج / الدرج والسماد'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    تضاف عوائد بيع الدرج والسماد تلقائياً إلى صافي أرباح الوجبة
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsManureModalOpen(false);
                  setEditingManure(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManureSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">تاريخ البيع *</label>
                  <input
                    type="date"
                    required
                    value={manureDate}
                    onChange={(e) => setManureDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوقت</label>
                  <input
                    type="time"
                    value={manureTime}
                    onChange={(e) => setManureTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اسم المشتري / الفلاح *</label>
                  <input
                    type="text"
                    required
                    value={manureBuyerName}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setManureBuyerName(e.target.value)}
                    placeholder="مثال: فلاح بساتين التاجي، أبو جاسم..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">رقم الهاتف</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                    <input
                      type="tel"
                      value={manureBuyerPhone}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setManureBuyerPhone(e.target.value)}
                      placeholder="0780..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الكمية *</label>
                  <NumberInput
                    step="any"
                    min={0.01}
                    required
                    value={manureQuantity || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setManureQuantity(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوحدة</label>
                  <select
                    value={manureUnit}
                    onChange={(e) => setManureUnit(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="سيارة (قلاب)">سيارة (قلاب)</option>
                    <option value="طن">طن</option>
                    <option value="كيس (شوال)">كيس (شوال)</option>
                    <option value="مقطورة">مقطورة</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    سعر الوحدة ({settings.currencySymbol}) *
                  </label>
                  <NumberInput
                    step="any"
                    min={0}
                    required
                    value={manurePricePerUnit || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setManurePricePerUnit(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono font-bold"
                    placeholder="مثال: 2000 أو 5000 أو 150000"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-950 rounded-2xl border border-amber-600/40 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-[11px] text-slate-400 block">المبلغ الكلي للسماد:</span>
                  <strong className="text-base text-amber-300 font-mono font-bold">
                    {computedManureTotal.toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[11px] text-emerald-300 font-bold">الواصل كاش *</label>
                    <button
                      type="button"
                      onClick={() => setManureAmountPaid(computedManureTotal)}
                      className="text-[10px] text-emerald-400 underline cursor-pointer"
                    >
                      كامل
                    </button>
                  </div>
                  <NumberInput
                    step="any"
                    min={0}
                    value={manureAmountPaid || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setManureAmountPaid(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <span className="text-[11px] text-slate-400 block">المتبقي دين:</span>
                  <strong
                    className={`text-base font-mono font-bold ${
                      computedManureDue > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {computedManureDue.toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">رقم السيارة / السائق (اختياري)</label>
                <input
                  type="text"
                  value={manureVehiclePlate}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setManureVehiclePlate(e.target.value)}
                  placeholder="مثال: مرسيدس قلاب رقم 314 بغداد حمل"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={manureNotes}
                  onChange={(e) => setManureNotes(e.target.value)}
                  placeholder="ملاحظات بيع الروث والدرج..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsManureModalOpen(false);
                    setEditingManure(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>تثبيت بيع الروث وإضافته للأرباح</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🏁 MODAL: BATCH COMPLETION & ARCHIVING ("إتمام وتجاوز الوجبة") */}
      {/* ============================================================ */}
      {isCompleteBatchModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-purple-500/70 rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-xl">
                  ✨
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    إتمام وتجاوز الوجبة ({batch.name})
                  </h3>
                  <p className="text-xs text-slate-400">
                    أرشفة الوجبة وتثبيت الأرباح والبدء بغسل القاعة والتحضير للوجبة الجديدة
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCompleteBatchModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-purple-500/40 space-y-2.5 text-xs">
              <span className="font-bold text-purple-300 block">ملخص التصفية الختامية للوجبة:</span>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-slate-400 block">إجمالي الطيور المسوقة:</span>
                  <strong className="text-white text-sm">
                    {totalBirdsSoldInInvoices.toLocaleString()} طير
                  </strong>
                </div>
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-slate-400 block">إجمالي وزن اللحم:</span>
                  <strong className="text-white text-sm">
                    {totalWeightSoldKg.toLocaleString()} كغم
                  </strong>
                </div>
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-slate-400 block">مبيعات الدجاج:</span>
                  <strong className="text-emerald-400 text-sm">
                    {Math.round(totalInvoicesGrossRevenue).toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-slate-400 block">مبيعات روث الدجاج / الدرج:</span>
                  <strong className="text-amber-400 text-sm">
                    {Math.round(totalManureRevenue).toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>
                <div className="p-2 bg-slate-900 rounded-lg">
                  <span className="text-slate-400 block">إجمالي التكاليف والمصاريف:</span>
                  <strong className="text-rose-400 text-sm">
                    {Math.round(totalCostActual).toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>
                <div className="p-2 bg-emerald-950/70 border border-emerald-500/50 rounded-lg">
                  <span className="text-emerald-300 block font-bold">صافي الربح النهائي:</span>
                  <strong className="text-emerald-400 text-base font-black">
                    {Math.round(finalNetProfitExpected).toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-slate-300 font-bold block">
                ملاحظات إتمام الوجبة وبدء غسل القاعة والتعقيم:
              </label>
              <textarea
                rows={3}
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-white"
              />
            </div>

            <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 text-[11px] text-purple-200">
              💡 بمجرد تأكيد الإتمام، سيتم تثبيت هذه الوجبة كأرشيف دائم يمكنك الرجوع إليه في أي وقت ومقارنته بالوجبات القادمة، وستتمكن من إنشاء وجبة جديدة والبدء بتجهيز القاعة.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsCompleteBatchModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchCompletion}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-purple-900/40 active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>تأكيد إتمام وتجاوز الوجبة والبدء بوجبة جديدة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🖨️ MODAL: PRINTABLE / PREVIEW INVOICE */}
      {/* ============================================================ */}
      {previewInvoice && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-5 max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span>وصل بيع وتسويق دواجن رسمي</span>
              </span>
              <button
                onClick={() => setPreviewInvoice(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-white text-slate-900 p-6 rounded-2xl shadow-xl space-y-4 font-sans text-xs">
              <div className="border-b-2 border-slate-900 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black">{settings.farmName || 'حقل دواجن اللاحم'}</h3>
                  <p className="text-slate-600 text-[11px]">وصل تسويق دواجن حية بالوزن وخصم الصناديق</p>
                </div>
                <div className="text-left font-mono">
                  <div className="text-base font-bold text-slate-900">{previewInvoice.invoiceNumber}</div>
                  <div className="text-slate-500 text-[11px]">{previewInvoice.date}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-3 bg-slate-100 rounded-xl">
                <div>
                  <span className="text-slate-500 block text-[10px]">المشتري / التاجر:</span>
                  <strong className="text-sm font-bold text-slate-900">{previewInvoice.customerName}</strong>
                  {previewInvoice.customerPhone && (
                    <div className="text-[10px] text-slate-600 font-mono mt-0.5">
                      هاتف: {previewInvoice.customerPhone}
                    </div>
                  )}
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الوجبة والقاعة:</span>
                  <strong className="text-slate-900 font-mono">{batch.name}</strong>
                  {previewInvoice.truckNumber && (
                    <div className="text-[10px] text-slate-600 mt-0.5">
                      سيارة: {previewInvoice.truckNumber}
                    </div>
                  )}
                </div>
              </div>

              {/* Crate bundles summary if present */}
              {previewInvoice.bundles && previewInvoice.bundles.length > 0 && (
                <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200 text-[11px]">
                  <strong>تفاصيل وزن الصناديق بواسطة الصفاط:</strong> عدد الرزم (
                  {previewInvoice.bundles.length}) • إجمالي الصناديق ({previewInvoice.cratesCount || 0}) •
                  وزن الصندوق الفارغ ({previewInvoice.tareWeightPerCrateKg || 5} كغم) •
                  إجمالي وزن الصناديق المخصوم ({previewInvoice.totalTareWeightKg || 0} كغم).
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 text-center py-2 border-y border-slate-200 font-mono">
                <div>
                  <span className="text-slate-500 text-[10px] block">عدد الطيور</span>
                  <strong className="text-base text-slate-900">
                    {previewInvoice.birdsCount.toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">الوزن الصافي (كغم)</span>
                  <strong className="text-base text-slate-900">
                    {previewInvoice.totalWeightKg.toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">معدل وزن الطير</span>
                  <strong className="text-base text-slate-900">
                    {previewInvoice.averageWeightKg.toFixed(2)} كغم
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-slate-700">
                  <span>سعر الكيلو / الوحدة:</span>
                  <strong className="font-mono">
                    {previewInvoice.pricePerKg.toLocaleString()} {settings.currencySymbol}
                  </strong>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 pt-1 border-t border-slate-200">
                  <span>المبلغ الإجمالي للوصل:</span>
                  <span className="font-mono text-emerald-700">
                    {Math.round(previewInvoice.totalAmount).toLocaleString()} {settings.currencySymbol}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-800 font-bold">
                  <span>الواصل نقداً (كاش):</span>
                  <span className="font-mono">
                    {Math.round(previewInvoice.amountPaid).toLocaleString()} {settings.currencySymbol}
                  </span>
                </div>
                <div className="flex justify-between text-rose-700 font-bold">
                  <span>المتبقي بذمة المشتري (دين):</span>
                  <span className="font-mono">
                    {Math.round(previewInvoice.amountDue).toLocaleString()} {settings.currencySymbol}
                  </span>
                </div>
              </div>

              {previewInvoice.notes && (
                <div className="p-2 bg-slate-50 rounded text-[11px] text-slate-600">
                  <strong>ملاحظات:</strong> {previewInvoice.notes}
                </div>
              )}

              <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between text-[11px] text-slate-500">
                <div>توقيع البائع: ....................</div>
                <div>توقيع المستلم / المشتري: ....................</div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الوصل</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🗑️ MODAL: CONFIRM DELETE INVOICE */}
      {/* ============================================================ */}
      {deleteInvoiceId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-600/70 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-white text-base">هل أنت متأكد من حذف هذا الوصل؟</h3>
            <p className="text-xs text-slate-400">
              سيتم إرجاع عدد الطيور المباعة في هذا الوصل إلى رصيد القاعة المتبقي، وتعديل إجمالي الإيرادات فوراً.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteInvoiceId(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteSaleInvoice && deleteInvoiceId) {
                    onDeleteSaleInvoice(deleteInvoiceId);
                  }
                  setDeleteInvoiceId(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🗑️ MODAL: CONFIRM DELETE MANURE SALE */}
      {/* ============================================================ */}
      {deleteManureId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-600/70 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-white text-base">هل أنت متأكد من حذف وصل بيع السماد / الروث؟</h3>
            <p className="text-xs text-slate-400">
              سيتم خصم قيمة هذا الوصل من إجمالي إيرادات الروث وصافي أرباح الوجبة.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteManureId(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteManureSale && deleteManureId) {
                    onDeleteManureSale(deleteManureId);
                  }
                  setDeleteManureId(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 👤 MODAL: ADD / EDIT BUYER CONTACT */}
      {/* ============================================================ */}
      {isBuyerModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-cyan-500/70 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xl">
                  {editingBuyer ? '✏️' : '👤'}
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    {editingBuyer ? 'تعديل بيانات المشتري والاتصال' : 'إضافة مشتري / تاجر جديد لدليل التسويق'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    تسجيل الاسم ورقم الهاتف وحالة الاتصال لسهولة التواصل في مواسم البيع
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsBuyerModalOpen(false);
                  setEditingBuyer(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBuyerModalSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  اسم المشتري / التاجر / القصاب *
                </label>
                <input
                  type="text"
                  required
                  value={buyerFormName}
                  onChange={(e) => setBuyerFormName(e.target.value)}
                  placeholder="مثال: أبو علي القصاب، تاجر الكرخ، شركة الفرات..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  رقم الهاتف (للاتصال المباشر) *
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                  <input
                    type="tel"
                    value={buyerFormPhone}
                    onChange={(e) => setBuyerFormPhone(e.target.value)}
                    placeholder="مثال: 07801234567 أو 07709876543"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white font-mono focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">نوع الشراء</label>
                  <select
                    value={buyerFormType}
                    onChange={(e) => setBuyerFormType(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none font-sans"
                  >
                    <option value="chicken">🐔 دجاج لحم</option>
                    <option value="manure">🌾 سماد / روث</option>
                    <option value="both">🌟 كلاهما (دجاج + سماد)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">حالة الاتصال الحالية</label>
                  <select
                    value={buyerFormStatus}
                    onChange={(e) => setBuyerFormStatus(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none font-sans"
                  >
                    <option value="not_contacted">⏳ لم يتم الاتصال به</option>
                    <option value="called">📞 تم الاتصال به</option>
                    <option value="agreed">🤝 جاهز للشراء / متفق</option>
                    <option value="busy">📵 لم يرد / مشغول</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={buyerFormNotes}
                  onChange={(e) => setBuyerFormNotes(e.target.value)}
                  placeholder="مثال: يفضل أوزان 2.2 إلى 2.5 كغم، يسحب دفعة كل يومين، يدفع كاش عند التحميل..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsBuyerModalOpen(false);
                    setEditingBuyer(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs shadow-md shadow-emerald-950/40 cursor-pointer"
                >
                  {editingBuyer ? 'حفظ التعديلات' : 'إضافة المشتري'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🗑️ MODAL: CONFIRM DELETE SINGLE BUYER */}
      {/* ============================================================ */}
      {deleteBuyerTarget && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-600/70 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center text-2xl mx-auto">
              🗑️
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-bold text-white text-base">
                مسح ({deleteBuyerTarget.name}) من دليل الاتصال؟
              </h3>
              <p className="text-xs text-slate-400">
                سيتم مسح هذا المشتري من قائمة الاتصال للتسويق (مناسب لتنظيف القائمة بعد الاتصال به)، ولن يؤثر ذلك على الوصولات المحفوظة أو السجلات المالية التاريخية.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteBuyerTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBuyer}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer shadow-md shadow-red-950/40"
              >
                تأكيد المسح والحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 🧹 MODAL: CONFIRM CLEAR CONTACTED BUYERS */}
      {/* ============================================================ */}
      {showClearContactedConfirm && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-600/70 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-2xl mx-auto">
              🧹
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-bold text-white text-base">
                مسح جميع من تم الاتصال بهم من القائمة؟
              </h3>
              <p className="text-xs text-slate-400">
                سيتم حذف وإخفاء المشترين الذين تم تحديد حالتهم بـ "تم الاتصال به" أو "جاهز للشراء" من دليل الاتصال، لتفريغ القائمة وإبقاء المشترين الذين بانتظار الاتصال فقط.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowClearContactedConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleClearContactedBuyers}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs cursor-pointer shadow-md shadow-amber-950/40"
              >
                تأكيد مسح من تم الاتصال بهم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* ⚠️ MODAL: CONFIRM CLEAR ALL BUYERS */}
      {/* ============================================================ */}
      {showClearAllConfirm && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-600/70 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center text-2xl mx-auto">
              ⚠️
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-bold text-white text-base">
                تفريغ دليل الاتصال بالكامل؟
              </h3>
              <p className="text-xs text-slate-400">
                سيتم مسح جميع المشترين من دليل الاتصال النشط. يمكنك استرجاعهم في أي وقت من خلال زر "استرجاع المحذوفين".
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowClearAllConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleClearAllBuyers}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer shadow-md shadow-red-950/40"
              >
                تفريغ القائمة بالكامل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📊 EXPENSE CATEGORY QUANTITY & BREAKDOWN MODAL */}
      {selectedExpenseCategory && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xl font-bold">
                  📊
                </div>
                <div>
                  <h3 className="font-bold text-white text-base sm:text-lg">
                    تفصيل مصاريف باب: {expenseCategoryLabels[selectedExpenseCategory] || selectedExpenseCategory}
                  </h3>
                  <p className="text-xs text-slate-400">
                    توزيع الكميات والأنواع والمبالغ المدخلة من قبل المربي بدقة
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedExpenseCategory(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Aggregated Quantities Summary */}
            <div className="space-y-3">
              {selectedCategoryBreakdown.headlineText && (
                <div className="p-3 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-xs font-bold text-emerald-300 leading-relaxed">
                  {selectedCategoryBreakdown.headlineText}
                </div>
              )}
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <span>📦 ملخص الكميات والأنواع المسجلة (حسب الوصف والكمية):</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {aggregatedExpenseItemsForCategory.map((item, idx) => (
                  <div key={idx} className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-white font-bold text-sm">{item.name}</span>
                      <span className="text-emerald-400 font-mono font-bold text-sm text-left">
                        {item.totalQuantity.toLocaleString()} {item.unit}
                        {item.totalTonEquivalent ? ` (${item.totalTonEquivalent} طن)` : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>عدد السجلات: {item.count}</span>
                      <span className="font-mono text-amber-300">{Math.round(item.totalCost).toLocaleString()} {settings.currencySymbol}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Detailed Expense Entries List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                📝 قائمة السجلات التفصيلية لهذا الباب:
              </h4>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {filteredExpensesForCategory.map((exp) => {
                  const analyzed = analyzeExpenseRow(exp, batch.id);
                  return (
                  <div key={exp.id} className="p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-white font-bold">{exp.itemName}</strong>
                        <span className="text-emerald-400 font-mono">
                          {analyzed.parsedQuantity} {analyzed.parsedUnit}
                          {analyzed.tonEquivalent ? ` (${analyzed.tonEquivalent} طن)` : ''}
                        </span>
                      </div>
                      {exp.notes && (
                        <p className="text-[11px] text-slate-400">
                          {exp.notes}
                        </p>
                      )}
                      <span className="text-[10px] text-slate-500 font-mono block">{exp.date}</span>
                    </div>
                    <div className="text-left shrink-0">
                      <strong className="text-white font-mono block text-sm">
                        {Math.round(exp.totalPrice).toLocaleString()} {settings.currencySymbol}
                      </strong>
                      <span className={`text-[10px] ${exp.paymentStatus === 'paid' ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {exp.paymentStatus === 'paid' ? 'مدفوع كاش' : 'دين'}
                      </span>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>

            {/* Close Modal Button */}
            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                onClick={() => setSelectedExpenseCategory(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
