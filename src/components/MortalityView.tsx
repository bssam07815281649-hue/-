import React, { useState, useMemo } from 'react';
import { Batch, DailyRecord, MortalityRecord, ConsumptionRecord } from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import { NumberInput } from './NumberInput';
import {
  Skull,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Plus,
  Calendar,
  ShieldCheck,
  Pencil,
  Trash2,
  X,
  Save,
  RotateCcw,
  Search,
  Lock,
  ArrowUpDown,
  CheckCircle2,
  Activity,
  FileSpreadsheet,
  Utensils,
  ChefHat,
  Gift,
  Users,
  Clock,
  HeartHandshake
} from 'lucide-react';

interface MortalityViewProps {
  batch: Batch;
  records: DailyRecord[];
  mortalities: MortalityRecord[];
  consumptions?: ConsumptionRecord[];
  onAddMortalityRecord: (record: MortalityRecord) => void;
  onDeleteMortalityRecord?: (ageDays: number) => void;
  onDeleteDayCompletely?: (ageDays: number) => void;
  onSaveConsumption?: (record: ConsumptionRecord) => void;
  onDeleteConsumption?: (id: string) => void;
  onShowWhyModal: (title: string, reason: string) => void;
}

const COMMON_CAUSES = [
  'طبيعي / إجهاد روتيني',
  'التهاب سرة ومح (Omphalitis)',
  'صدمة برد وتكدس',
  'إجهاد حراري ولهاث',
  'التهاب أمعاء (Enteritis)',
  'كوكسيديا معوية (Coccidiosis)',
  'مشاكل تنفسية / رد فعل لقاح',
  'استسقاء وموت فجأة (SDS / Ascites)',
  'سموم فطرية في العلف',
  'مشاكل في الأرجل وحركة الطائر',
  'أخرى / قيد الفحص والتشريح',
];

export const MortalityView: React.FC<MortalityViewProps> = ({
  batch,
  records,
  mortalities,
  consumptions = [],
  onAddMortalityRecord,
  onDeleteMortalityRecord,
  onDeleteDayCompletely,
  onSaveConsumption,
  onDeleteConsumption,
  onShowWhyModal,
}) => {
  // Main Sub-Tab switcher: 'mortality' | 'consumption'
  const [activeSection, setActiveSection] = useState<'mortality' | 'consumption'>('mortality');

  // Sort and Search State for Mortality
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit Modal State for Mortality
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editingDay, setEditingDay] = useState<{
    ageDays: number;
    date: string;
    count: number;
    recordedCause: string;
    suspectedCause: string;
    symptoms: string;
    actionTaken: string;
    notes: string;
  } | null>(null);

  // Add New Day Modal State for Mortality
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [newDay, setNewDay] = useState<{
    ageDays: number;
    date: string;
    count: number;
    recordedCause: string;
    suspectedCause: string;
    symptoms: string;
    actionTaken: string;
    notes: string;
  }>({
    ageDays: 1,
    date: new Date().toISOString().split('T')[0],
    count: 0,
    recordedCause: 'طبيعي / إجهاد روتيني',
    suspectedCause: '',
    symptoms: '',
    actionTaken: '',
    notes: '',
  });

  // Delete / Reset Confirmation Modal for Mortality
  const [deleteConfirm, setDeleteConfirm] = useState<{
    ageDays: number;
    count: number;
    date: string;
  } | null>(null);

  // Consumption State & Modals
  const [consumptionSearchTerm, setConsumptionSearchTerm] = useState<string>('');
  const [isConsumptionModalOpen, setIsConsumptionModalOpen] = useState<boolean>(false);
  const [editingConsumption, setEditingConsumption] = useState<ConsumptionRecord | null>(null);
  const [consumptionForm, setConsumptionForm] = useState<{
    date: string;
    time: string;
    ageDays: number;
    count: number;
    recipient: string;
    approxWeightKg: number | '';
    notes: string;
  }>({
    date: new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().slice(0, 5),
    ageDays: 1,
    count: 2,
    recipient: 'أكل البيت / العائلة',
    approxWeightKg: '',
    notes: '',
  });
  const [deleteConsumptionId, setDeleteConsumptionId] = useState<string | null>(null);

  // Derived current metrics
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentFlockAge = lastRecord ? lastRecord.ageDays : 1;
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;

  // Calculate actual pure total mortality without duplicates
  const totalMortality = records.reduce((sum, r) => sum + (r.mortalityCount || 0) + (r.cullsCount || 0), 0);
  const totalMortalityRate = batch.initialChicksCount > 0 ? (totalMortality / batch.initialChicksCount) * 100 : 0;

  // Trend analysis
  const recentDays = records.slice(-5);
  const isRising = recentDays.length >= 3 && recentDays[recentDays.length - 1].mortalityCount > recentDays[0].mortalityCount;
  const highestDay = records.reduce((max, r) => (r.mortalityCount > max.mortalityCount ? r : max), records[0] || { mortalityCount: 0, ageDays: 1, date: '' });

  // Standard comparison
  const standard = getStandardForAge(currentFlockAge);
  const expectedDailyMortality = Math.round(standard.maxExpectedDailyMortalityRate * (batch.initialChicksCount / 100));

  // Sorted and filtered ledger records
  const sortedRecords = useMemo(() => {
    let list = [...records];
    list.sort((a, b) => sortAsc ? a.ageDays - b.ageDays : b.ageDays - a.ageDays);

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter((r) => {
        const mort = mortalities.find((m) => m.ageDays === r.ageDays);
        return (
          r.ageDays.toString().includes(q) ||
          r.date.includes(q) ||
          r.mortalityCount.toString().includes(q) ||
          (mort?.recordedCause || '').toLowerCase().includes(q) ||
          (mort?.suspectedCause || '').toLowerCase().includes(q) ||
          (r.notes || '').toLowerCase().includes(q)
        );
      });
    }

    return list;
  }, [records, mortalities, sortAsc, searchTerm]);

  // Open Edit Modal for a specific day
  const handleOpenEditModal = (targetAge: number) => {
    const existingRec = records.find((r) => r.ageDays === targetAge);
    const existingMort = mortalities.find((m) => m.ageDays === targetAge);

    setEditingDay({
      ageDays: targetAge,
      date: existingRec ? existingRec.date : existingMort ? existingMort.date : new Date().toISOString().split('T')[0],
      count: existingRec ? existingRec.mortalityCount : existingMort ? existingMort.count : 0,
      recordedCause: existingMort?.recordedCause || 'طبيعي / إجهاد روتيني',
      suspectedCause: existingMort?.suspectedCause || existingRec?.symptoms || '',
      symptoms: existingMort?.symptoms?.join('، ') || existingRec?.symptoms || '',
      actionTaken: existingMort?.actionTaken || existingRec?.medicationsGiven || '',
      notes: existingMort?.notes || existingRec?.notes || '',
    });
    setIsEditModalOpen(true);
  };

  // Save Edit
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay) return;

    const existingRec = records.find((r) => r.ageDays === editingDay.ageDays);
    const birdsAtStart = existingRec ? existingRec.startBirdsCount : currentBirds;
    const ratePercent = birdsAtStart > 0 ? (editingDay.count / birdsAtStart) * 100 : 0;

    const updatedMortRecord: MortalityRecord = {
      id: `MORT-${batch.id}-${editingDay.ageDays}`,
      batchId: batch.id,
      date: editingDay.date,
      ageDays: editingDay.ageDays,
      count: editingDay.count,
      ratePercent,
      recordedCause: editingDay.recordedCause,
      suspectedCause: editingDay.suspectedCause || editingDay.symptoms,
      symptoms: editingDay.symptoms ? editingDay.symptoms.split('،').map((s) => s.trim()) : [],
      actionTaken: editingDay.actionTaken,
      notes: editingDay.notes,
    };

    onAddMortalityRecord(updatedMortRecord);
    setIsEditModalOpen(false);
    setEditingDay(null);

    setToastMessage(`✅ تم تحديث وتثبيت هلاك اليوم ${editingDay.ageDays} بنجاح إلى (${editingDay.count} طيور) دون أي تكرار.`);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Open Add Day Modal
  const handleOpenAddModal = () => {
    const nextAge = records.length > 0 ? Math.max(...records.map((r) => r.ageDays)) + 1 : 1;
    setNewDay({
      ageDays: nextAge,
      date: new Date().toISOString().split('T')[0],
      count: 0,
      recordedCause: 'طبيعي / إجهاد روتيني',
      suspectedCause: '',
      symptoms: '',
      actionTaken: '',
      notes: '',
    });
    setIsAddModalOpen(true);
  };

  // Save Add Day
  const handleSaveAddDay = (e: React.FormEvent) => {
    e.preventDefault();

    const existingRec = records.find((r) => r.ageDays === newDay.ageDays);
    const birdsAtStart = existingRec ? existingRec.startBirdsCount : currentBirds;
    const ratePercent = birdsAtStart > 0 ? (newDay.count / birdsAtStart) * 100 : 0;

    const newMortRecord: MortalityRecord = {
      id: `MORT-${batch.id}-${newDay.ageDays}`,
      batchId: batch.id,
      date: newDay.date,
      ageDays: newDay.ageDays,
      count: newDay.count,
      ratePercent,
      recordedCause: newDay.recordedCause,
      suspectedCause: newDay.suspectedCause || newDay.symptoms,
      symptoms: newDay.symptoms ? newDay.symptoms.split('،').map((s) => s.trim()) : [],
      actionTaken: newDay.actionTaken,
      notes: newDay.notes,
    };

    onAddMortalityRecord(newMortRecord);
    setIsAddModalOpen(false);

    setToastMessage(`✅ تم تسجيل وتثبيت هلاك اليوم ${newDay.ageDays} بنجاح (${newDay.count} طيور).`);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Handle Reset to 0
  const handleConfirmResetZero = () => {
    if (!deleteConfirm) return;
    const targetAge = deleteConfirm.ageDays;

    if (onDeleteMortalityRecord) {
      onDeleteMortalityRecord(targetAge);
    } else {
      onAddMortalityRecord({
        id: `MORT-${batch.id}-${targetAge}`,
        batchId: batch.id,
        date: deleteConfirm.date,
        ageDays: targetAge,
        count: 0,
        ratePercent: 0,
        recordedCause: 'تم تصفير الهلاك بواسطة المربي',
        suspectedCause: '',
        symptoms: [],
        actionTaken: '',
        notes: 'تم تصفير الهلاك',
      });
    }

    setDeleteConfirm(null);
    setToastMessage(`✅ تم تصفير هلاك اليوم ${targetAge} بنجاح (0 طيور).`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Handle Complete Deletion of Day
  const handleConfirmDeleteComplete = () => {
    if (!deleteConfirm) return;
    const targetAge = deleteConfirm.ageDays;

    if (onDeleteDayCompletely) {
      onDeleteDayCompletely(targetAge);
    } else if (onDeleteMortalityRecord) {
      onDeleteMortalityRecord(targetAge);
    }

    setDeleteConfirm(null);
    setToastMessage(`🗑️ تم حذف اليوم ${targetAge} بالكامل من السجل.`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filtered and sorted consumptions for this batch
  const batchConsumptions = useMemo(() => {
    return (consumptions || []).filter((c) => c.batchId === batch.id);
  }, [consumptions, batch.id]);

  const totalConsumedBirds = useMemo(() => {
    return batchConsumptions.reduce((sum, c) => sum + (c.count || 0), 0);
  }, [batchConsumptions]);

  const sortedConsumptions = useMemo(() => {
    let list = [...batchConsumptions];
    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    if (consumptionSearchTerm.trim()) {
      const q = consumptionSearchTerm.toLowerCase();
      list = list.filter(
        (c) =>
          c.recipient.toLowerCase().includes(q) ||
          (c.notes && c.notes.toLowerCase().includes(q)) ||
          c.date.includes(q) ||
          c.count.toString().includes(q)
      );
    }
    return list;
  }, [batchConsumptions, consumptionSearchTerm]);

  // Open Add Consumption Modal
  const handleOpenAddConsumption = () => {
    setEditingConsumption(null);
    setConsumptionForm({
      date: new Date().toISOString().split('T')[0],
      time: new Date().toTimeString().slice(0, 5),
      ageDays: currentFlockAge,
      count: 2,
      recipient: 'أكل البيت / العائلة',
      approxWeightKg: lastRecord?.averageWeightGrams ? Math.round((lastRecord.averageWeightGrams / 1000) * 100) / 100 : '',
      notes: '',
    });
    setIsConsumptionModalOpen(true);
  };

  // Open Edit Consumption Modal
  const handleOpenEditConsumption = (rec: ConsumptionRecord) => {
    setEditingConsumption(rec);
    setConsumptionForm({
      date: rec.date,
      time: rec.time || new Date().toTimeString().slice(0, 5),
      ageDays: rec.ageDays,
      count: rec.count,
      recipient: rec.recipient,
      approxWeightKg: rec.approxWeightKg || '',
      notes: rec.notes || '',
    });
    setIsConsumptionModalOpen(true);
  };

  // Save Consumption Record
  const handleSaveConsumption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveConsumption) return;
    const countNum = Number(consumptionForm.count) || 1;
    const savedRec: ConsumptionRecord = {
      id: editingConsumption ? editingConsumption.id : `CONS-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      date: consumptionForm.date,
      time: consumptionForm.time || undefined,
      ageDays: Number(consumptionForm.ageDays) || currentFlockAge,
      count: countNum,
      recipient: consumptionForm.recipient.trim() || 'أكل البيت',
      approxWeightKg: consumptionForm.approxWeightKg !== '' ? Number(consumptionForm.approxWeightKg) : undefined,
      notes: consumptionForm.notes.trim() || undefined,
      createdAt: editingConsumption?.createdAt || new Date().toISOString(),
    };

    onSaveConsumption(savedRec);
    setIsConsumptionModalOpen(false);
    setEditingConsumption(null);
    setToastMessage(`🍗 تم تسجيل استهلاك (${savedRec.count} طيور) لـ (${savedRec.recipient}) بنجاح وتم خصمها من الطيور الحية.`);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Confirm Delete Consumption
  const handleConfirmDeleteConsumption = () => {
    if (deleteConsumptionId && onDeleteConsumption) {
      onDeleteConsumption(deleteConsumptionId);
      setDeleteConsumptionId(null);
      setToastMessage('🗑️ تم حذف قيد الاستهلاك بنجاح وإعادة الطيور للرصيد الحي.');
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  // Check if selected age in Add Modal already exists
  const isAddDayAlreadyExisting = records.some((r) => r.ageDays === newDay.ageDays);
  const existingDayRecord = records.find((r) => r.ageDays === newDay.ageDays);

  return (
    <div className="space-y-6 pb-20">
      {/* Top Banner with Strict Protection Guarantee */}
      <div className="bg-gradient-to-r from-red-950/80 via-slate-900 to-slate-900 border border-red-800/60 rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>سجل مثبت ومحمي من التعديل التلقائي</span>
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {batch.name} ({batch.id})
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              سجل الهلاكات بالايام — ثابت وغير قابل للتغيير التلقائي
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl leading-relaxed">
              سجل يومي دقيق ومستقل لكل يوم. لا يزيد أي رقم ولا تتراكم الهلاكات عند تحديث الصفحة أو مراجعة البيانات. يمكنك تعديل أي يوم أو إضافة يوم جديد بأمان وموثوقية كاملة.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeSection === 'mortality' ? (
              <button
                onClick={handleOpenAddModal}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-900/40 transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة هلاك ليوم جديد</span>
              </button>
            ) : (
              <button
                onClick={handleOpenAddConsumption}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-amber-900/40 transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>تسجيل أكل / ضيافة / إهداء</span>
              </button>
            )}
          </div>
        </div>

        {/* Protection Note */}
        <div className="mt-4 pt-3 border-t border-red-900/40 flex items-center gap-2 text-xs text-emerald-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong>ضمان ثبات السجل:</strong> لا تتغير الأرقام إلا إذا فتحت السجل بنفسك وضغطت على "تعديل" ليوم محدد أو "إضافة يوم جديد".
          </span>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div className="mt-4 p-3 rounded-2xl bg-emerald-950/90 border border-emerald-500 text-emerald-200 text-xs font-bold flex items-center gap-2 animate-fade-in shadow-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>

      {/* SUB-TAB SWITCHER */}
      <div className="flex flex-wrap items-center gap-2.5 bg-slate-900/90 p-2 rounded-2xl border border-slate-800 backdrop-blur-md">
        <button
          onClick={() => setActiveSection('mortality')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl font-bold text-xs sm:text-sm transition ${
            activeSection === 'mortality'
              ? 'bg-gradient-to-r from-red-600 to-red-500 text-white shadow-lg shadow-red-900/40'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Skull className="w-4 h-4 text-red-300" />
          <span>1. سجل الهلاكات المرضية والنافقة</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-black/40 text-red-200">
            {totalMortality} طير ({totalMortalityRate.toFixed(2)}%)
          </span>
        </button>

        <button
          onClick={() => setActiveSection('consumption')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl font-bold text-xs sm:text-sm transition ${
            activeSection === 'consumption'
              ? 'bg-gradient-to-r from-amber-600 to-orange-500 text-white shadow-lg shadow-amber-900/40'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Utensils className="w-4 h-4 text-amber-300" />
          <span>2. خانة الأكل والاستهلاك والضيافة والإهداء</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-black/40 text-amber-200">
            {totalConsumedBirds} طير
          </span>
          <span className="hidden md:inline-block text-[11px] font-normal text-amber-300/80 mr-1">
            (ينقص من العدد ولا يُحسب هلاكاً)
          </span>
        </button>
      </div>

      {activeSection === 'mortality' ? (
        <>
          {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">إجمالي الهلاكات التراكمية (الصافي الفعلي)</span>
          <div className="text-3xl font-black text-red-400 font-mono">{totalMortality}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            مجموع دقيق للأيام من أصل {batch.initialChicksCount.toLocaleString()} صوص
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">نسبة الهلاك التراكمية</span>
          <div className="text-3xl font-black text-red-400 font-mono">{totalMortalityRate.toFixed(2)}%</div>
          <span className="text-[11px] text-emerald-400 mt-1 block">
            {totalMortalityRate <= 3.5 ? 'ضمن الحد الطبيعي المقبول (<3.5%)' : 'مرتفع فوق المعيار القياسي'}
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">العدد الحي الحالي في القاعة</span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">
            {currentBirds.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            نسبة البقاء: {(100 - totalMortalityRate).toFixed(1)}%
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">الأيام المسجلة في السجل</span>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono flex items-center gap-2">
            <span>{records.length}</span>
            <span className="text-xs font-normal text-slate-400">يوماً (عمر {currentFlockAge})</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            أعلى يوم: {highestDay.mortalityCount} طيور (يوم {highestDay.ageDays})
          </span>
        </div>
      </div>

      {/* DEDICATED DAILY MORTALITY LEDGER TABLE (سجل الهلاكات بالايام) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        {/* Table Control Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center font-bold text-lg">
              📋
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white flex items-center gap-2">
                <span>سجل الهلاكات اليومي المفصل بالايام</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                  {records.length} يوماً مسجلاً
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                لكل يوم سطر خاص به، يمكنك تعديل أي يوم أو تصفيره أو مسحه في أي وقت دون التأثير على بقية الأيام
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="بحث باليوم أو السبب..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Sort Toggle */}
            <button
              onClick={() => setSortAsc(!sortAsc)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition flex items-center gap-1"
              title="تغيير ترتيب الأيام"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{sortAsc ? 'من اليوم 1 للأخير' : 'من الأخير لليوم 1'}</span>
            </button>

            {/* Add New Day Button */}
            <button
              onClick={handleOpenAddModal}
              className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة يوم جديد</span>
            </button>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-3">العمر (اليوم)</th>
                <th className="py-3 px-3">التاريخ</th>
                <th className="py-3 px-3 text-center">هلاكات اليوم ☠️</th>
                <th className="py-3 px-3">نسبة الهلاك لليوم</th>
                <th className="py-3 px-3">الهلاك التراكمي</th>
                <th className="py-3 px-3">العدد الحي المتبقي</th>
                <th className="py-3 px-3">السبب المسجل / المرجح</th>
                <th className="py-3 px-3">الإجراء أو الملاحظة</th>
                <th className="py-3 px-3 text-center">تعديل ومسح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {sortedRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    لا توجد سجلات هلاك مطابقة. اضغط على "إضافة هلاك ليوم جديد" للبدء.
                  </td>
                </tr>
              ) : (
                sortedRecords.map((rec) => {
                  const mortItem = mortalities.find((m) => m.ageDays === rec.ageDays);
                  const isSpike = rec.mortalityCount > expectedDailyMortality;

                  return (
                    <tr
                      key={rec.id}
                      className={`transition ${
                        isSpike
                          ? 'bg-red-950/20 hover:bg-red-950/30'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Age Day */}
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-1 rounded-lg font-bold font-mono text-xs bg-slate-800 text-slate-200 border border-slate-700 inline-block">
                          اليوم {rec.ageDays}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3 px-3 font-mono text-slate-300 whitespace-nowrap">
                        {rec.date}
                      </td>

                      {/* Mortality Count */}
                      <td className="py-3 px-3 text-center font-mono font-bold text-sm">
                        <span className={`px-3 py-1 rounded-full inline-block font-mono ${
                          rec.mortalityCount === 0
                            ? 'text-emerald-400 bg-emerald-950/40 border border-emerald-900/60'
                            : isSpike
                            ? 'text-red-300 bg-red-950 border border-red-700 animate-pulse'
                            : 'text-red-400 bg-red-950/50 border border-red-900/60'
                        }`}>
                          {rec.mortalityCount}
                        </span>
                      </td>

                      {/* Daily Rate */}
                      <td className="py-3 px-3 font-mono text-slate-300">
                        {rec.calculated.dailyMortalityRate.toFixed(2)}%
                      </td>

                      {/* Cumulative Mortality */}
                      <td className="py-3 px-3 font-mono font-bold text-slate-200">
                        {rec.calculated.cumulativeMortality}{' '}
                        <span className="text-[10px] text-slate-500 font-normal">
                          ({rec.calculated.cumulativeMortalityRate.toFixed(2)}%)
                        </span>
                      </td>

                      {/* Remaining Birds */}
                      <td className="py-3 px-3 font-mono font-bold text-emerald-400">
                        {rec.endBirdsCount.toLocaleString()}
                      </td>

                      {/* Reason */}
                      <td className="py-3 px-3 text-slate-200 max-w-xs truncate">
                        {mortItem?.recordedCause || mortItem?.suspectedCause || (rec.mortalityCount === 0 ? 'لا توجد هلاكات (ممتاز)' : 'طبيعي')}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3 text-slate-400 max-w-xs truncate">
                        {mortItem?.actionTaken || rec.medicationsGiven || rec.notes || '—'}
                      </td>

                      {/* Actions: Edit & Delete */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(rec.ageDays)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/80 font-bold transition flex items-center gap-1 text-[11px] shadow-xs active:scale-95"
                            title="تعديل هلاك هذا اليوم"
                          >
                            <Pencil className="w-3.5 h-3.5 text-emerald-400" />
                            <span>تعديل السجل</span>
                          </button>

                          <button
                            onClick={() => setDeleteConfirm({
                              ageDays: rec.ageDays,
                              count: rec.mortalityCount,
                              date: rec.date,
                            })}
                            className="px-2.5 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/80 font-bold transition flex items-center gap-1 text-[11px] shadow-xs active:scale-95"
                            title="مسح أو تصفير هلاك هذا اليوم"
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
          </table>
        </div>
      </div>
        </>
      ) : (
        /* ============================================================ */
        /* 🍗 CONSUMPTION & HOME SLAUGHTER SECTION (قسم الأكل والاستهلاك) */
        /* ============================================================ */
        <div className="space-y-6">
          {/* Informational Banner */}
          <div className="bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900 border border-amber-700/50 rounded-3xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 text-xl border border-amber-500/30">
                🍗
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <span>خانة الأكل والاستهلاك المنزلي والضيافة والإهداء</span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                    خصم سليم من الرصيد الحي
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-3xl">
                  هذه الخانة مخصصة للطيور التي أكلتها بالبيت أو ضيّفت بها أو أهديتها. <strong>هذه الطيور سليمة ولم تمت بمرض</strong>، لذلك يقوم النظام بخصمها وتنزيلها تلقائياً من العدد الإجمالي للطيور الحية بالقاعة، <strong>ولا تدخل أبداً في نسبة ومعدل الهلاكات المرضية</strong>.
                </p>
              </div>
            </div>

            <button
              onClick={handleOpenAddConsumption}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white font-bold text-xs sm:text-sm shadow-xl shadow-amber-900/40 transition active:scale-95 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل وجبة أكل / إهداء جديدة</span>
            </button>
          </div>

          {/* Consumption KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-400 block mb-1">إجمالي الطيور المأكولة والمستهلكة</span>
              <div className="text-3xl font-black text-amber-400 font-mono">{totalConsumedBirds}</div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                طير تم ذبحه واستهلاكه طازجاً
              </span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-400 block mb-1">عدد مرات الذبح والوجبات</span>
              <div className="text-3xl font-black text-orange-400 font-mono">{batchConsumptions.length}</div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                مرة مسجلة في السجل
              </span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-400 block mb-1">الرصيد الحي المتبقي بالقاعة</span>
              <div className="text-3xl font-black text-emerald-400 font-mono">
                {currentBirds.toLocaleString()}
              </div>
              <span className="text-[11px] text-emerald-400 mt-1 block">
                طائر حي بعد خصم الهلاك والأكل
              </span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-400 block mb-1">متوسط الطيور في الوجبة</span>
              <div className="text-3xl font-black text-cyan-400 font-mono">
                {batchConsumptions.length > 0 ? (totalConsumedBirds / batchConsumptions.length).toFixed(1) : '0'}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                طير لكل مناسبة أو ذبح
              </span>
            </div>
          </div>

          {/* Consumption Records Ledger Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold text-lg">
                  🍲
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-white flex items-center gap-2">
                    <span>قائمة سجلات الأكل والضيافة والإهداء</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 font-mono">
                      {batchConsumptions.length} قيد مسجل
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    توثيق كامل للعدد وتاريخه ولمن أُعطيت الطيور والملاحظات
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="بحث بالمستلم أو الملاحظات..."
                    value={consumptionSearchTerm}
                    onChange={(e) => setConsumptionSearchTerm(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  onClick={handleOpenAddConsumption}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل استهلاك</span>
                </button>
              </div>
            </div>

            {sortedConsumptions.length === 0 ? (
              <div className="text-center py-12 px-4 border border-dashed border-slate-800 rounded-2xl bg-slate-950/40">
                <Utensils className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-300">لا توجد سجلات أكل أو استهلاك منزلي مسجلة حتى الآن</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  إذا أكلت طيوراً للبيت أو أهديتها أو ضيّفت بها ضيوفك، اضغط على الزر أدناه لتسجيلها وخصمها من الرصيد الحي دون رفع نسبة الهلاك.
                </p>
                <button
                  onClick={handleOpenAddConsumption}
                  className="mt-4 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل أول وجبة أكل</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-3">التاريخ والوقت</th>
                      <th className="py-3 px-3">العمر (اليوم)</th>
                      <th className="py-3 px-3 text-center">عدد الطيور المأكولة 🍗</th>
                      <th className="py-3 px-3">لمن أنطيتهن؟ (الجهة / المستلم)</th>
                      <th className="py-3 px-3">الوزن التقريبي</th>
                      <th className="py-3 px-3">ملاحظات</th>
                      <th className="py-3 px-3 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {sortedConsumptions.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-bold text-white">
                          <div>{item.date}</div>
                          {item.time && <div className="text-[11px] text-slate-400 font-normal">{item.time}</div>}
                        </td>
                        <td className="py-3 px-3 text-slate-300">اليوم {item.ageDays}</td>
                        <td className="py-3 px-3 text-center">
                          <span className="inline-block px-3 py-1 rounded-xl bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40 text-sm">
                            {item.count} طير
                          </span>
                        </td>
                        <td className="py-3 px-3 font-sans font-bold text-slate-200">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">
                            <span>{item.recipient}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-300">
                          {item.approxWeightKg ? `${item.approxWeightKg} كغم` : '—'}
                        </td>
                        <td className="py-3 px-3 font-sans text-slate-400 max-w-xs truncate">
                          {item.notes || '—'}
                        </td>
                        <td className="py-3 px-3 text-center font-sans">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditConsumption(item)}
                              className="px-2.5 py-1 rounded-lg bg-amber-950/60 hover:bg-amber-900 text-amber-300 border border-amber-800/70 text-[11px] font-bold transition flex items-center gap-1"
                              title="تعديل السجل"
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-400" />
                              <span>تعديل</span>
                            </button>
                            <button
                              onClick={() => setDeleteConsumptionId(item.id)}
                              className="px-2 py-1 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/70 text-[11px] font-bold transition flex items-center gap-1"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-400" />
                              <span>حذف</span>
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

      {/* MODAL 1: EDIT DAY MODAL (نافذة تعديل هلاك يوم محدد) */}
      {isEditModalOpen && editingDay && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-600/70 rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-lg">
                  ✏️
                </div>
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <span>تعديل سجل الهلاك — اليوم {editingDay.ageDays}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-700 font-mono">
                      {editingDay.date}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    عدّل رقم الهلاك أو السبب، وسيتم تحديث هذا اليوم فقط دون أي تكرار أو زيادة
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingDay(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Safe Notice */}
            <div className="p-3 rounded-2xl bg-amber-950/30 border border-amber-800/40 text-xs text-amber-200 flex items-start gap-2">
              <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>تعديل آمن:</strong> الحفظ سيقوم بتحديث رقم اليوم {editingDay.ageDays} وتعديل الحساب التراكمي للقطيع مباشرة دون إضافة أي يوم جديد.
              </span>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Mortality Count Input */}
                <div>
                  <label className="text-red-400 font-bold block mb-1">
                    عدد الهلاكات الدقيق لليوم {editingDay.ageDays} (طير) ☠️
                  </label>
                  <NumberInput
                    min="0"
                    required
                    value={editingDay.count}
                    onChange={(e) => setEditingDay({ ...editingDay, count: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-red-700/80 rounded-xl px-3.5 py-2.5 text-base text-red-300 font-bold font-mono focus:border-red-500 focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    اكتب العدد الحقيقي للنافق بهذا اليوم بدقة
                  </span>
                </div>

                {/* Date */}
                <div>
                  <label className="text-slate-300 font-bold block mb-1">التاريخ</label>
                  <input
                    type="date"
                    required
                    value={editingDay.date}
                    onChange={(e) => setEditingDay({ ...editingDay, date: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Recorded Cause */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">السبب المسجل / المرجح للنفوق</label>
                <select
                  value={editingDay.recordedCause}
                  onChange={(e) => setEditingDay({ ...editingDay, recordedCause: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                >
                  {COMMON_CAUSES.map((cause) => (
                    <option key={cause} value={cause}>
                      {cause}
                    </option>
                  ))}
                </select>
              </div>

              {/* Symptoms */}
              <div>
                <label className="text-slate-400 block mb-1">الأعراض السريرية الملاحظة على النافق (اختياري)</label>
                <input
                  type="text"
                  placeholder="مثال: حوصلة فارغة، كيس مح غير ممتص، التهاب تنفسي..."
                  value={editingDay.symptoms}
                  onChange={(e) => setEditingDay({ ...editingDay, symptoms: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Action Taken */}
              <div>
                <label className="text-slate-400 block mb-1">الإجراء أو العلاج المتخذ (اختياري)</label>
                <input
                  type="text"
                  placeholder="مثال: تشغيل مراوح إضافية، تقديم فيتامين C، استشارة الطبيب البيطري..."
                  value={editingDay.actionTaken}
                  onChange={(e) => setEditingDay({ ...editingDay, actionTaken: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-slate-400 block mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={editingDay.notes}
                  onChange={(e) => setEditingDay({ ...editingDay, notes: e.target.value })}
                  placeholder="أي تفاصيل أخرى يود المربي تثبيتها لهذا اليوم..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingDay(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold flex items-center gap-1.5 shadow-lg shadow-amber-900/40 active:scale-95"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ وتثبيت تعديل اليوم {editingDay.ageDays}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD NEW DAY MODAL (نافذة إضافة هلاك ليوم جديد) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-700/80 rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center font-bold text-lg">
                  ➕
                </div>
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <span>إضافة هلاك ليوم جديد</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-800 font-mono">
                      اليوم {newDay.ageDays}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    أدخل رقم اليوم وعدد الهلاكات لحفظها وتثبيتها في سجل الوجبة
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Duplicate Day Alert */}
            {isAddDayAlreadyExisting && (
              <div className="p-3.5 rounded-2xl bg-amber-950/50 border border-amber-600 text-xs text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-amber-300 font-bold">تنبيه: اليوم {newDay.ageDays} مسجل مسبقاً!</strong>
                  <span>
                    هذا اليوم موجود بالفعل في السجل برقم ({existingDayRecord?.mortalityCount ?? 0} هلاكات). عند الحفظ سيتم تعديل وتثبيت هذا اليوم ولن يتكرر أو يزيد يوماً إضافياً.
                  </span>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveAddDay} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Age Day Input */}
                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    عمر الطائر (رقم اليوم)
                  </label>
                  <NumberInput
                    min="1"
                    max="60"
                    required
                    value={newDay.ageDays}
                    onChange={(e) => setNewDay({ ...newDay, ageDays: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold focus:border-red-500 focus:outline-none"
                  />
                </div>

                {/* Date Input */}
                <div>
                  <label className="text-slate-300 font-bold block mb-1">التاريخ</label>
                  <input
                    type="date"
                    required
                    value={newDay.date}
                    onChange={(e) => setNewDay({ ...newDay, date: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                  />
                </div>

                {/* Mortality Count Input */}
                <div>
                  <label className="text-red-400 font-bold block mb-1">
                    عدد الهلاكات (طير) ☠️
                  </label>
                  <NumberInput
                    min="0"
                    required
                    value={newDay.count}
                    onChange={(e) => setNewDay({ ...newDay, count: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-red-700/80 rounded-xl px-3 py-2 text-red-300 font-mono font-bold text-sm focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Recorded Cause */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">السبب المسجل / المرجح</label>
                <select
                  value={newDay.recordedCause}
                  onChange={(e) => setNewDay({ ...newDay, recordedCause: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                >
                  {COMMON_CAUSES.map((cause) => (
                    <option key={cause} value={cause}>
                      {cause}
                    </option>
                  ))}
                </select>
              </div>

              {/* Symptoms */}
              <div>
                <label className="text-slate-400 block mb-1">الأعراض السريرية الملاحظة (اختياري)</label>
                <input
                  type="text"
                  placeholder="مثال: تكدس، خمول، إسهال..."
                  value={newDay.symptoms}
                  onChange={(e) => setNewDay({ ...newDay, symptoms: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              {/* Action Taken */}
              <div>
                <label className="text-slate-400 block mb-1">الإجراء المتخذ أو العلاج (اختياري)</label>
                <input
                  type="text"
                  placeholder="مثال: رفع التدفئة، فحص خطوط الماء..."
                  value={newDay.actionTaken}
                  onChange={(e) => setNewDay({ ...newDay, actionTaken: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-slate-400 block mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={newDay.notes}
                  onChange={(e) => setNewDay({ ...newDay, notes: e.target.value })}
                  placeholder="ملاحظات المربي الخاصة بهذا اليوم..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold flex items-center gap-1.5 shadow-lg shadow-red-900/40 active:scale-95"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ وتثبيت هلاك اليوم {newDay.ageDays}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE / RESET CONFIRMATION MODAL */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-red-400">
              <AlertTriangle className="w-6 h-6 text-red-500 shrink-0" />
              <h3 className="font-bold text-base text-white">
                خيارات مسح أو تصفير هلاك اليوم {deleteConfirm.ageDays}
              </h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              هذا اليوم مسجل حالياً بعدد <strong className="text-red-400 font-mono">({deleteConfirm.count} طيور)</strong> بتاريخ {deleteConfirm.date}. يرجى اختيار الإجراء المطلوب:
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                onClick={handleConfirmResetZero}
                className="w-full p-3 rounded-2xl bg-slate-950 border border-slate-700 hover:border-amber-500 text-right text-xs transition flex items-center justify-between group"
              >
                <div>
                  <strong className="block text-amber-300 font-bold">1. تصفير هلاك اليوم (جعله 0 طيور)</strong>
                  <span className="text-slate-400 text-[11px]">يبقى اليوم موجوداً في السجل ولكن بعدد هلاكات 0، ويتم تعديل التراكمي تلقائياً.</span>
                </div>
                <RotateCcw className="w-4 h-4 text-amber-400 shrink-0 group-hover:scale-110 transition" />
              </button>

              <button
                onClick={handleConfirmDeleteComplete}
                className="w-full p-3 rounded-2xl bg-red-950/40 border border-red-800/80 hover:bg-red-950/80 text-right text-xs transition flex items-center justify-between group"
              >
                <div>
                  <strong className="block text-red-300 font-bold">2. حذف هذا اليوم بالكامل من السجل</strong>
                  <span className="text-slate-400 text-[11px]">مفيد جداً إذا أضيف يوم خاطئ بالزيادة، سيتم حذفه نهائياً وتصحيح التراكمي.</span>
                </div>
                <Trash2 className="w-4 h-4 text-red-400 shrink-0 group-hover:scale-110 transition" />
              </button>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                إلغاء والاحتفاظ بالسجل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: ADD / EDIT CONSUMPTION MODAL (نافذة تسجيل الأكل والاستهلاك) */}
      {isConsumptionModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-600/70 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xl">
                  🍗
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    {editingConsumption ? 'تعديل قيد أكل / استهلاك منزلي' : 'تسجيل طيور للأكل والضيافة والإهداء'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    تُنقص من العدد الحي للقطيع ولا تُحسب ضمن نسبة الهلاكات
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsConsumptionModalOpen(false);
                  setEditingConsumption(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveConsumption} className="space-y-4 text-xs">
              {/* Highlight Note */}
              <div className="p-3 rounded-2xl bg-amber-950/30 border border-amber-800/40 text-xs text-amber-200 flex items-start gap-2">
                <Utensils className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong>معلومة مهمة:</strong> هذه الطيور سليمة تم أكلها أو إهداؤها، لذلك يقوم النظام بخصمها وتنزيلها تلقائياً من العدد الحي في القاعة دون إضافتها لنسبة الهلاك.
                </span>
              </div>

              {/* Main Count & Age */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
                  <label className="text-amber-400 font-bold block mb-1">
                    عدد الطيور المأكولة / المذبوحة *
                  </label>
                  <NumberInput
                    required
                    min="1"
                    max={currentBirds}
                    value={consumptionForm.count}
                    onChange={(e) =>
                      setConsumptionForm({
                        ...consumptionForm,
                        count: parseInt(e.target.value) || 1,
                      })
                    }
                    className="w-full bg-slate-900 border border-amber-500/50 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-amber-400 focus:outline-none"
                    placeholder="مثال: 3"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    الحد الأقصى المتاح بالقاعة: {currentBirds} طير
                  </span>
                </div>

                <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
                  <label className="text-slate-300 font-bold block mb-1">عمر الطيور (يوم)</label>
                  <NumberInput
                    required
                    min="1"
                    max="80"
                    value={consumptionForm.ageDays}
                    onChange={(e) =>
                      setConsumptionForm({
                        ...consumptionForm,
                        ageDays: parseInt(e.target.value) || 1,
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-amber-400 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    العمر الحالي للقاعة: {currentFlockAge} يوم
                  </span>
                </div>
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">التاريخ *</label>
                  <input
                    type="date"
                    required
                    value={consumptionForm.date}
                    onChange={(e) =>
                      setConsumptionForm({ ...consumptionForm, date: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوقت التقريبي</label>
                  <input
                    type="time"
                    value={consumptionForm.time}
                    onChange={(e) =>
                      setConsumptionForm({ ...consumptionForm, time: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Recipient ("لمن أنطيتهن؟") with Quick Buttons */}
              <div>
                <label className="text-slate-300 font-bold block mb-1.5">
                  لمن أنطيتهن؟ (الجهة / المستلم) *
                </label>
                
                {/* Quick Presets */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    'أكل البيت / العائلة',
                    'ضيافة عشاء / غداء لضيوف',
                    'عمال القاعة والحقل',
                    'هدية / إكرامية (واصلة)',
                    'ذبح وتجميد منزلي',
                    'أخرى',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setConsumptionForm({
                          ...consumptionForm,
                          recipient: preset === 'أخرى' ? '' : preset,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        consumptionForm.recipient === preset
                          ? 'bg-amber-600 text-white border-amber-500 shadow-xs'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-600'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  required
                  placeholder="اكتب اسم المستلم أو الغرض (مثال: أكل البيت، بيت خالي، عمال...)"
                  value={consumptionForm.recipient}
                  onChange={(e) =>
                    setConsumptionForm({ ...consumptionForm, recipient: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Approx Weight (kg) */}
              <div>
                <label className="text-slate-400 block mb-1">
                  معدل وزن الطير التقريبي (كغم) - اختياري
                </label>
                <NumberInput
                  step="0.05"
                  min="0.2"
                  max="5"
                  value={consumptionForm.approxWeightKg}
                  onChange={(e) =>
                    setConsumptionForm({
                      ...consumptionForm,
                      approxWeightKg: e.target.value === '' ? '' : parseFloat(e.target.value),
                    })
                  }
                  placeholder="مثال: 2.15"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-slate-400 block mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={consumptionForm.notes}
                  onChange={(e) =>
                    setConsumptionForm({ ...consumptionForm, notes: e.target.value })
                  }
                  placeholder="مثال: ذبحنا طيرين على العشاء لضيوف، لحم ممتاز ونظيف..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsConsumptionModalOpen(false);
                    setEditingConsumption(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white font-bold flex items-center gap-1.5 shadow-lg shadow-amber-900/40 active:scale-95"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {editingConsumption ? 'تحديث وتثبيت القيد' : 'حفظ وخصم الطيور من الرصيد'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: DELETE CONSUMPTION CONFIRMATION MODAL */}
      {deleteConsumptionId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-red-400">
              <AlertTriangle className="w-6 h-6 text-red-500 shrink-0" />
              <h3 className="font-bold text-base text-white">تأكيد حذف قيد الاستهلاك المنزلي</h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              هل أنت متأكد من رغبتك بحذف هذا القيد؟ سيتم إعادة عدد الطيور إلى رصيد القطيع الحي في القاعة تلقائياً.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setDeleteConsumptionId(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmDeleteConsumption}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-red-900/40 active:scale-95"
              >
                <Trash2 className="w-4 h-4" />
                <span>نعم، حذف القيد وإعادة الطيور</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
