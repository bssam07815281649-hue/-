import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import {
  Batch,
  DailyRecord,
  ExpenseRecord,
  DailyTask,
  FarmSettings,
  HealthEvent
} from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import { isExpenseForBatch } from '../lib/storage';
import { WeatherAlertsCard } from './WeatherAlertsCard';
import {
  Skull,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  DollarSign,
  Droplets,
  Wheat,
  Thermometer,
  Activity,
  ArrowUpRight,
  HelpCircle,
  Clock,
  Sparkles,
  Compass,
  PlusCircle,
  Plus,
  Trash2,
  RefreshCw,
  Stethoscope,
  ShieldAlert,
  ShieldCheck,
  Check,
  X,
  MessageSquare,
  Cloud,
  Pencil
} from 'lucide-react';

interface DashboardViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  tasks: DailyTask[];
  healthEvents?: HealthEvent[];
  settings: FarmSettings;
  onNavigateTab: (tab: string) => void;
  onToggleTask: (taskId: string) => void;
  onAddTask?: (task: DailyTask) => void;
  onDeleteTask?: (taskId: string) => void;
  onRegenerateTasks?: () => void;
  onSaveHealthEvent?: (event: HealthEvent) => void;
  onResolveHealthEvent?: (eventId: string, outcomeNotes?: string) => void;
  onOpenQuickLog: () => void;
  onOpenExpenseModal: () => void;
  onOpenNewBatch?: () => void;
  onShowWhyModal: (title: string, reason: string) => void;
  currentUser?: User | null;
  onOpenAuthModal?: () => void;
  onUpdateArrivalDateTime?: (startDate: string, startTime: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  batch,
  records,
  expenses,
  tasks,
  healthEvents = [],
  settings,
  onNavigateTab,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onRegenerateTasks,
  onSaveHealthEvent,
  onResolveHealthEvent,
  onOpenQuickLog,
  onOpenExpenseModal,
  onOpenNewBatch,
  onShowWhyModal,
  currentUser,
  onOpenAuthModal,
  onUpdateArrivalDateTime,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isEditingArrival, setIsEditingArrival] = useState<boolean>(false);
  const [editStartDate, setEditStartDate] = useState<string>(batch.startDate);
  const [editStartTime, setEditStartTime] = useState<string>(batch.startTime || '08:00');

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isEditingArrival) {
      setEditStartDate(batch.startDate);
      setEditStartTime(batch.startTime || '08:00');
    }
  }, [batch.startDate, batch.startTime, isEditingArrival]);

  const formatTime12Ar = (timeStr?: string): string => {
    if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr)) return '';
    const [rawH, rawM] = timeStr.split(':').map(Number);
    const period = rawH >= 12 ? 'م' : 'ص';
    const hour12 = rawH % 12 === 0 ? 12 : rawH % 12;
    return `${String(hour12).padStart(2, '0')}:${String(rawM).padStart(2, '0')} ${period}`;
  };

  const computeLiveChickAge = () => {
    const parts = (batch.startDate || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
    const [y, m, d] = parts;
    const timeParts = (batch.startTime || '00:00').split(':').map(Number);
    const hh = Number.isNaN(timeParts[0]) ? 0 : timeParts[0];
    const mm = Number.isNaN(timeParts[1]) ? 0 : timeParts[1];
    const startMs = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
    const diffMs = nowMs - startMs;
    if (diffMs < 0) {
      return { isFuture: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    const days = Math.floor(diffMs / 86_400_000);
    const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
    const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
    const seconds = Math.floor((diffMs % 60_000) / 1000);
    return { isFuture: false, days, hours, minutes, seconds };
  };

  const liveAge = computeLiveChickAge();
  const formattedArrivalTime = formatTime12Ar(batch.startTime);

  const handleSaveArrival = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStartDate || !onUpdateArrivalDateTime) {
      setIsEditingArrival(false);
      return;
    }
    onUpdateArrivalDateTime(editStartDate, editStartTime || '00:00');
    setIsEditingArrival(false);
  };

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const totalMortality = lastRecord ? lastRecord.calculated.cumulativeMortality : 0;
  const mortalityRate = lastRecord ? lastRecord.calculated.cumulativeMortalityRate : 0;
  const avgWeight = lastRecord ? lastRecord.averageWeightGrams : (batch.initialWeightGrams || 42);
  const standard = getStandardForAge(currentAge);

  // Financial calculations
  const batchExpenses = expenses.filter((e) => isExpenseForBatch(e, batch.id));
  const totalCost = batchExpenses.reduce((sum, e) => {
    if (e.batchId === 'general' && e.distribution && e.distribution[batch.id]) {
      return sum + (e.totalPrice * e.distribution[batch.id]) / 100;
    }
    return sum + (e.batchId === batch.id ? e.totalPrice : 0);
  }, 0);

  const totalKgLive = (currentBirds * avgWeight) / 1000;
  const costPerBird = currentBirds > 0 ? totalCost / currentBirds : 0;
  const costPerKg = totalKgLive > 0 ? totalCost / totalKgLive : 0;

  // Weight comparison vs standard
  const weightDiffPercent = ((avgWeight - standard.targetWeightGrams) / standard.targetWeightGrams) * 100;

  return (
    <div className="space-y-6 pb-16 animate-fade-in">
      {/* Top Banner: Farm Batch Status */}
      <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-2 bg-emerald-500" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                {batch.id}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-300 font-bold border border-slate-700">
                سلالة: {batch.breed}
              </span>
            </div>

            {/* Arrival date/time + live ticking chick age counter */}
            <div className="mb-2 space-y-1.5">
              {!isEditingArrival ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      if (!onUpdateArrivalDateTime) return;
                      setEditStartDate(batch.startDate);
                      setEditStartTime(batch.startTime || '08:00');
                      setIsEditingArrival(true);
                    }}
                    className="text-xs text-slate-300 hover:text-emerald-300 flex items-center gap-1.5 transition cursor-pointer group"
                    title="اضغط لتعديل تاريخ ووقت استلام الأفراخ"
                  >
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      استلام الأفراخ:{' '}
                      <strong className="font-mono text-white">{batch.startDate}</strong>
                      {formattedArrivalTime ? (
                        <strong className="font-mono text-amber-300 mr-1.5">
                          الساعة {formattedArrivalTime}
                        </strong>
                      ) : (
                        <span className="text-amber-300/80 mr-1.5 text-[11px]">
                          (اضغط لتحديد الساعة)
                        </span>
                      )}
                    </span>
                    {onUpdateArrivalDateTime && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-800/90 group-hover:bg-emerald-950 text-[10px] font-bold text-emerald-300 border border-slate-700 group-hover:border-emerald-700/70">
                        <Pencil className="w-2.5 h-2.5" />
                        تعديل
                      </span>
                    )}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveArrival}
                  className="inline-flex flex-wrap items-end gap-2 p-2.5 rounded-xl bg-slate-950/90 border border-emerald-500/50 shadow-lg"
                >
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">
                      تاريخ الاستلام (اليوم/الشهر/السنة)
                    </label>
                    <input
                      type="date"
                      value={editStartDate}
                      onChange={(e) => setEditStartDate(e.target.value)}
                      required
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-0.5">
                      وقت الاستلام (الساعة)
                    </label>
                    <input
                      type="time"
                      value={editStartTime}
                      onChange={(e) => setEditStartTime(e.target.value)}
                      required
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition"
                    >
                      <Check className="w-3.5 h-3.5" />
                      حفظ
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingArrival(false)}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                      إلغاء
                    </button>
                  </div>
                </form>
              )}

              {liveAge && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {liveAge.isFuture ? (
                    <span className="text-amber-300 font-bold">
                      موعد استلام الأفراخ لم يحن بعد
                    </span>
                  ) : (
                    <span className="text-slate-200 font-bold">
                      عمر الصوص الآن:{' '}
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {liveAge.days}
                      </span>{' '}
                      يوم و{' '}
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {liveAge.hours}
                      </span>{' '}
                      ساعة و{' '}
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {liveAge.minutes}
                      </span>{' '}
                      دقيقة
                      <span className="font-mono text-[11px] text-emerald-400/80 tabular-nums mr-1.5">
                        ({String(liveAge.seconds).padStart(2, '0')} ث)
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-white">{batch.name}</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              {batch.houseId} — مساحة {batch.houseAreaM2} م² — نظام {batch.rearingType === 'floor' ? 'أرضي' : 'أقفاص'} — علف {batch.feedBrand}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onNavigateTab('today_companion')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition active:scale-95"
            >
              <Compass className="w-4 h-4 fill-current" />
              <span>🎯 موجه اليوم والواجب</span>
            </button>
            <button
              onClick={onOpenQuickLog}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition active:scale-95"
            >
              <span>⚡ تسجيل اليوم السريع</span>
            </button>
            {onOpenNewBatch && (
              <button
                onClick={onOpenNewBatch}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition"
              >
                <PlusCircle className="w-4 h-4 text-emerald-400" />
                <span>وجبة جديدة</span>
              </button>
            )}
            <button
              onClick={onOpenExpenseModal}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition"
            >
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <span>إضافة مصروف</span>
            </button>
            <button
              onClick={() => onNavigateTab('chat')}
              className="px-3 py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition"
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>استشارة الخبير</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Bird Count & Age */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>عمر القطيع والعدد</span>
            <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
              🐔
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-white font-mono">
              {currentBirds.toLocaleString()}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              يوم {currentAge}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
            <span>البداية: {batch.initialChicksCount.toLocaleString()} صوص</span>
            <span className="text-emerald-400 font-bold">بقاء {(100 - mortalityRate).toFixed(1)}%</span>
          </div>
        </div>

        {/* Mortality */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>الهلاكات الكلية (Mortality)</span>
            <span className="w-7 h-7 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center">
              <Skull className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-red-400 font-mono">
              {totalMortality}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 font-mono">
              {mortalityRate.toFixed(2)}%
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
            <span>
              هلاك اليوم: <strong className="text-white">{lastRecord?.mortalityCount ?? 0}</strong>
            </span>
            <span className="text-slate-400">المعيار الأقصى: 3.5%</span>
          </div>
        </div>

        {/* Average Weight */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>متوسط الوزن (Weight)</span>
            <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold">
              ⚖️
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-white font-mono">
              {avgWeight} <span className="text-xs font-normal text-slate-400">غرام</span>
            </span>
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-0.5 ${
                weightDiffPercent >= 0
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              {weightDiffPercent >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {Math.abs(weightDiffPercent).toFixed(1)}%
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
            <span>
              الوزن الحي: <strong className="text-white font-mono">{Math.round(totalKgLive).toLocaleString()} كغم</strong>
            </span>
            <span>الهدف: {standard.targetWeightGrams}غ</span>
          </div>
        </div>

        {/* FCR & Efficiency */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>معامل التحويل FCR</span>
            <span className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
              🌾
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-amber-300 font-mono">
              {lastRecord?.calculated.fcrEstimated ? lastRecord.calculated.fcrEstimated.toFixed(2) : '0.00'}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
              ADG: {lastRecord?.calculated.adgGrams ?? (currentAge > 1 ? Math.round((avgWeight - (batch.initialWeightGrams || 42)) / (currentAge - 1)) : 0)}غ/يوم
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
            <span>العلف المستهلك: {lastRecord?.feedIntakeKg || 0} كغم</span>
            <span className="text-emerald-400 font-bold">{lastRecord ? 'ممتاز' : 'جاهزة للتسجيل'}</span>
          </div>
        </div>
      </div>

      {/* Today's Snapshot & Operations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Environmental & Nutritional Snapshot */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-base text-white">حالة الحقل والبيئة اليوم (عمر {currentAge} يوم)</h3>
            </div>
            <button
              onClick={() => onNavigateTab('daily_log')}
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold"
            >
              <span>تفاصيل السجل اليومي</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-xs text-slate-400 block mb-1 flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                درجة الحرارة
              </span>
              <span className="text-lg font-bold text-white font-mono">
                {lastRecord ? `${lastRecord.temperatureMin}° - ${lastRecord.temperatureMax}°م` : '—'}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                الموصى بها: {standard.targetTempMinC}° - {standard.targetTempMaxC}°م
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-xs text-slate-400 block mb-1 flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-cyan-400" />
                الرطوبة النسبية
              </span>
              <span className="text-lg font-bold text-white font-mono">
                {lastRecord ? `${lastRecord.humidityPercent}%` : '—'}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                الهدف: 55% - 65%
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-xs text-slate-400 block mb-1 flex items-center gap-1">
                <Wheat className="w-3.5 h-3.5 text-amber-400" />
                علف اليوم
              </span>
              <span className="text-lg font-bold text-white font-mono">
                {lastRecord ? lastRecord.feedIntakeKg : 0} <span className="text-xs">كغم</span>
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                طير: {lastRecord?.calculated.feedPerBirdGrams ? Math.round(lastRecord.calculated.feedPerBirdGrams) : 0} غرام
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-xs text-slate-400 block mb-1 flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-blue-400" />
                ماء اليوم
              </span>
              <span className="text-lg font-bold text-white font-mono">
                {lastRecord ? lastRecord.waterIntakeLiters : 0} <span className="text-xs">لتر</span>
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                نسبة ماء:علف {lastRecord?.calculated.waterToFeedRatio ? lastRecord.calculated.waterToFeedRatio.toFixed(2) : '0.00'}:1
              </span>
            </div>
          </div>

          {/* Active health / medication notes */}
          <div className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/60 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-semibold">العلاجات والإضافات الحالية:</span>
              <span className="text-emerald-400 font-mono">
                {lastRecord?.medicationsGiven || lastRecord?.supplementsGiven || 'مياه نظيفة معقمة، لا يوجد علاج حالياً'}
              </span>
            </div>
            {lastRecord?.symptoms && (
              <div className="flex items-center justify-between pt-1 border-t border-slate-700/50">
                <span className="text-amber-400 font-semibold">أعراض مسجلة:</span>
                <span className="text-slate-200">{lastRecord.symptoms}</span>
              </div>
            )}
          </div>
        </div>

        {/* Financial Summary Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">تكلفة الوجبة حتى اليوم</h3>
              </div>
              <button
                onClick={() => onNavigateTab('expenses')}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold"
              >
                المصروفات
              </button>
            </div>

            <div className="my-4">
              <span className="text-xs text-slate-400 block mb-1">إجمالي ما صُرف للوجبة:</span>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">
                {totalCost.toLocaleString()} <span className="text-sm font-normal text-slate-300">{settings.currencySymbol}</span>
              </div>
            </div>

            <div className="space-y-2 text-xs border-t border-slate-800 pt-3">
              <div className="flex items-center justify-between text-slate-300">
                <span>تكلفة الطير الحالي:</span>
                <strong className="text-white font-mono">{Math.round(costPerBird).toLocaleString()} {settings.currencySymbol}</strong>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>تكلفة الكيلو المنتج:</span>
                <strong className="text-emerald-300 font-mono">{Math.round(costPerKg).toLocaleString()} {settings.currencySymbol}/كغم</strong>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>عدد حركات الصرف:</span>
                <span className="font-mono">{batchExpenses.length} عمليات</span>
              </div>
            </div>
          </div>

          <button
            onClick={onOpenExpenseModal}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-emerald-400 flex items-center justify-center gap-1.5 transition active:scale-95"
          >
            <span>➕ تسجيل فاتورة أو مصروف جديد</span>
          </button>
        </div>
      </div>
    </div>
  );
};
