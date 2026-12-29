import React, { useState, useEffect } from 'react';
import { Batch, DailyRecord, ExpenseRecord, FeedFeedingEvent, WaterTankEvent } from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import { computeAgeDayForTimestamp, computeWaterSplitByDay } from '../lib/storage';
import { analyzeExpenseRow } from '../lib/expenseAnalyzer';
import { NumberInput } from './NumberInput';
import {
  Wheat,
  Droplets,
  HelpCircle,
  Activity,
  CheckCircle2,
  Calculator,
  Clock,
  Package,
  Calendar,
  Truck,
  Copy,
  Check,
  ShoppingCart,
  Sparkles,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Play,
  Square,
  TrendingUp,
  Edit3,
  X,
  AlertTriangle,
} from 'lucide-react';

interface FeedWaterViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses?: ExpenseRecord[];
  onShowWhyModal: (title: string, reason: string) => void;
  onNavigateTab?: (tab: string) => void;
  onSaveFeedEvents?: (events: FeedFeedingEvent[]) => void;
  onSaveWaterEvents?: (events: WaterTankEvent[]) => void;
}

function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowTimeStr(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function combineDateTimeMs(dateStr: string, timeStr: string): number {
  const safeDate = dateStr || getTodayDateStr();
  const safeTime = timeStr && /^\d{1,2}:\d{2}/.test(timeStr) ? timeStr.slice(0, 5) : '12:00';
  const ms = new Date(`${safeDate}T${safeTime}:00`).getTime();
  return isNaN(ms) ? Date.now() : ms;
}

function getDateStrForAgeDay(batch: Batch, ageDay: number): string {
  const startDate = batch.startDate || getTodayDateStr();
  const base = new Date(`${startDate}T12:00:00`);
  if (isNaN(base.getTime())) return getTodayDateStr();
  const offset = Math.max(0, Math.round(ageDay) - (batch.arrivalAgeDays || 1));
  base.setDate(base.getDate() + offset);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDurationAr(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} دقيقة`;
  if (mins === 0) return `${hours} ساعة`;
  return `${hours} س و ${mins} د`;
}

function evaluateMetric(actual: number, expected: number): {
  status: 'normal' | 'high' | 'low' | 'none';
  label: string;
  colorClass: string;
} {
  if (!actual || actual <= 0 || !expected || expected <= 0) {
    return { status: 'none', label: 'لا توجد قراءة', colorClass: 'text-slate-400 border-slate-700 bg-slate-800/60' };
  }
  const ratio = actual / expected;
  if (ratio > 1.18) {
    return { status: 'high', label: 'أعلى من المعتاد', colorClass: 'text-amber-300 border-amber-500/40 bg-amber-950/50' };
  }
  if (ratio < 0.82) {
    return { status: 'low', label: 'أقل من المعتاد', colorClass: 'text-rose-300 border-rose-500/40 bg-rose-950/50' };
  }
  return { status: 'normal', label: 'ضمن الطبيعي', colorClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50' };
}

export const FeedWaterView: React.FC<FeedWaterViewProps> = ({
  batch,
  records,
  expenses = [],
  onShowWhyModal,
  onNavigateTab,
  onSaveFeedEvents,
  onSaveWaterEvents,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const feedEvents = batch.feedEvents || [];
  const waterEvents = batch.waterEvents || [];
  const activeTanks = waterEvents.filter((t) => !t.finishedAtMs);
  const finishedTanks = [...waterEvents]
    .filter((t) => Boolean(t.finishedAtMs))
    .sort((a, b) => (b.finishedAtMs || 0) - (a.finishedAtMs || 0));

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const computedAgeFromStart = computeAgeDayForTimestamp(batch, nowMs);
  const currentAge = Math.max(
    computedAgeFromStart,
    lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1)
  );
  const standard = getStandardForAge(currentAge);
  const stdFeedPerBird = standard?.dailyFeedGrams || Math.min(225, Math.round(10 + currentAge * 6.5));
  const stdWaterPerBird = standard?.dailyWaterMl || Math.round(stdFeedPerBird * 1.9);

  const defaultBirdsCount = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount || 0;
  const [customBirds, setCustomBirds] = useState<number>(defaultBirdsCount);
  const [isEditingBirds, setIsEditingBirds] = useState<boolean>(false);
  const effectiveBirds = customBirds > 0 ? customBirds : defaultBirdsCount;

  // Compute day-level totals combining events + existing records
  const feedByDayKg: Record<number, number> = {};
  const feedByDayBags: Record<number, number> = {};
  for (const r of records) {
    if (r.feedIntakeKg > 0) {
      feedByDayKg[r.ageDays] = r.feedIntakeKg;
      feedByDayBags[r.ageDays] = Number((r.feedIntakeKg / 50).toFixed(2));
    }
  }
  if (feedEvents.length > 0) {
    const eventKg: Record<number, number> = {};
    const eventBags: Record<number, number> = {};
    for (const ev of feedEvents) {
      const age = ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs);
      eventKg[age] = Number(((eventKg[age] || 0) + ev.totalKg).toFixed(1));
      eventBags[age] = Number(((eventBags[age] || 0) + ev.bags).toFixed(2));
    }
    for (const [ageStr, kg] of Object.entries(eventKg)) {
      const age = Number(ageStr);
      feedByDayKg[age] = kg;
      feedByDayBags[age] = eventBags[age];
    }
  }

  const waterByDayLiters: Record<number, number> = {};
  for (const r of records) {
    if (r.waterIntakeLiters > 0) {
      waterByDayLiters[r.ageDays] = r.waterIntakeLiters;
    }
  }
  const splitWater = computeWaterSplitByDay(batch, waterEvents);
  for (const [ageStr, liters] of Object.entries(splitWater)) {
    waterByDayLiters[Number(ageStr)] = liters;
  }

  const totalFeedConsumedKg = Object.values(feedByDayKg).reduce((s, v) => s + v, 0);
  const totalFeedConsumedBags = Number((totalFeedConsumedKg / 50).toFixed(1));
  const totalWaterConsumedLiters = Number(
    Object.values(waterByDayLiters).reduce((s, v) => s + v, 0).toFixed(1)
  );

  const todayFeedKg = feedByDayKg[currentAge] || 0;
  const todayFeedBags = feedByDayBags[currentAge] || 0;
  const todayWaterLiters = waterByDayLiters[currentAge] || 0;

  const todayFeedPerBird = effectiveBirds > 0 && todayFeedKg > 0 ? (todayFeedKg * 1000) / effectiveBirds : 0;
  const todayWaterPerBird = effectiveBirds > 0 && todayWaterLiters > 0 ? (todayWaterLiters * 1000) / effectiveBirds : 0;
  const waterRatio = todayFeedKg > 0 && todayWaterLiters > 0
    ? todayWaterLiters / todayFeedKg
    : (lastRecord?.calculated.waterToFeedRatio || 0);

  const feedEval = evaluateMetric(todayFeedPerBird, stdFeedPerBird);
  const waterEval = evaluateMetric(todayWaterPerBird, stdWaterPerBird);
  const expectedBagsToday = effectiveBirds > 0 ? Number(((effectiveBirds * stdFeedPerBird) / 1000 / 50).toFixed(1)) : 0;

  // --- Read purchased feed automatically from Expenses ---
  const feedExpenses = expenses.filter((e) => e.category === 'feed');
  const analyzedFeedPurchases = feedExpenses.map((exp) => analyzeExpenseRow(exp, batch.id));
  const totalPurchasedBags = Number(
    analyzedFeedPurchases.reduce((sum, r) => sum + (r.parsedQuantity || 0), 0).toFixed(1)
  );
  const totalPurchasedKg = Number(
    analyzedFeedPurchases
      .reduce(
        (sum, r) =>
          sum + (r.tonEquivalent !== undefined ? r.tonEquivalent * 1000 : (r.parsedQuantity || 0) * 50),
        0
      )
      .toFixed(1)
  );
  const hasPurchasedFeed = feedExpenses.length > 0 && totalPurchasedBags > 0;
  const remainingFeedKgRaw = totalPurchasedKg - totalFeedConsumedKg;
  const remainingFeedBags = Number((remainingFeedKgRaw / 50).toFixed(1));
  const remainingFeedKgPos = Math.max(0, remainingFeedKgRaw);

  // Simulate how many days the remaining warehouse stock will last
  let stockRemSimKg = remainingFeedKgPos;
  let stockDaysLeft = 0;
  let stockHoursLeft = 0;
  let stockRunoutAge = currentAge;
  for (let i = 1; i <= 60 && stockRemSimKg > 0; i++) {
    const age = currentAge + i;
    const std = getStandardForAge(age);
    const grams = std ? std.dailyFeedGrams : Math.min(225, Math.round(10 + age * 6.5));
    const dayNeedKg = (effectiveBirds * grams) / 1000;
    if (dayNeedKg <= 0) break;
    if (stockRemSimKg >= dayNeedKg) {
      stockRemSimKg -= dayNeedKg;
      stockDaysLeft++;
      stockRunoutAge = age;
    } else {
      stockHoursLeft = Math.max(1, Math.round((stockRemSimKg / dayNeedKg) * 24));
      stockRemSimKg = 0;
      break;
    }
  }
  const stockDaysExact = Number((stockDaysLeft + stockHoursLeft / 24).toFixed(1));
  const isFeedLowStock = hasPurchasedFeed && stockDaysExact <= 2;

  // --- Remaining Feed Required to reach Day 40 broken down by phase ---
  const phaseDefs = [
    { key: 'starter', label: 'المرحلة الأولى (بادئ 23%)', short: 'أولى (بادئ)', start: 1, end: 12 },
    { key: 'grower', label: 'المرحلة الثانية (نامي 21%)', short: 'ثانية (نامي)', start: 13, end: 25 },
    { key: 'finisher', label: 'المرحلة الثالثة (ناهي 19%)', short: 'ثالثة (ناهي)', start: 26, end: 40 },
  ] as const;

  const startCountAgeFor40 = todayFeedKg > 0 ? currentAge + 1 : currentAge;
  const phasesTo40 = phaseDefs.map((p) => {
    let fullKg = 0;
    let remKg = 0;
    let remDays = 0;
    for (let age = p.start; age <= p.end; age++) {
      const std = getStandardForAge(age);
      const g = std ? std.dailyFeedGrams : Math.min(225, Math.round(10 + age * 6.5));
      const dayKg = (effectiveBirds * g) / 1000;
      fullKg += dayKg;
      if (age >= startCountAgeFor40) {
        remKg += dayKg;
        remDays++;
      }
    }
    const fullBags = Number((fullKg / 50).toFixed(1));
    const fullTons = Number((fullKg / 1000).toFixed(2));
    const remBags = Number((remKg / 50).toFixed(1));
    const remTons = Number((remKg / 1000).toFixed(2));
    const groupKey = p.key === 'starter' ? 'feed_starter' : p.key === 'grower' ? 'feed_grower' : 'feed_finisher';
    const purchasedBags = Number(
      analyzedFeedPurchases
        .filter((r) => r.groupKey === groupKey)
        .reduce((s, r) => s + (r.parsedQuantity || 0), 0)
        .toFixed(1)
    );
    return { ...p, fullKg, fullBags, fullTons, remKg, remBags, remTons, remDays, purchasedBags };
  });

  const totalRemTo40Kg = phasesTo40.reduce((s, p) => s + p.remKg, 0);
  const totalRemTo40Bags = Number((totalRemTo40Kg / 50).toFixed(1));
  const totalRemTo40Tons = Number((totalRemTo40Kg / 1000).toFixed(2));
  const netNeedToBuyTo40Bags = Math.max(0, Number((totalRemTo40Bags - Math.max(0, remainingFeedBags)).toFixed(1)));
  const netNeedToBuyTo40Tons = Number(((netNeedToBuyTo40Bags * 50) / 1000).toFixed(2));

  // Average hourly water consumption from recent finished tanks or biological standard
  const avgLitersPerHourFromHistory = (() => {
    const recent = finishedTanks.slice(0, 5);
    if (recent.length === 0) return null;
    let totalL = 0;
    let totalH = 0;
    for (const t of recent) {
      if (t.finishedAtMs && t.finishedAtMs > t.startedAtMs) {
        totalL += t.capacityLiters;
        totalH += (t.finishedAtMs - t.startedAtMs) / 3_600_000;
      }
    }
    return totalH > 0 ? totalL / totalH : null;
  })();
  const expectedLitersPerHourToday = effectiveBirds > 0 ? ((effectiveBirds * stdWaterPerBird) / 1000) / 24 : 0;
  const effectiveLitersPerHour = avgLitersPerHourFromHistory || expectedLitersPerHourToday;

  // Determine current feed phase
  let currentPhase = 'بادئ (23%)';
  if (currentAge >= 13 && currentAge <= 25) {
    currentPhase = 'نامي (21%)';
  } else if (currentAge > 25) {
    currentPhase = 'ناهي (19%)';
  }

  // Main UI switcher & collapsible panels (CLOSED by default)
  const [trackerTab, setTrackerTab] = useState<'feed' | 'water'>('feed');
  const [isCalcOpen, setIsCalcOpen] = useState<boolean>(false);
  const [isOlderFeedOpen, setIsOlderFeedOpen] = useState<boolean>(false);
  const [isOlderSummaryOpen, setIsOlderSummaryOpen] = useState<boolean>(false);

  // --- Feed Event Form State (only: bags, date, day) ---
  const [feedBagsInput, setFeedBagsInput] = useState<number>(2);
  const [feedDateInput, setFeedDateInput] = useState<string>(getTodayDateStr);
  const [feedAgeInput, setFeedAgeInput] = useState<number>(currentAge);

  // --- Inline Edit State for Feed Events Log ---
  const [editingFeedId, setEditingFeedId] = useState<string | null>(null);
  const [editFeedBags, setEditFeedBags] = useState<number>(0);
  const [editFeedDate, setEditFeedDate] = useState<string>(getTodayDateStr);
  const [editFeedAge, setEditFeedAge] = useState<number>(currentAge);

  // --- Inline Edit State for Daily Summary Table ---
  const [editingSummaryAge, setEditingSummaryAge] = useState<number | null>(null);
  const [editSummaryBags, setEditSummaryBags] = useState<number>(0);

  // --- Feed Period Distribution State ---
  const [periodFromDay, setPeriodFromDay] = useState<number>(1);
  const [periodToDay, setPeriodToDay] = useState<number>(currentAge);
  const [periodAmount, setPeriodAmount] = useState<number>(2);
  const [periodUnit, setPeriodUnit] = useState<'tons' | 'bags'>('tons');
  const [periodReplaceExisting, setPeriodReplaceExisting] = useState<boolean>(true);

  // --- Water Tank Form State ---
  const [tankCapacity, setTankCapacity] = useState<number>(1000);
  const [tankStartDate, setTankStartDate] = useState<string>(getTodayDateStr);
  const [tankStartTime, setTankStartTime] = useState<string>(getNowTimeStr);
  const [tankNote, setTankNote] = useState<string>('');
  const [tankFinishMode, setTankFinishMode] = useState<Record<string, { date: string; time: string }>>({});

  // --- Calculator States (preserved intact inside collapsible section) ---
  const [calcTab, setCalcTab] = useState<'plan_days' | 'check_stock'>('plan_days');
  const [targetDays, setTargetDays] = useState<number>(5);
  const [stockAmount, setStockAmount] = useState<number>(20);
  const [stockUnit, setStockUnit] = useState<'bags' | 'kg' | 'tons'>('bags');
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3200);
  };

  // --- Handlers: Feed Events ---
  const BAG_WEIGHT_KG = 50;

  const handleFeedDateChange = (newDate: string) => {
    setFeedDateInput(newDate);
    const ms = combineDateTimeMs(newDate, '12:00');
    setFeedAgeInput(computeAgeDayForTimestamp(batch, ms));
  };

  const handleFeedAgeChange = (newAge: number) => {
    const safeAge = Math.max(1, Math.min(90, Math.round(newAge) || 1));
    setFeedAgeInput(safeAge);
    setFeedDateInput(getDateStrForAgeDay(batch, safeAge));
  };

  const handleAddFeedEvent = () => {
    const bags = Number(feedBagsInput);
    if (!bags || bags <= 0 || !onSaveFeedEvents) return;
    const ageDays = Math.max(1, Math.round(feedAgeInput) || 1);
    const dateStr = feedDateInput || getDateStrForAgeDay(batch, ageDays);
    const timestampMs = combineDateTimeMs(dateStr, '12:00');
    const newEvent: FeedFeedingEvent = {
      id: `FE-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date: dateStr,
      time: '12:00',
      timestampMs,
      bags: Number(bags.toFixed(2)),
      kgPerBag: BAG_WEIGHT_KG,
      totalKg: Number((bags * BAG_WEIGHT_KG).toFixed(1)),
      ageDays,
    };
    onSaveFeedEvents([...feedEvents, newEvent]);
    showToast(`✅ تم تسجيل ${newEvent.bags} كيس علف — يوم ${ageDays} (${dateStr})`);
  };

  const handleStartEditFeedEvent = (ev: FeedFeedingEvent) => {
    setEditingFeedId(ev.id);
    setEditFeedBags(ev.bags);
    setEditFeedDate(ev.date);
    setEditFeedAge(ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs));
  };

  const handleSaveEditFeedEvent = () => {
    if (!editingFeedId || !onSaveFeedEvents) return;
    const bags = Number(editFeedBags);
    if (!bags || bags <= 0) return;
    const ageDays = Math.max(1, Math.round(editFeedAge) || 1);
    const dateStr = editFeedDate || getDateStrForAgeDay(batch, ageDays);
    const timestampMs = combineDateTimeMs(dateStr, '12:00');
    const updated = feedEvents.map((ev) =>
      ev.id === editingFeedId
        ? {
            ...ev,
            bags: Number(bags.toFixed(2)),
            date: dateStr,
            ageDays,
            timestampMs,
            kgPerBag: BAG_WEIGHT_KG,
            totalKg: Number((bags * BAG_WEIGHT_KG).toFixed(1)),
          }
        : ev
    );
    onSaveFeedEvents(updated);
    setEditingFeedId(null);
    showToast(`✅ تم تعديل سجل يوم ${ageDays} إلى ${Number(bags.toFixed(2))} كيس`);
  };

  const handleDeleteFeedEvent = (id: string) => {
    if (!onSaveFeedEvents) return;
    onSaveFeedEvents(feedEvents.filter((e) => e.id !== id));
    if (editingFeedId === id) setEditingFeedId(null);
    showToast('🗑️ تم حذف السجل وإعادة حساب المجموع.');
  };

  const handleSaveSummaryDayFeed = (age: number) => {
    if (!onSaveFeedEvents) return;
    const bags = Math.max(0, Number(editSummaryBags) || 0);
    const others = feedEvents.filter((ev) => (ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs)) !== age);
    if (bags <= 0) {
      onSaveFeedEvents(others);
      setEditingSummaryAge(null);
      showToast(`🗑️ تم تصفير علف يوم ${age}`);
      return;
    }
    const dateStr = getDateStrForAgeDay(batch, age);
    const newEv: FeedFeedingEvent = {
      id: `FE-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date: dateStr,
      time: '12:00',
      timestampMs: combineDateTimeMs(dateStr, '12:00'),
      bags: Number(bags.toFixed(2)),
      kgPerBag: BAG_WEIGHT_KG,
      totalKg: Number((bags * BAG_WEIGHT_KG).toFixed(1)),
      ageDays: age,
    };
    onSaveFeedEvents([...others, newEv]);
    setEditingSummaryAge(null);
    showToast(`✅ تم تعديل علف يوم ${age} إلى ${newEv.bags} كيس`);
  };

  const handleDistributeFeedPeriod = () => {
    if (!onSaveFeedEvents) return;
    const fromDay = Math.max(1, Math.min(90, Math.round(periodFromDay) || 1));
    const toDay = Math.max(fromDay, Math.min(90, Math.round(periodToDay) || fromDay));
    const amount = Number(periodAmount);
    if (!amount || amount <= 0) return;

    const totalBags = periodUnit === 'tons' ? amount * 20 : amount;
    const totalKg = totalBags * BAG_WEIGHT_KG;
    const daysCount = toDay - fromDay + 1;

    const baseEvents = periodReplaceExisting
      ? feedEvents.filter((ev) => {
          const age = ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs);
          return age < fromDay || age > toDay;
        })
      : [...feedEvents];

    const newEntries: FeedFeedingEvent[] = [];
    let allocatedBags = 0;
    let allocatedKg = 0;
    for (let day = fromDay; day <= toDay; day++) {
      const isLast = day === toDay;
      const dayBags = isLast
        ? Number((totalBags - allocatedBags).toFixed(2))
        : Number((totalBags / daysCount).toFixed(2));
      const dayKg = isLast
        ? Number((totalKg - allocatedKg).toFixed(1))
        : Number((totalKg / daysCount).toFixed(1));
      allocatedBags += dayBags;
      allocatedKg += dayKg;

      const dateStr = getDateStrForAgeDay(batch, day);
      newEntries.push({
        id: `FE-P-${Date.now().toString(36)}-${day}-${Math.random().toString(36).slice(2, 5)}`,
        date: dateStr,
        time: '12:00',
        timestampMs: combineDateTimeMs(dateStr, '12:00'),
        bags: Math.max(0, dayBags),
        kgPerBag: BAG_WEIGHT_KG,
        totalKg: Math.max(0, dayKg),
        ageDays: day,
      });
    }

    onSaveFeedEvents([...baseEvents, ...newEntries]);
    const unitLabel = periodUnit === 'tons' ? `${amount} طن` : `${amount} كيس`;
    showToast(`✅ تم توزيع ${unitLabel} على أيام ${fromDay} إلى ${toDay} (${(totalBags / daysCount).toFixed(2)} كيس/يوم)`);
  };

  const sortedFeedEvents = [...feedEvents].sort((a, b) => {
    const ageA = a.ageDays || computeAgeDayForTimestamp(batch, a.timestampMs);
    const ageB = b.ageDays || computeAgeDayForTimestamp(batch, b.timestampMs);
    if (ageB !== ageA) return ageB - ageA;
    return b.timestampMs - a.timestampMs;
  });

  const periodSafeFrom = Math.max(1, Math.min(90, Math.round(periodFromDay) || 1));
  const periodSafeTo = Math.max(periodSafeFrom, Math.min(90, Math.round(periodToDay) || periodSafeFrom));
  const periodDaysCount = periodSafeTo - periodSafeFrom + 1;
  const periodTotalBags = (Number(periodAmount) || 0) * (periodUnit === 'tons' ? 20 : 1);
  const periodBagsPerDay = periodDaysCount > 0 ? periodTotalBags / periodDaysCount : 0;

  // --- Handlers: Water Tanks ---
  const handleOpenNewTank = (capOverride?: number) => {
    const cap = capOverride ?? Number(tankCapacity);
    if (!cap || cap <= 0 || !onSaveWaterEvents) return;
    const startedAtMs = combineDateTimeMs(tankStartDate, tankStartTime);
    const newTank: WaterTankEvent = {
      id: `WT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      capacityLiters: cap,
      label: `تانكي ${cap.toLocaleString()} لتر`,
      startedAtMs,
      startedDate: tankStartDate,
      startedTime: tankStartTime,
      notes: tankNote.trim() || undefined,
    };
    onSaveWaterEvents([...waterEvents, newTank]);
    setTankNote('');
    setTankStartTime(getNowTimeStr());
    showToast(`💧 تم تسجيل فتح تانكي ${cap.toLocaleString()} لتر الساعة ${tankStartTime}`);
  };

  const handleFinishTank = (tankId: string) => {
    if (!onSaveWaterEvents) return;
    const target = waterEvents.find((t) => t.id === tankId);
    if (!target) return;
    const form = tankFinishMode[tankId];
    const fDate = form?.date || getTodayDateStr();
    const fTime = form?.time || getNowTimeStr();
    let finishedAtMs = combineDateTimeMs(fDate, fTime);
    if (finishedAtMs <= target.startedAtMs) {
      finishedAtMs = target.startedAtMs + 60_000;
    }
    const updated = waterEvents.map((t) =>
      t.id === tankId
        ? { ...t, finishedAtMs, finishedDate: fDate, finishedTime: fTime }
        : t
    );
    onSaveWaterEvents(updated);
    const durStr = formatDurationAr(finishedAtMs - target.startedAtMs);
    showToast(`✅ تم إغلاق ${target.label || `${target.capacityLiters} لتر`} بعد ${durStr} وتوزيعه على الأيام.`);
  };

  const handleDeleteTank = (tankId: string) => {
    if (!onSaveWaterEvents) return;
    onSaveWaterEvents(waterEvents.filter((t) => t.id !== tankId));
    showToast('🗑️ تم حذف التانكي وإعادة حساب صرف الماء.');
  };

  // --- Future forecast rows (next 3 days) based on standard + recent pace ---
  const next3DaysForecast = [1, 2, 3].map((offset) => {
    const age = currentAge + offset;
    const std = getStandardForAge(age);
    const grams = std ? std.dailyFeedGrams : Math.min(225, Math.round(10 + age * 6.5));
    const waterMl = std ? std.dailyWaterMl : Math.round(grams * 1.9);
    const dayFeedKg = Number(((effectiveBirds * grams) / 1000).toFixed(0));
    const dayBags = Number((dayFeedKg / 50).toFixed(1));
    const dayWaterL = Math.round((effectiveBirds * waterMl) / 1000);
    return { age, dayFeedKg, dayBags, dayWaterL, grams, waterMl };
  });

  // Combined sorted day breakdown table
  const allTrackedAges = Array.from(
    new Set<number>([
      ...Object.keys(feedByDayKg).map(Number),
      ...Object.keys(waterByDayLiters).map(Number),
      currentAge,
    ])
  )
    .filter((a) => a >= 1)
    .sort((a, b) => b - a);

  // --- Mode 1 Calculation (Calculator) ---
  const safeDays = Math.max(1, Math.min(35, Number(targetDays) || 1));
  const planSchedule: Array<{
    dayOffset: number;
    age: number;
    perBirdGrams: number;
    flockKg: number;
    flockBags: number;
    feedType: string;
  }> = [];

  let planTotalKg = 0;
  for (let i = 1; i <= safeDays; i++) {
    const age = currentAge + i;
    const std = getStandardForAge(age);
    const grams = std ? std.dailyFeedGrams : Math.min(225, Math.round(10 + age * 6.5));
    const dayKg = Number(((effectiveBirds * grams) / 1000).toFixed(1));
    const dayBags = Number((dayKg / 50).toFixed(2));
    const feedType = age <= 12 ? 'بادئ 23%' : age <= 25 ? 'نامي 21%' : 'ناهي 19%';

    planTotalKg += dayKg;
    planSchedule.push({ dayOffset: i, age, perBirdGrams: grams, flockKg: dayKg, flockBags: dayBags, feedType });
  }

  const planExactBags = Number((planTotalKg / 50).toFixed(1));
  const planCeilBags = Math.ceil(planTotalKg / 50);
  const planTons = Number((planTotalKg / 1000).toFixed(2));
  const planDailyAvgKg = Math.round(planTotalKg / safeDays);

  // --- Mode 2 Calculation (Calculator) ---
  const rawStock = Number(stockAmount) || 0;
  let totalStockKg = stockUnit === 'bags' ? rawStock * 50 : stockUnit === 'tons' ? rawStock * 1000 : rawStock;
  const stockBagsEquivalent = Number((totalStockKg / 50).toFixed(1));
  const stockTonsEquivalent = Number((totalStockKg / 1000).toFixed(2));

  let simRemainingKg = totalStockKg;
  let simFullDays = 0;
  let simExtraHours = 0;
  let simExhaustionAge = currentAge;
  const depletionRows: Array<{
    dayNum: number;
    age: number;
    dailyNeedsKg: number;
    dailyNeedsBags: number;
    consumedThisDayKg: number;
    remainingKgAfter: number;
    feedType: string;
  }> = [];

  for (let i = 1; i <= 60 && simRemainingKg > 0; i++) {
    const age = currentAge + i;
    const std = getStandardForAge(age);
    const grams = std ? std.dailyFeedGrams : Math.min(225, Math.round(10 + age * 6.5));
    const dayNeedsKg = Number(((effectiveBirds * grams) / 1000).toFixed(1));
    const dayNeedsBags = Number((dayNeedsKg / 50).toFixed(2));
    const feedType = age <= 12 ? 'بادئ 23%' : age <= 25 ? 'نامي 21%' : 'ناهي 19%';

    if (simRemainingKg >= dayNeedsKg) {
      simRemainingKg -= dayNeedsKg;
      simFullDays++;
      simExhaustionAge = age;
      depletionRows.push({
        dayNum: i,
        age,
        dailyNeedsKg: dayNeedsKg,
        dailyNeedsBags: dayNeedsBags,
        consumedThisDayKg: dayNeedsKg,
        remainingKgAfter: Math.round(simRemainingKg),
        feedType,
      });
    } else {
      const frac = simRemainingKg / dayNeedsKg;
      simExtraHours = Math.max(1, Math.round(frac * 24));
      depletionRows.push({
        dayNum: i,
        age,
        dailyNeedsKg: dayNeedsKg,
        dailyNeedsBags: dayNeedsBags,
        consumedThisDayKg: Number(simRemainingKg.toFixed(1)),
        remainingKgAfter: 0,
        feedType,
      });
      simRemainingKg = 0;
      break;
    }
  }

  const exhaustionDate = new Date();
  exhaustionDate.setDate(exhaustionDate.getDate() + simFullDays);
  exhaustionDate.setHours(exhaustionDate.getHours() + simExtraHours);
  const exhaustionDateStr = exhaustionDate.toLocaleDateString('ar-IQ', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const exhaustionTimeStr = exhaustionDate.toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
  const stockSafetyLevel: 'safe' | 'medium' | 'critical' = simFullDays >= 4 ? 'safe' : simFullDays >= 2 ? 'medium' : 'critical';

  const handleCopyPlan = () => {
    const summary =
      calcTab === 'plan_days'
        ? `📋 تقرير طلب وتوريد العلف:\n• عدد الطيور: ${effectiveBirds.toLocaleString()} طير | العمر الحالي: ${currentAge} يوماً\n• مدة التغطية: ${safeDays} أيام\n• المطلوب: ${planCeilBags} كيس (${planTotalKg.toLocaleString()} كغم / ${planTons} طن)`
        : `⏳ تقرير رصيد مخزون العلف:\n• المتوفر: ${rawStock} ${stockUnit === 'bags' ? 'كيس' : stockUnit === 'tons' ? 'طن' : 'كغم'}\n• يكفي لمدة: ${simFullDays} أيام و ${simExtraHours} ساعة\n• ينفد: ${exhaustionDateStr} الساعة ${exhaustionTimeStr}`;
    navigator.clipboard?.writeText(summary);
    setCopiedText(true);
    showToast('✅ تم نسخ تفاصيل الحسبة لمشاركتها.');
    window.setTimeout(() => setCopiedText(false), 2500);
  };

  const uniqueFeedAgesDesc = Array.from(
    new Set(sortedFeedEvents.map((ev) => ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs)))
  ).sort((a, b) => b - a);
  const recent2FeedAges = new Set(uniqueFeedAgesDesc.slice(0, 2));
  const recentFeedEvents = sortedFeedEvents.filter((ev) =>
    recent2FeedAges.has(ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs))
  );
  const olderFeedEvents = sortedFeedEvents.filter(
    (ev) => !recent2FeedAges.has(ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs))
  );
  const olderFeedDaysCount = Math.max(0, uniqueFeedAgesDesc.length - 2);

  const renderFeedEventRow = (ev: FeedFeedingEvent) => {
    const isEditing = editingFeedId === ev.id;
    return (
      <tr key={ev.id} className="hover:bg-slate-900/60">
        {isEditing ? (
          <>
            <td className="py-1.5 px-2">
              <NumberInput
                min="1"
                max="90"
                value={editFeedAge}
                onChange={(e) => {
                  const nextAge = Math.max(1, Math.min(90, parseInt(e.target.value, 10) || 1));
                  setEditFeedAge(nextAge);
                  setEditFeedDate(getDateStrForAgeDay(batch, nextAge));
                }}
                className="w-14 bg-slate-900 border border-amber-500 rounded px-1.5 py-0.5 text-[11px] text-emerald-300 font-mono font-bold"
              />
            </td>
            <td className="py-1.5 px-2">
              <input
                type="date"
                value={editFeedDate}
                onChange={(e) => {
                  const d = e.target.value;
                  setEditFeedDate(d);
                  setEditFeedAge(computeAgeDayForTimestamp(batch, combineDateTimeMs(d, '12:00')));
                }}
                className="bg-slate-900 border border-amber-500 rounded px-1.5 py-0.5 text-[11px] text-white font-mono"
              />
            </td>
            <td className="py-1.5 px-2">
              <NumberInput
                min="0.1"
                step="0.5"
                value={editFeedBags}
                onChange={(e) => setEditFeedBags(parseFloat(e.target.value) || 0)}
                className="w-16 bg-slate-900 border border-amber-500 rounded px-1.5 py-0.5 text-[11px] text-amber-300 font-mono font-bold"
              />
            </td>
            <td className="py-1.5 px-2 text-center whitespace-nowrap">
              <div className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={handleSaveEditFeedEvent}
                  className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                  title="حفظ التعديل"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingFeedId(null)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                  title="إلغاء"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </td>
          </>
        ) : (
          <>
            <td className="py-1.5 px-2.5 font-mono font-bold text-emerald-300 text-[11px]">يوم {ev.ageDays}</td>
            <td className="py-1.5 px-2.5 font-mono text-slate-300 whitespace-nowrap text-[11px]">{ev.date}</td>
            <td className="py-1.5 px-2.5 font-mono font-black text-amber-300 text-[11px]">{ev.bags} كيس</td>
            <td className="py-1.5 px-2.5 text-center whitespace-nowrap">
              <div className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStartEditFeedEvent(ev)}
                  className="p-1 rounded text-amber-300 hover:bg-amber-950/60 transition cursor-pointer"
                  title="تعديل"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFeedEvent(ev.id)}
                  className="p-1 rounded text-rose-400 hover:bg-rose-950/60 transition cursor-pointer"
                  title="حذف"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </td>
          </>
        )}
      </tr>
    );
  };

  return (
    <div className="space-y-3 pb-14 text-xs">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-3.5 py-1.5 rounded-xl shadow-xl border border-emerald-400 font-bold text-xs flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Minimal Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-black text-white flex items-center gap-2">
          <span>🌾💧 العلف والماء</span>
          <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
            يوم {currentAge}
          </span>
        </h2>

        <button
          onClick={() =>
            onShowWhyModal(
              'ليش نراقب نسبة الماء إلى العلف؟',
              'الدجاج السليم يشرب عادةً بين 1.8 إلى 2 لتر ماء مقابل كل 1 كغم علف. ارتفاع النسبة فوق 2.2 يعني حرارة عالية أو بداية إسهال أو تسريب ماء، وانخفاضها دون 1.6 يعني قلة سحب ماء أو انسداد خطوط النبل.'
            )
          }
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition shrink-0"
          title="نسبة الماء للعلف"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Balanced Compact KPI Cards (2x2 on phone, 4x1 on larger screens) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-slate-900 border border-amber-500/35 rounded-xl px-3 py-2 text-center">
          <div className="text-[11px] text-slate-400">العلف المصروف</div>
          <div className="text-sm font-black text-amber-300 font-mono mt-0.5">
            {totalFeedConsumedBags} <span className="text-[10px] font-sans text-slate-300">كيس</span>
          </div>
        </div>

        <div className={`rounded-xl px-3 py-2 text-center border ${isFeedLowStock ? 'bg-rose-950/30 border-rose-500/70' : 'bg-slate-900 border-emerald-500/35'}`}>
          <div className="text-[11px] text-slate-400">الباقي بالمخزن</div>
          <div className={`text-sm font-black font-mono mt-0.5 ${isFeedLowStock ? 'text-rose-300' : 'text-emerald-300'}`}>
            {hasPurchasedFeed ? `${Math.max(0, remainingFeedBags)} كيس` : '—'}
            {hasPurchasedFeed && (
              <span className="text-[10px] font-sans text-slate-300 mr-1">
                {remainingFeedBags <= 0 ? 'نفد' : `(${stockDaysLeft} ي)`}
              </span>
            )}
          </div>
        </div>

        <div className="bg-slate-900 border border-blue-500/35 rounded-xl px-3 py-2 text-center">
          <div className="text-[11px] text-slate-400">الماء المصروف</div>
          <div className="text-sm font-black text-blue-300 font-mono mt-0.5">
            {totalWaterConsumedLiters.toLocaleString()} <span className="text-[10px] font-sans text-slate-300">لتر</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-center">
          <div className="text-[11px] text-slate-400">ماء : علف</div>
          <div className={`text-sm font-black font-mono mt-0.5 ${waterRatio > 2.2 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {waterRatio > 0 ? `${waterRatio.toFixed(1)} : 1` : '—'}
          </div>
        </div>
      </div>

      {/* Low Stock Urgent Alert */}
      {isFeedLowStock && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs font-bold">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            {remainingFeedBags <= 0
              ? 'العلف نفد — جيب علف!'
              : `قرب يخلص (${remainingFeedBags} كيس ≈ ${stockDaysLeft} يوم) — جيب علف`}
          </span>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('expenses')}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black cursor-pointer shrink-0"
            >
              شراء
            </button>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* Smart Event-Based Tracker: Feed Bags & Water Tanks                */}
      {/* ================================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 shadow space-y-3">
        {/* Switcher */}
        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 max-w-xs">
          <button
            type="button"
            onClick={() => setTrackerTab('feed')}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
              trackerTab === 'feed'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wheat className="w-3.5 h-3.5" />
            <span>العلف (كيس)</span>
          </button>
          <button
            type="button"
            onClick={() => setTrackerTab('water')}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
              trackerTab === 'water'
                ? 'bg-blue-500 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            <span>الماء ({activeTanks.length})</span>
          </button>
        </div>

        {/* ------------------- FEED EVENTS TAB ------------------- */}
        {trackerTab === 'feed' && (
          <div className="space-y-2.5">
            {/* Clean Feed Entry Row: bags, date, day, save */}
            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-amber-500/30">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">الأكياس</label>
                  <NumberInput
                    min="0.5"
                    step="0.5"
                    value={feedBagsInput}
                    onChange={(e) => setFeedBagsInput(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono font-bold focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={feedDateInput}
                    onChange={(e) => handleFeedDateChange(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">اليوم</label>
                  <NumberInput
                    min="1"
                    max="90"
                    value={feedAgeInput}
                    onChange={(e) => handleFeedAgeChange(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-emerald-300 font-mono font-bold focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddFeedEvent}
                  className="py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition active:scale-95 cursor-pointer h-[32px]"
                >
                  حفظ
                </button>
              </div>
            </div>

            {/* Clean Verdict + Forecast Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className={`px-3 py-2 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 ${feedEval.colorClass}`}>
                <span className="font-bold">
                  اليوم {currentAge}: {todayFeedBags} / متوقع <strong className="font-mono text-amber-300">{expectedBagsToday}</strong> كيس
                </span>
                <span className="text-[10px] font-black">{feedEval.label}</span>
                {hasPurchasedFeed && (
                  <span className="w-full text-[10px] text-slate-200 font-mono">
                    مشترى {totalPurchasedBags} • باقي <strong className={isFeedLowStock ? 'text-rose-300' : 'text-emerald-300'}>{remainingFeedBags} كيس</strong>
                    {remainingFeedBags > 0 ? ` (${stockDaysLeft} يوم${stockHoursLeft > 0 ? ` و${stockHoursLeft} ساعة` : ''})` : ' (نفد)'}
                  </span>
                )}
              </div>

              <div className="px-2.5 py-2 rounded-xl border border-slate-800 bg-slate-950/70 grid grid-cols-3 gap-1.5 font-mono text-[10px] text-center">
                {next3DaysForecast.map((f) => (
                  <div key={f.age} className="rounded-lg bg-slate-900 px-1.5 py-1">
                    <div className="text-slate-400 font-sans text-[9px]">يوم {f.age}</div>
                    <div className="text-amber-300 font-black">{f.dayBags} كيس</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Feed Events Log: Show ONLY last 2 days + Collapsible Dropdown for older */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>سجل العلف — آخر يومين ({recentFeedEvents.length})</span>
                <span className="text-[10px] text-slate-500 font-mono">الإجمالي: {feedEvents.length}</span>
              </div>
              {feedEvents.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-500 bg-slate-950/60 rounded-xl border border-slate-800">
                  أدخل عدد الأكياس والتاريخ واليوم بالأعلى أو وزّع فترة كاملة من الحاسبة بالأسفل.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                  <table className="w-full text-right text-[11px]">
                    <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-1.5 px-2.5">اليوم</th>
                        <th className="py-1.5 px-2.5">التاريخ</th>
                        <th className="py-1.5 px-2.5">عدد الأكياس</th>
                        <th className="py-1.5 px-2.5 text-center">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {recentFeedEvents.map(renderFeedEventRow)}
                    </tbody>
                  </table>
                </div>
              )}

              {olderFeedEvents.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIsOlderFeedOpen((prev) => !prev)}
                    className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold text-slate-300 hover:bg-slate-900/70 transition cursor-pointer"
                  >
                    <span>
                      باقي الأيام السابقة ({olderFeedEvents.length} سجل / {olderFeedDaysCount} يوم)
                    </span>
                    <span className="flex items-center gap-1 text-amber-300 text-[10px]">
                      <span>{isOlderFeedOpen ? 'إخفاء' : 'عرض'}</span>
                      {isOlderFeedOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                  {isOlderFeedOpen && (
                    <div className="overflow-x-auto border-t border-slate-800">
                      <table className="w-full text-right text-[11px]">
                        <tbody className="divide-y divide-slate-800/70">
                          {olderFeedEvents.map(renderFeedEventRow)}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ------------------- WATER TANKS TAB ------------------- */}
        {trackerTab === 'water' && (
          <div className="space-y-4">
            {/* Active Open Tanks */}
            {activeTanks.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>التوانكي الشغالة الآن</span>
                </h4>
                {activeTanks.map((tank) => {
                  const elapsedMs = Math.max(0, nowMs - tank.startedAtMs);
                  const estTotalHours = effectiveLitersPerHour > 0 ? tank.capacityLiters / effectiveLitersPerHour : 0;
                  const estFinishMs = estTotalHours > 0 ? tank.startedAtMs + estTotalHours * 3_600_000 : null;
                  const form = tankFinishMode[tank.id] || { date: getTodayDateStr(), time: getNowTimeStr() };

                  return (
                    <div
                      key={tank.id}
                      className="p-4 rounded-2xl bg-gradient-to-l from-blue-950/70 to-slate-950 border border-cyan-500/60 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-sm text-white">
                            💧 تانكي {tank.capacityLiters.toLocaleString()} لتر
                          </div>
                          <div className="text-[11px] text-slate-300 font-mono">
                            فُتح: {tank.startedDate} الساعة {tank.startedTime} • شغال صار له:{' '}
                            <strong className="text-cyan-300">{formatDurationAr(elapsedMs)}</strong>
                          </div>
                          {estFinishMs && (
                            <div className="text-[11px] text-amber-300 mt-0.5">
                              التقدير: يكفي تقريباً {estTotalHours.toFixed(1)} ساعة (يخلص حوالي{' '}
                              {new Date(estFinishMs).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })})
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTank(tank.id)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/60 transition cursor-pointer"
                          title="حذف التانكي"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-800">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">تاريخ النفاد</label>
                          <input
                            type="date"
                            value={form.date}
                            onChange={(e) =>
                              setTankFinishMode((prev) => ({
                                ...prev,
                                [tank.id]: { ...form, date: e.target.value },
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">ساعة النفاد</label>
                          <input
                            type="time"
                            value={form.time}
                            onChange={(e) =>
                              setTankFinishMode((prev) => ({
                                ...prev,
                                [tank.id]: { ...form, time: e.target.value },
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleFinishTank(tank.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                        >
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>خلّص هذا التانكي (احسب وقسّم)</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Open New Water Tank */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-blue-500/30 space-y-3">
              <span className="text-xs font-black text-blue-300 flex items-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>فتح تانكي ماء جديد</span>
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {[500, 1000, 1500, 2000].map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => handleOpenNewTank(cap)}
                    className="px-3 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500 hover:text-white text-blue-200 border border-blue-500/40 text-xs font-black font-mono transition active:scale-95 cursor-pointer"
                  >
                    + فتح {cap.toLocaleString()} لتر
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">حجم التانكي (لتر)</label>
                  <NumberInput
                    min="50"
                    value={tankCapacity}
                    onChange={(e) => setTankCapacity(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono font-bold focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">تاريخ الفتح</label>
                  <input
                    type="date"
                    value={tankStartDate}
                    onChange={(e) => setTankStartDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">ساعة الفتح</label>
                  <input
                    type="time"
                    value={tankStartTime}
                    onChange={(e) => setTankStartTime(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex items-end">
                  <button
                    type="button"
                    onClick={() => handleOpenNewTank()}
                    className="w-full py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-black text-xs transition active:scale-95 cursor-pointer"
                  >
                    بدء التانكي
                  </button>
                </div>
              </div>
              <input
                type="text"
                placeholder="ملاحظة اختيارية (مثلاً: تانكي 1، مع فيتامين...)"
                value={tankNote}
                onChange={(e) => setTankNote(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Water Verdict */}
            <div className={`p-3.5 rounded-2xl border text-xs space-y-1 ${waterEval.colorClass}`}>
              <div className="font-black flex items-center justify-between">
                <span>تقييم صرف الماء اليوم (يوم {currentAge})</span>
                <span>{waterEval.label}</span>
              </div>
              <p className="text-slate-200 leading-relaxed">
                {todayWaterPerBird > 0
                  ? `معدل صرف الطير اليوم حوالي ${Math.round(todayWaterPerBird)} مل ماء (المطلوب تقريباً ${stdWaterPerBird} مل).`
                  : `الاستهلاك المتوقع اليوم لـ ${effectiveBirds.toLocaleString()} طير حوالي ${Math.round((effectiveBirds * stdWaterPerBird) / 1000)} لتر ماء.`}
                {avgLitersPerHourFromHistory
                  ? ` متوسط الصرف الفعلي الحالي: ${avgLitersPerHourFromHistory.toFixed(1)} لتر/ساعة.`
                  : ''}
              </p>
            </div>

            {/* Finished Tanks History */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">
                سجل التوانكي المنتهية ({finishedTanks.length})
              </div>
              {finishedTanks.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-950/60 rounded-xl border border-slate-800">
                  افتح التانكي عند البدء واضغط «خلّص هذا التانكي» عند نفاده، وسيقسم التطبيق اللترات تلقائياً بين الأيام.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2 px-3">الحجم</th>
                        <th className="py-2 px-3">من – إلى</th>
                        <th className="py-2 px-3">المدة</th>
                        <th className="py-2 px-3">المعدل/ساعة</th>
                        <th className="py-2 px-3 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {finishedTanks.map((t) => {
                        const durMs = Math.max(60_000, (t.finishedAtMs || 0) - t.startedAtMs);
                        const lph = t.capacityLiters / (durMs / 3_600_000);
                        return (
                          <tr key={t.id} className="hover:bg-slate-900/60">
                            <td className="py-2 px-3 font-mono font-black text-blue-300">
                              {t.capacityLiters.toLocaleString()} لتر
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                              {t.startedDate} {t.startedTime} ← {t.finishedDate} {t.finishedTime}
                            </td>
                            <td className="py-2 px-3 font-mono text-cyan-300 whitespace-nowrap">
                              {formatDurationAr(durMs)}
                            </td>
                            <td className="py-2 px-3 font-mono text-emerald-300 whitespace-nowrap">
                              {lph.toFixed(1)} لتر/س
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteTank(t.id)}
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/60 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Daily Consumption Comparison Table (compact: latest 3 days + dropdown) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="font-bold text-xs text-white flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>ملخص الصرف اليومي (آخر 3 أيام)</span>
          </h3>
          <span className="text-[10px] text-slate-400 font-mono">{effectiveBirds.toLocaleString()} طير</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[11px]">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 px-2.5">اليوم</th>
                <th className="py-2 px-2.5">العلف</th>
                <th className="py-2 px-2.5">الماء</th>
                <th className="py-2 px-2.5">علف/طير</th>
                <th className="py-2 px-2.5">الحالة</th>
                <th className="py-2 px-2.5 text-center">تعديل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {(isOlderSummaryOpen ? allTrackedAges : allTrackedAges.slice(0, 3)).map((age) => {
                const kg = feedByDayKg[age] || 0;
                const bags = feedByDayBags[age] || 0;
                const liters = waterByDayLiters[age] || 0;
                const std = getStandardForAge(age);
                const expG = std?.dailyFeedGrams || Math.min(225, Math.round(10 + age * 6.5));
                const expMl = std?.dailyWaterMl || Math.round(expG * 1.9);
                const rec = records.find((r) => r.ageDays === age);
                const birds = rec?.endBirdsCount || effectiveBirds;
                const actG = birds > 0 && kg > 0 ? (kg * 1000) / birds : 0;
                const actMl = birds > 0 && liters > 0 ? (liters * 1000) / birds : 0;
                const evalRes = actG > 0 ? evaluateMetric(actG, expG) : evaluateMetric(actMl, expMl);
                const isEditingRow = editingSummaryAge === age;

                return (
                  <tr key={age} className={age === currentAge ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'}>
                    <td className="py-1.5 px-2.5 font-bold text-white whitespace-nowrap">
                      يوم {age}
                      {age === currentAge && (
                        <span className="mr-1 text-[9px] font-sans bg-amber-400 text-slate-950 px-1 py-0.5 rounded font-black">
                          اليوم
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-amber-300 whitespace-nowrap">
                      {isEditingRow ? (
                        <NumberInput
                          min="0"
                          step="0.5"
                          value={editSummaryBags}
                          onChange={(e) => setEditSummaryBags(parseFloat(e.target.value) || 0)}
                          className="w-16 bg-slate-950 border border-amber-500 rounded px-1.5 py-0.5 text-[11px] text-amber-300 font-mono font-bold"
                        />
                      ) : (
                        kg > 0 ? `${bags} كيس` : '—'
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-blue-300 whitespace-nowrap">
                      {liters > 0 ? `${liters} ل` : '—'}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-200 whitespace-nowrap">
                      {actG > 0 ? `${Math.round(actG)}غ` : '—'} <span className="text-slate-500 text-[9px]">({expG})</span>
                    </td>
                    <td className="py-1.5 px-2.5 font-sans">
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full border font-bold whitespace-nowrap ${evalRes.colorClass}`}>
                        {evalRes.label}
                      </span>
                    </td>
                    <td className="py-1.5 px-2.5 text-center whitespace-nowrap">
                      {isEditingRow ? (
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSaveSummaryDayFeed(age)}
                            className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                            title="حفظ"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSummaryAge(null)}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                            title="إلغاء"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSummaryAge(age);
                            setEditSummaryBags(bags);
                          }}
                          className="p-1 rounded text-amber-300 hover:bg-amber-950/60 transition cursor-pointer"
                          title="تعديل علف هذا اليوم"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {allTrackedAges.length > 3 && (
          <button
            type="button"
            onClick={() => setIsOlderSummaryOpen((prev) => !prev)}
            className="w-full px-3.5 py-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-300 hover:bg-slate-800/50 transition cursor-pointer"
          >
            <span>عرض باقي الأيام ({allTrackedAges.length - 3} يوم سابق)</span>
            <span className="flex items-center gap-1 text-emerald-300 text-[10px]">
              <span>{isOlderSummaryOpen ? 'إخفاء' : 'فتح'}</span>
              {isOlderSummaryOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* Collapsible Feed Calculator (مُنسدلة ومغلقة افتراضياً)                    */}
      {/* Includes: 40-day phase breakdown + warehouse stock + period distribution   */}
      {/* ========================================================================= */}
      <div className="bg-slate-900 border border-amber-500/40 rounded-2xl overflow-hidden shadow-lg">
        <button
          type="button"
          onClick={() => setIsCalcOpen((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition text-right cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-xs text-white">حاسبة العلف وتوزيع الفترة وخطة 40 يوم</div>
              <div className="text-[10px] text-slate-400 truncate">
                الباقي بالمخزن • كم أحتاج حتى عمر 40 (بالمراحل) • إضافة فترة
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-amber-300 text-[11px] font-bold shrink-0">
            <span>{isCalcOpen ? 'إخفاء' : 'فتح'}</span>
            {isCalcOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </button>

        {isCalcOpen && (
          <div className="p-3.5 pt-3 border-t border-slate-800 space-y-4 bg-gradient-to-b from-slate-900 to-slate-950">
            {/* 1. Remaining Stock & Needs to Day 40 by Phase */}
            <div className="p-3 rounded-xl bg-slate-950/90 border border-emerald-500/35 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-[11px] text-emerald-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>الاحتياج المتبقي حتى عمر 40 يوم (حسب المراحل)</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  عمر اليوم: {currentAge} | {effectiveBirds.toLocaleString()} طير
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {phasesTo40.map((p) => {
                  const isDone = p.remDays === 0;
                  const isCurrent = currentAge >= p.start && currentAge <= p.end;
                  return (
                    <div
                      key={p.key}
                      className={`p-2.5 rounded-xl border space-y-1 ${
                        isCurrent
                          ? 'bg-amber-950/30 border-amber-500/50'
                          : isDone
                          ? 'bg-slate-900/50 border-slate-800 opacity-75'
                          : 'bg-slate-900/80 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="font-black text-white">{p.short}</span>
                        <span className="text-slate-400 font-mono">أيام {p.start}–{p.end}</span>
                      </div>
                      {isDone ? (
                        <div className="text-[11px] font-bold text-emerald-400">مرحلة مكتملة</div>
                      ) : (
                        <>
                          <div className="text-sm font-black text-amber-300 font-mono">
                            {p.remBags} <span className="text-[10px] font-sans text-slate-300">كيس</span>
                            <span className="text-[10px] text-slate-400 mr-1.5">({p.remTons} طن)</span>
                          </div>
                          <div className="text-[9px] text-slate-400">
                            متبقي {p.remDays} يوم في هذه المرحلة
                          </div>
                        </>
                      )}
                      <div className="text-[9px] text-slate-500 font-mono border-t border-slate-800/80 pt-1">
                        كامل المرحلة: {p.fullBags} كيس ({p.fullTons} طن)
                        {p.purchasedBags > 0 ? ` • مشترى: ${p.purchasedBags}` : ''}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[10px]">
                  <span className="text-slate-400 block">المتبقي كله لعمر 40:</span>
                  <strong className="text-amber-300 font-mono text-xs">{totalRemTo40Bags} كيس</strong>{' '}
                  <span className="text-slate-400 font-mono">({totalRemTo40Tons} طن)</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[10px]">
                  <span className="text-slate-400 block">المتبقي بالمخزن الآن:</span>
                  <strong className={`font-mono text-xs ${isFeedLowStock ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {hasPurchasedFeed ? `${remainingFeedBags} كيس` : 'غير مسجل'}
                  </strong>
                  {hasPurchasedFeed && (
                    <span className="text-slate-400 font-mono mr-1">
                      (يكفي {stockDaysLeft > 0 ? `${stockDaysLeft} ي` : ''}{stockHoursLeft > 0 ? ` ${stockHoursLeft} س` : ''})
                    </span>
                  )}
                </div>
                <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-[10px]">
                  <span className="text-emerald-200 block">صافي المطلوب شراؤه لـ 40:</span>
                  <strong className="text-white font-mono text-xs">{netNeedToBuyTo40Bags} كيس</strong>{' '}
                  <span className="text-emerald-300 font-mono">({netNeedToBuyTo40Tons} طن)</span>
                </div>
              </div>
            </div>

            {/* 2. Period Distribution Card (moved INSIDE calculator as requested) */}
            <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/30 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black text-emerald-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>إضافة فترة (توزيع علف متأخر على عدة أيام)</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">{periodDaysCount} يوم</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">من يوم</label>
                  <NumberInput
                    min="1"
                    max="90"
                    value={periodFromDay}
                    onChange={(e) => setPeriodFromDay(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">إلى يوم</label>
                  <NumberInput
                    min="1"
                    max="90"
                    value={periodToDay}
                    onChange={(e) => setPeriodToDay(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">الكمية المصروفة</label>
                  <NumberInput
                    min="0.1"
                    step="0.25"
                    value={periodAmount}
                    onChange={(e) => setPeriodAmount(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-amber-300 font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-0.5">الوحدة</label>
                  <select
                    value={periodUnit}
                    onChange={(e) => setPeriodUnit(e.target.value as 'tons' | 'bags')}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white font-bold focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="tons">طن</option>
                    <option value="bags">كيس</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1 flex items-end">
                  <button
                    type="button"
                    onClick={handleDistributeFeedPeriod}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] transition active:scale-95 cursor-pointer"
                  >
                    توزيع
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={periodReplaceExisting}
                    onChange={(e) => setPeriodReplaceExisting(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-900 accent-emerald-500"
                  />
                  <span>استبدال الأيام الموجودة في هذه الفترة</span>
                </label>
                <span className="text-emerald-300 font-mono">
                  {periodAmount > 0
                    ? `${periodAmount} ${periodUnit === 'tons' ? 'طن' : 'كيس'} ÷ ${periodDaysCount} = ${periodBagsPerDay.toFixed(2)} كيس/يوم`
                    : 'أدخل الكمية للحساب'}
                </span>
              </div>
            </div>

            {/* Flock Info Tags Bar */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="p-1 px-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-2 text-[11px]">
                <span className="text-slate-400">العدد بالقاعة:</span>
                {isEditingBirds ? (
                  <div className="flex items-center gap-1">
                    <NumberInput
                      value={customBirds}
                      onChange={(e) => setCustomBirds(Number(e.target.value))}
                      className="w-20 bg-slate-900 border border-amber-500 rounded px-1.5 py-0.5 text-xs text-white font-mono font-bold"
                      autoFocus
                    />
                    <button
                      onClick={() => setIsEditingBirds(false)}
                      className="text-[11px] text-emerald-400 font-bold px-1.5"
                    >
                      تم
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsEditingBirds(true)}
                    className="font-mono font-black text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>{effectiveBirds.toLocaleString()} طير</span>
                    <span className="text-[10px] text-slate-500">✏️</span>
                  </button>
                )}
              </div>

              <div className="p-1.5 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                <span className="text-slate-400">عمر اليوم: </span>
                <strong className="text-amber-300 font-mono font-black">{currentAge} يوماً</strong>
              </div>
            </div>

            {/* Dual Mode Tab Selector */}
            <div className="flex items-center bg-slate-950 p-1.5 rounded-2xl border border-slate-800 max-w-xl">
              <button
                onClick={() => setCalcTab('plan_days')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
                  calcTab === 'plan_days'
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                <span>كم أحتاج علف لأيام؟</span>
              </button>

              <button
                onClick={() => setCalcTab('check_stock')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
                  calcTab === 'check_stock'
                    ? 'bg-gradient-to-r from-teal-500 to-emerald-600 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>كم يوم يمشيني المخزون؟</span>
              </button>
            </div>

            {calcTab === 'plan_days' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <label className="text-xs font-bold text-white block">
                    كم يوماً تريد أن يمشيك العلف؟ (من عمر {currentAge + 1} إلى {currentAge + safeDays}):
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {[3, 5, 7, 10, 14].map((d) => (
                      <button
                        key={d}
                        onClick={() => setTargetDays(d)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                          targetDays === d
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {d} أيام
                      </button>
                    ))}
                    <div className="flex items-center gap-2 mr-auto">
                      <NumberInput
                        min="1"
                        max="35"
                        value={targetDays}
                        onChange={(e) => setTargetDays(Math.max(1, Number(e.target.value) || 1))}
                        className="w-20 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono font-bold text-center"
                      />
                      <span className="text-xs text-slate-400 font-bold">يوم</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-500/60 space-y-1">
                    <span className="text-[11px] text-amber-300 font-bold flex items-center gap-1">
                      <Package className="w-3.5 h-3.5" />
                      <span>الأكياس المطلوبة</span>
                    </span>
                    <div className="text-2xl font-black text-amber-400 font-mono">
                      {planCeilBags} <span className="text-xs font-sans text-white">كيس</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">الدقيق: {planExactBags}</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-400 font-bold block">إجمالي الوزن</span>
                    <div className="text-2xl font-black text-white font-mono">
                      {planTotalKg.toLocaleString()} <span className="text-xs text-slate-400">كغم</span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-blue-400" />
                      <span>بالأطنان</span>
                    </span>
                    <div className="text-2xl font-black text-blue-400 font-mono">{planTons} طن</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-400 font-bold block">متوسط اليوم</span>
                    <div className="text-2xl font-black text-purple-400 font-mono">
                      {planDailyAvgKg} <span className="text-xs text-slate-400">كغم</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    onClick={handleCopyPlan}
                    className="text-xs px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedText ? 'تم النسخ!' : 'نسخ التقرير'}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    {onNavigateTab && (
                      <button
                        onClick={() => onNavigateTab('expenses')}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>تسجيل شراء ({planCeilBags} كيس)</span>
                      </button>
                    )}
                    {onNavigateTab && (
                      <button
                        onClick={() => onNavigateTab('chat')}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>استشارة</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2 px-3">العمر</th>
                        <th className="py-2 px-3">للطير</th>
                        <th className="py-2 px-3">للقاعة</th>
                        <th className="py-2 px-3">الأكياس</th>
                        <th className="py-2 px-3">المرحلة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {planSchedule.map((row) => (
                        <tr key={row.dayOffset} className="hover:bg-slate-900/40">
                          <td className="py-2 px-3 font-bold text-white">عمر {row.age}</td>
                          <td className="py-2 px-3 text-emerald-400">{row.perBirdGrams} غ</td>
                          <td className="py-2 px-3 text-amber-300">{row.flockKg} كغم</td>
                          <td className="py-2 px-3 text-white font-bold">{row.flockBags} كيس</td>
                          <td className="py-2 px-3 font-sans text-[11px] text-slate-300">{row.feedType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {calcTab === 'check_stock' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <label className="text-xs font-bold text-white block">
                    كم كمية علف متوفرة لديك حالياً في المخزن؟
                  </label>
                  <div className="flex items-center gap-3 flex-wrap">
                    <NumberInput
                      min="1"
                      value={stockAmount}
                      onChange={(e) => setStockAmount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-28 bg-slate-900 border border-teal-500 rounded-xl px-3 py-2 text-sm text-white font-mono font-black text-center"
                    />
                    <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-700">
                      <button
                        onClick={() => setStockUnit('bags')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${stockUnit === 'bags' ? 'bg-teal-500 text-slate-950' : 'text-slate-400'}`}
                      >
                        أكياس
                      </button>
                      <button
                        onClick={() => setStockUnit('tons')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${stockUnit === 'tons' ? 'bg-teal-500 text-slate-950' : 'text-slate-400'}`}
                      >
                        أطنان
                      </button>
                      <button
                        onClick={() => setStockUnit('kg')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${stockUnit === 'kg' ? 'bg-teal-500 text-slate-950' : 'text-slate-400'}`}
                      >
                        كغم
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  className={`p-4 rounded-2xl border space-y-2 ${
                    stockSafetyLevel === 'safe'
                      ? 'bg-emerald-950/60 border-emerald-500/60'
                      : stockSafetyLevel === 'medium'
                      ? 'bg-amber-950/60 border-amber-500/60'
                      : 'bg-red-950/70 border-red-500/70'
                  }`}
                >
                  <div className="text-xl sm:text-2xl font-black text-white flex items-baseline gap-2 flex-wrap">
                    <span>يمشيك العلف:</span>
                    <span className="text-teal-300 font-mono">{simFullDays} أيام</span>
                    <span>و</span>
                    <span className="text-amber-300 font-mono">{simExtraHours} ساعة</span>
                  </div>
                  <p className="text-xs text-slate-200">
                    موعد النفاذ المتوقع: <strong>{exhaustionDateStr}</strong> الساعة{' '}
                    <strong className="font-mono text-amber-300">{exhaustionTimeStr}</strong> (عمر {simExhaustionAge} يوم).
                  </p>
                  <div className="flex items-center gap-4 text-[11px] text-slate-300 pt-1">
                    <span>{totalStockKg.toLocaleString()} كغم</span>
                    <span>{stockBagsEquivalent} كيس</span>
                    <span>{stockTonsEquivalent} طن</span>
                  </div>
                </div>

                {depletionRows.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-2 px-3">العمر</th>
                          <th className="py-2 px-3">استهلاك اليوم</th>
                          <th className="py-2 px-3">المتبقي</th>
                          <th className="py-2 px-3">المرحلة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {depletionRows.map((row) => (
                          <tr key={row.dayNum} className="hover:bg-slate-900/40">
                            <td className="py-2 px-3 font-bold text-white">عمر {row.age}</td>
                            <td className="py-2 px-3 text-amber-300">{row.consumedThisDayKg} كغم</td>
                            <td className={`py-2 px-3 font-bold ${row.remainingKgAfter === 0 ? 'text-red-400' : 'text-teal-300'}`}>
                              {row.remainingKgAfter} كغم
                            </td>
                            <td className="py-2 px-3 font-sans text-[11px] text-slate-300">{row.feedType}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
