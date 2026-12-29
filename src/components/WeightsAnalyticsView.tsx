import React, { useState, useMemo } from 'react';
import { Batch, DailyRecord, WeightRecord, BreedType } from '../types/poultry';
import {
  BREED_PROFILES,
  getBreedTargetWeight,
  getBreedExpectedADG,
  getBreedTargetCurve,
  getBreedWeeklyMilestones,
  BreedProfile
} from '../lib/breedStandards';
import { NumberInput } from './NumberInput';
import {
  Scale,
  TrendingUp,
  Activity,
  Plus,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Target,
  BarChart3,
  Layers,
  Info,
  Calendar,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Save
} from 'lucide-react';

interface WeightsAnalyticsViewProps {
  batch: Batch;
  records: DailyRecord[];
  weights: WeightRecord[];
  onSaveWeight: (w: WeightRecord) => void;
  onShowWhyModal: (title: string, reason: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const WeightsAnalyticsView: React.FC<WeightsAnalyticsViewProps> = ({
  batch,
  records,
  weights,
  onSaveWeight,
  onShowWhyModal,
  onNavigateTab,
}) => {
  // Determine current age from latest daily record or batch arrival age
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);

  // Selected breed for target curve comparison (defaults to batch.breed)
  const [selectedBreed, setSelectedBreed] = useState<BreedType>(batch.breed || 'Ross 308');

  // Chart view mode: full cycle (42 days) or up to current age + 7 days
  const [chartHorizon, setChartHorizon] = useState<'current_plus' | '35_days' | '42_days'>('35_days');
  const [chartType, setChartType] = useState<'line' | 'bars'>('line');

  // Selected day for interactive inspector
  const [inspectedDay, setInspectedDay] = useState<number>(currentAge);

  // Form state for smart sample weighing
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [weighingMode, setWeighingMode] = useState<'smart_min_max' | 'total_weight'>('smart_min_max');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'grams'>('kg');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [ageDays, setAgeDays] = useState<number>(currentAge);
  const [birdsCount, setBirdsCount] = useState<number>(5); // default 5 birds sample as requested by user

  // Smart Min/Max inputs in KG
  const [minWeightKg, setMinWeightKg] = useState<number>(1.85);
  const [maxWeightKg, setMaxWeightKg] = useState<number>(2.15);

  // In Grams
  const [minWeightGrams, setMinWeightGrams] = useState<number>(1850);
  const [maxWeightGrams, setMaxWeightGrams] = useState<number>(2150);

  // Manual total weight in grams
  const [manualTotalWeightGrams, setManualTotalWeightGrams] = useState<number>(10000);
  const [notes, setNotes] = useState<string>('وزن عينة ممثلة لوسط ونهاية القاعة');

  // Build merged map of actual weights per day from daily records and weight samples
  const actualDataByDay = useMemo(() => {
    const map = new Map<
      number,
      {
        weight: number;
        source: 'record' | 'sample';
        birdsCount?: number;
        uniformity?: number;
        date?: string;
      }
    >();

    // 1. Fill from DailyRecords
    records.forEach((r) => {
      if (r.averageWeightGrams && r.averageWeightGrams > 0) {
        map.set(r.ageDays, {
          weight: r.averageWeightGrams,
          source: 'record',
          date: r.date,
        });
      }
    });

    // 2. Override or enrich with specific WeightRecords (samples)
    weights.forEach((w) => {
      if (w.averageWeightGrams && w.averageWeightGrams > 0) {
        map.set(w.ageDays, {
          weight: w.averageWeightGrams,
          source: 'sample',
          birdsCount: w.birdsWeighedCount,
          uniformity: w.uniformityPercent,
          date: w.date,
        });
      }
    });

    return map;
  }, [records, weights]);

  // Check whether any real measured weight exists for this batch
  const latestMeasuredEntry = actualDataByDay.get(currentAge) ??
    (weights.length > 0 ? { weight: weights[weights.length - 1].averageWeightGrams } : undefined);
  const hasActualWeight =
    actualDataByDay.size > 0 || Boolean(lastRecord?.averageWeightGrams) || weights.length > 0;

  // Current actual average weight (defaults to 0 / initial chick weight when not measured yet)
  const currentActualWeight = hasActualWeight
    ? latestMeasuredEntry?.weight ?? lastRecord?.averageWeightGrams ?? (batch.initialWeightGrams || 42)
    : 0;

  // Target weight for current age according to selected breed
  const currentTargetWeight = getBreedTargetWeight(selectedBreed, currentAge);
  const weightVarianceGrams = hasActualWeight ? currentActualWeight - currentTargetWeight : 0;
  const weightVariancePercent =
    hasActualWeight && currentTargetWeight > 0 ? (weightVarianceGrams / currentTargetWeight) * 100 : 0;

  // Actual ADG calculation
  const currentADG =
    hasActualWeight && currentAge > 1
      ? Math.round((currentActualWeight - (batch.initialWeightGrams || 42)) / (currentAge - 1))
      : 0;
  const targetADG = getBreedExpectedADG(selectedBreed, currentAge);

  // Growth performance status
  let performanceStatus: {
    label: string;
    subtext: string;
    color: string;
    badgeColor: string;
    icon: string;
  };

  if (!hasActualWeight) {
    performanceStatus = {
      label: 'بانتظار تسجيل وزن فعلي',
      subtext: 'لم يتم تسجيل أي سجل يومي أو عينة أوزان لهذه الوجبة بعد',
      color: 'text-slate-400',
      badgeColor: 'bg-slate-800 text-slate-300 border-slate-700',
      icon: '⏳',
    };
  } else if (weightVariancePercent >= 3) {
    performanceStatus = {
      label: 'متفوق ومتقدم على الكتالوج',
      subtext: `أعلى من معيار ${selectedBreed} بمقدار +${weightVarianceGrams} غرام (+${weightVariancePercent.toFixed(1)}%)`,
      color: 'text-emerald-400',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      icon: '🚀',
    };
  } else if (weightVariancePercent >= -3) {
    performanceStatus = {
      label: 'مطابق ومثالي للمعيار القياسي',
      subtext: `متطابق مع منحنى ${selectedBreed} بدقة (فارق ${weightVarianceGrams > 0 ? '+' : ''}${weightVarianceGrams} غ)`,
      color: 'text-teal-300',
      badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
      icon: '🎯',
    };
  } else if (weightVariancePercent >= -8) {
    performanceStatus = {
      label: 'تراجع طفيف عن المستهدف',
      subtext: `أقل من معيار ${selectedBreed} بمقدار ${weightVarianceGrams} غرام (${weightVariancePercent.toFixed(1)}%)`,
      color: 'text-amber-400',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      icon: '⚠️',
    };
  } else {
    performanceStatus = {
      label: 'تأخر ملحوظ في الأوزان',
      subtext: `انحراف سلبي بمقدار ${weightVarianceGrams} غرام؛ يستوجب فحص استهلاك العلف والصحة المعوية`,
      color: 'text-rose-400',
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      icon: '🚨',
    };
  }

  // Sample weighing calculations from min/max or manual
  const effectiveMinGrams = useMemo(() => {
    if (weightUnit === 'kg') {
      return Math.round(Number(minWeightKg || 0) * 1000);
    }
    return Math.round(Number(minWeightGrams || 0));
  }, [weightUnit, minWeightKg, minWeightGrams]);

  const effectiveMaxGrams = useMemo(() => {
    if (weightUnit === 'kg') {
      return Math.round(Number(maxWeightKg || 0) * 1000);
    }
    return Math.round(Number(maxWeightGrams || 0));
  }, [weightUnit, maxWeightKg, maxWeightGrams]);

  const calculatedAvgWeight = useMemo(() => {
    if (weighingMode === 'smart_min_max') {
      if (effectiveMinGrams > 0 && effectiveMaxGrams > 0) {
        return Math.round((effectiveMinGrams + effectiveMaxGrams) / 2);
      } else if (effectiveMinGrams > 0) {
        return effectiveMinGrams;
      } else if (effectiveMaxGrams > 0) {
        return effectiveMaxGrams;
      }
      return 0;
    }
    // Total weight mode
    return birdsCount > 0 ? Math.round(manualTotalWeightGrams / birdsCount) : 0;
  }, [weighingMode, effectiveMinGrams, effectiveMaxGrams, manualTotalWeightGrams, birdsCount]);

  const calculatedTotalWeightGrams = useMemo(() => {
    if (weighingMode === 'smart_min_max') {
      return calculatedAvgWeight * (birdsCount || 1);
    }
    return manualTotalWeightGrams;
  }, [weighingMode, calculatedAvgWeight, birdsCount, manualTotalWeightGrams]);

  const weightSpreadGrams = Math.abs(effectiveMaxGrams - effectiveMinGrams);
  const estimatedCV =
    calculatedAvgWeight > 0
      ? (((effectiveMaxGrams - effectiveMinGrams) / (4 * calculatedAvgWeight)) * 100).toFixed(1)
      : '7.5';
  const uniformityScore =
    parseFloat(estimatedCV) <= 10
      ? 'ممتاز (>85% تجانس)'
      : parseFloat(estimatedCV) <= 12
      ? 'جيد (75-85% تجانس)'
      : 'متوسط (يحتاج ضبط مساحات العلف)';

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const newWeight: WeightRecord = {
      id: `WEIGHT-${Date.now()}`,
      batchId: batch.id,
      date,
      ageDays,
      birdsWeighedCount: birdsCount,
      totalWeightGrams: calculatedTotalWeightGrams,
      averageWeightGrams: calculatedAvgWeight,
      minWeightGrams: effectiveMinGrams,
      maxWeightGrams: effectiveMaxGrams,
      uniformityPercent: parseFloat(estimatedCV),
      notes: notes || `عينة ${birdsCount} طيور (أقل: ${(effectiveMinGrams / 1000).toFixed(2)} كغم، أعلى: ${(effectiveMaxGrams / 1000).toFixed(2)} كغم)`,
    };
    onSaveWeight(newWeight);
    setIsFormOpen(false);
  };

  // Profile data for selected breed
  const breedProfile: BreedProfile = BREED_PROFILES[selectedBreed] || BREED_PROFILES['Ross 308'];

  // Milestones for selected breed
  const weeklyMilestones = useMemo(
    () => getBreedWeeklyMilestones(selectedBreed),
    [selectedBreed]
  );

  // Projected 35-day final market weight based on current performance index
  const performanceRatio =
    hasActualWeight && currentTargetWeight > 0 ? currentActualWeight / currentTargetWeight : 1.0;
  const projected35DayWeight = Math.round(breedProfile.target35DayWeight * performanceRatio);
  const projected42DayWeight = Math.round(breedProfile.target42DayWeight * performanceRatio);

  // Chart configuration & calculation
  const maxChartDays =
    chartHorizon === 'current_plus'
      ? Math.min(42, Math.max(14, currentAge + 5))
      : chartHorizon === '35_days'
      ? 35
      : 42;

  const targetCurvePoints = useMemo(
    () => getBreedTargetCurve(selectedBreed, maxChartDays),
    [selectedBreed, maxChartDays]
  );

  // SVG Chart Dimensions
  const svgWidth = 900;
  const svgHeight = 320;
  const padLeft = 60;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 45;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  // Max weight scale for chart
  const maxCurveWeight = Math.max(
    ...targetCurvePoints.map((p) => p.maxAcceptableWeight),
    currentActualWeight,
    500
  );
  const yMax = Math.ceil((maxCurveWeight * 1.08) / 200) * 200;

  const getX = (day: number) => {
    if (maxChartDays <= 1) return padLeft;
    return padLeft + ((day - 1) / (maxChartDays - 1)) * plotWidth;
  };

  const getY = (weight: number) => {
    if (yMax <= 0) return padTop + plotHeight;
    const clamped = Math.max(0, Math.min(yMax, weight));
    return padTop + plotHeight - (clamped / yMax) * plotHeight;
  };

  // Construct Target Path & Tolerance Corridor Area
  const targetPathD = targetCurvePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.ageDays).toFixed(1)} ${getY(p.targetWeightGrams).toFixed(1)}`)
    .join(' ');

  const toleranceAreaD = `${targetCurvePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.ageDays).toFixed(1)} ${getY(p.maxAcceptableWeight).toFixed(1)}`)
    .join(' ')} ${targetCurvePoints
    .slice()
    .reverse()
    .map((p) => `L ${getX(p.ageDays).toFixed(1)} ${getY(p.minAcceptableWeight).toFixed(1)}`)
    .join(' ')} Z`;

  // Construct Actual Line Path
  const actualDaysList = Array.from(actualDataByDay.keys())
    .filter((d) => d <= maxChartDays)
    .sort((a, b) => a - b);

  const actualPathD = actualDaysList
    .map((day, idx) => {
      const data = actualDataByDay.get(day);
      const w = data ? data.weight : 0;
      return `${idx === 0 ? 'M' : 'L'} ${getX(day).toFixed(1)} ${getY(w).toFixed(1)}`;
    })
    .join(' ');

  // Inspected Day Data
  const inspectedTargetWeight = getBreedTargetWeight(selectedBreed, inspectedDay);
  const inspectedActual = actualDataByDay.get(inspectedDay);
  const inspectedDiff = inspectedActual ? inspectedActual.weight - inspectedTargetWeight : undefined;
  const inspectedDiffPercent =
    inspectedDiff !== undefined && inspectedTargetWeight > 0
      ? (inspectedDiff / inspectedTargetWeight) * 100
      : undefined;

  return (
    <div className="space-y-6 pb-20 animate-fade-in">
      {/* Header with Breed Badge & Actions */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 border border-emerald-500/30 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl">⚖️</span>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                منحنى النمو المستهدف وتحليل الأوزان (Target Growth Curve)
              </h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold">
                عمر القطيع: {currentAge} يوماً
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              مقارنة دقيقة ولحظية بين أوزان قطيعك الفعلية ومنحنى النمو المثالي الموصى به لسلالة{' '}
              <strong className="text-emerald-400 font-bold">{batch.breed}</strong>، لتشخيص أي انحراف مبكر في التحويل الغذائي وحساب التوقع عند التسويق.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                onShowWhyModal(
                  'لماذا يعد وزن اليوم السابع ومنحنى السلالة المؤشر الأهم لربحية الوجبة؟',
                  'كل غرام زيادة في وزن اليوم السابع يترجم إلى 8 إلى 10 غرامات إضافية في عمر التسويق النهائي (عمر 35 يوماً). متابعة منحنى السلالة المستهدف تمكنك من معرفة هل القطيع يسير على الدليل القياسي، فإذا تأخر الوزن بيومين أو ثلاثة، تستطيع معالجة السبب فوراً (تغيير علف، أحماض عضوية، زيادة تهوية، أو ضبط حرارة) قبل فوات الأوان وضياع هامش الربح.'
                )
              }
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 transition active:scale-95"
            >
              <HelpCircle className="w-4 h-4 text-amber-400" />
              <span>أهمية منحنى السلالة</span>
            </button>

            <button
              onClick={() => setIsFormOpen(!isFormOpen)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-950 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{isFormOpen ? 'إغلاق نموذج الوزن' : 'تسجيل عينة أوزان جديدة'}</span>
            </button>
          </div>
        </div>

        {/* Breed Selector / Compare Switcher */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 flex items-center gap-1 font-medium">
              <Target className="w-3.5 h-3.5 text-emerald-400" />
              <span>منحنى السلالة المطبق للمقارنة:</span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['Ross 308', 'Cobb 500', 'Hubbard', 'Arbor Acres', 'سلالة محلية / أخرى'] as BreedType[]).map(
                (b) => {
                  const isCurrentBatchBreed = batch.breed === b;
                  const isSelected = selectedBreed === b;
                  return (
                    <button
                      key={b}
                      onClick={() => setSelectedBreed(b)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 border ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950'
                          : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300 border-slate-700'
                      }`}
                    >
                      <span>{b}</span>
                      {isCurrentBatchBreed && (
                        <span className="text-[9px] px-1 py-0.2 rounded bg-black/40 text-emerald-300 font-mono">
                          وجبتك
                        </span>
                      )}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              سلالة وجبتك المسجلة بالإعدادات:{' '}
              <strong className="text-white font-bold">{batch.breed}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main KPI Comparison Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Actual vs Target Weight */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 block font-medium">
              متوسط الوزن الفعلي (عمر {currentAge} يوم)
            </span>
            <span className="w-7 h-7 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xs">
              ⚖️
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <div className="text-3xl font-black text-white font-mono">
              {hasActualWeight ? currentActualWeight : 0}
            </div>
            <span className="text-xs text-slate-400">
              {hasActualWeight ? 'غرام / طير' : 'غرام (بانتظار التسجيل)'}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">مستهدف كتالوج {selectedBreed}:</span>
            <strong className="text-amber-300 font-mono font-bold">{currentTargetWeight} غرام</strong>
          </div>
        </div>

        {/* Card 2: Variance & Growth Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 block font-medium">
              الفارق عن الوزن المثالي (Variance)
            </span>
            <span className="text-sm">{performanceStatus.icon}</span>
          </div>

          <div className="flex items-baseline gap-2">
            <div className={`text-3xl font-black font-mono ${performanceStatus.color}`}>
              {hasActualWeight
                ? weightVarianceGrams >= 0
                  ? `+${weightVarianceGrams}`
                  : weightVarianceGrams
                : '0'}
              <span className="text-xs font-normal mr-1">غرام</span>
            </div>
            <span
              className={`text-xs font-bold font-mono px-1.5 py-0.5 rounded ${
                !hasActualWeight
                  ? 'bg-slate-800 text-slate-400'
                  : weightVariancePercent >= 0
                  ? 'bg-emerald-950 text-emerald-300'
                  : 'bg-rose-950 text-rose-300'
              }`}
            >
              {hasActualWeight
                ? weightVariancePercent >= 0
                  ? `+${weightVariancePercent.toFixed(1)}%`
                  : `${weightVariancePercent.toFixed(1)}%`
                : '0.0%'}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-800/80 text-[11px] truncate font-medium text-slate-300">
            {performanceStatus.label}
          </div>
        </div>

        {/* Card 3: Daily Gain ADG */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 block font-medium">
              معدل الزيادة اليومية (ADG)
            </span>
            <span className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center text-xs">
              📈
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <div className="text-3xl font-black text-amber-300 font-mono">{currentADG}</div>
            <span className="text-xs text-slate-400">غرام / يوم</span>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">المستهدف لهذا اليوم:</span>
            <strong className="text-slate-200 font-mono">{targetADG} غ/يوم</strong>
          </div>
        </div>

        {/* Card 4: Projected Market Weight */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 block font-medium">
              الوزن المتوقع عند التسويق (عمر 35)
            </span>
            <span className="w-7 h-7 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center text-xs">
              🎯
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <div className="text-3xl font-black text-cyan-300 font-mono">
              {(projected35DayWeight / 1000).toFixed(2)}
            </div>
            <span className="text-xs text-slate-400">كغم ({projected35DayWeight} غ)</span>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">معيار {selectedBreed}:</span>
            <strong className="text-slate-300 font-mono">
              {(breedProfile.target35DayWeight / 1000).toFixed(2)} كغم
            </strong>
          </div>
        </div>
      </div>

      {/* Sample Weighing Entry Form (Collapsible Smart Calculator) */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveWeight}
          className="bg-slate-900 border-2 border-emerald-500/50 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-fade-in"
        >
          {/* Form Header with Mode & Unit Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-400" />
                <span>حاسبة أوزان العينة الذكية — استخراج معدل الوزن تلقائياً</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                توزن مثلاً 5 أو 10 طيور، تضع وزن أقل طير وأعلى طير، والنظام يطلعلك معدل وزن الطير وإجمالي العينة تلقائياً
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Unit Toggle */}
              <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setWeightUnit('kg')}
                  className={`px-3 py-1 rounded-lg transition ${
                    weightUnit === 'kg'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  كيلوغرام (كغم)
                </button>
                <button
                  type="button"
                  onClick={() => setWeightUnit('grams')}
                  className={`px-3 py-1 rounded-lg transition ${
                    weightUnit === 'grams'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  غرام (غ)
                </button>
              </div>

              {/* Mode Toggle */}
              <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setWeighingMode('smart_min_max')}
                  className={`px-3 py-1 rounded-lg transition ${
                    weighingMode === 'smart_min_max'
                      ? 'bg-slate-800 text-emerald-300 shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  🎯 أقل وأعلى طير
                </button>
                <button
                  type="button"
                  onClick={() => setWeighingMode('total_weight')}
                  className={`px-3 py-1 rounded-lg transition ${
                    weighingMode === 'total_weight'
                      ? 'bg-slate-800 text-emerald-300 shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ⚖️ الوزن الإجمالي
                </button>
              </div>
            </div>
          </div>

          {/* Core Inputs Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-300 font-bold block mb-1">تاريخ الكشف والوزن</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-300 font-bold block mb-1">عمر القطيع (يوم)</label>
              <NumberInput
                required
                min="1"
                max="80"
                value={ageDays}
                onChange={(e) => setAgeDays(parseInt(e.target.value) || 1)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-300 font-bold">عدد الطيور في العينة</label>
                <div className="flex items-center gap-1">
                  {[5, 10, 20, 50].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setBirdsCount(count)}
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        birdsCount === count
                          ? 'bg-emerald-600 text-white font-bold'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
              <NumberInput
                required
                min="1"
                max="2000"
                value={birdsCount}
                onChange={(e) => setBirdsCount(parseInt(e.target.value) || 1)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                placeholder="مثال: 5"
              />
            </div>
          </div>

          {/* Conditional Weight Inputs based on Mode */}
          {weighingMode === 'smart_min_max' ? (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-emerald-500/30 space-y-3">
              <div className="flex items-center gap-2 text-xs text-emerald-300 font-bold">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>أدخل وزن أقل وأعلى طير تم وزنهم في عينة الـ ({birdsCount} طيور):</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Min Bird Weight */}
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <label className="text-xs text-amber-300 font-bold block mb-1">
                    وزن أقل طير في العينة (أقل وحدة) {weightUnit === 'kg' ? '(كغم)' : '(غرام)'} *
                  </label>
                  {weightUnit === 'kg' ? (
                    <NumberInput
                      step="0.01"
                      min="0.05"
                      max="10"
                      required
                      value={minWeightKg}
                      onChange={(e) => setMinWeightKg(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-amber-500/50 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-amber-400 focus:outline-none"
                      placeholder="مثال: 1.85"
                    />
                  ) : (
                    <NumberInput
                      step="10"
                      min="50"
                      max="10000"
                      required
                      value={minWeightGrams}
                      onChange={(e) => setMinWeightGrams(parseInt(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-amber-500/50 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-amber-400 focus:outline-none"
                      placeholder="مثال: 1850"
                    />
                  )}
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    يساوي بالوحدة المقابلة:{' '}
                    <strong className="text-white font-mono">
                      {weightUnit === 'kg' ? `${Math.round(minWeightKg * 1000)} غرام` : `${(minWeightGrams / 1000).toFixed(2)} كغم`}
                    </strong>
                  </span>
                </div>

                {/* Max Bird Weight */}
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <label className="text-xs text-emerald-300 font-bold block mb-1">
                    وزن أعلى طير في العينة (أعلى وحدة) {weightUnit === 'kg' ? '(كغم)' : '(غرام)'} *
                  </label>
                  {weightUnit === 'kg' ? (
                    <NumberInput
                      step="0.01"
                      min="0.05"
                      max="10"
                      required
                      value={maxWeightKg}
                      onChange={(e) => setMaxWeightKg(parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-emerald-500/50 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-emerald-400 focus:outline-none"
                      placeholder="مثال: 2.15"
                    />
                  ) : (
                    <NumberInput
                      step="10"
                      min="50"
                      max="10000"
                      required
                      value={maxWeightGrams}
                      onChange={(e) => setMaxWeightGrams(parseInt(e.target.value) || 0)}
                      className="w-full bg-slate-950 border border-emerald-500/50 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-emerald-400 focus:outline-none"
                      placeholder="مثال: 2150"
                    />
                  )}
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    يساوي بالوحدة المقابلة:{' '}
                    <strong className="text-white font-mono">
                      {weightUnit === 'kg' ? `${Math.round(maxWeightKg * 1000)} غرام` : `${(maxWeightGrams / 1000).toFixed(2)} كغم`}
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
              <label className="text-xs text-slate-300 font-bold block">
                إجمالي وزن العينة بالكامل (غرام) *
              </label>
              <NumberInput
                required
                min="100"
                value={manualTotalWeightGrams}
                onChange={(e) => setManualTotalWeightGrams(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-base text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                placeholder="مثال: 10250"
              />
              <span className="text-[10px] text-slate-400 block">
                يساوي بالكيلوغرام:{' '}
                <strong className="text-white font-mono">
                  {(manualTotalWeightGrams / 1000).toFixed(2)} كغم
                </strong>
              </span>
            </div>
          )}

          {/* Real-Time Calculated Output Preview */}
          <div className="bg-gradient-to-r from-emerald-950/70 via-slate-950 to-slate-950 border border-emerald-500/40 p-4 rounded-2xl">
            <div className="text-xs text-emerald-400 font-bold mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>النتيجة المحسوبة تلقائياً بواسطة النظام:</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[11px] mb-0.5">معدل وزن الطير المحسوب</span>
                <strong className="text-emerald-400 font-mono font-bold text-base block">
                  {(calculatedAvgWeight / 1000).toFixed(2)} كغم
                </strong>
                <span className="text-[10px] text-slate-400 font-mono">{calculatedAvgWeight} غرام</span>
              </div>

              <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[11px] mb-0.5">إجمالي وزن العينة</span>
                <strong className="text-cyan-300 font-mono font-bold text-base block">
                  {(calculatedTotalWeightGrams / 1000).toFixed(2)} كغم
                </strong>
                <span className="text-[10px] text-slate-400">لعدد {birdsCount} طيور</span>
              </div>

              <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[11px] mb-0.5">فارق العينة (التجانس)</span>
                <strong className="text-amber-300 font-mono font-bold text-base block">
                  {weightSpreadGrams} غ
                </strong>
                <span className="text-[10px] text-slate-300">{uniformityScore}</span>
              </div>

              <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[11px] mb-0.5">مستهدف كتالوج {selectedBreed}</span>
                <strong className="text-white font-mono font-bold text-base block">
                  {(getBreedTargetWeight(selectedBreed, ageDays) / 1000).toFixed(2)} كغم
                </strong>
                <span className="text-[10px] text-slate-400">
                  الفارق: {calculatedAvgWeight - getBreedTargetWeight(selectedBreed, ageDays) > 0 ? '+' : ''}
                  {calculatedAvgWeight - getBreedTargetWeight(selectedBreed, ageDays)} غ
                </span>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ملاحظات العينة ومكان أخذها</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: وزنت 5 طيور من وسط ونهاية القاعة، نشاط وحركة ممتازة"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-950 transition active:scale-95 flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>حفظ وتثبيت معدل وزن اليوم {ageDays} في السجل</span>
            </button>
          </div>
        </form>
      )}

      {/* ============================================================ */}
      {/* 📊 MAIN INTERACTIVE GROWTH CURVE CHART SECTION */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        {/* Chart Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <span>مقارنة مسار النمو الفعلي مقابل المنحنى المستهدف لسلالة {selectedBreed}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              الخط الأخضر يمثل الأوزان الفعلية لقطيعك، والخط المنقط الذهبي يمثل المعيار القياسي الموصى به. اضغط على أي يوم للتفاصيل.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Horizon Filter */}
            <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
              <button
                onClick={() => setChartHorizon('current_plus')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  chartHorizon === 'current_plus'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                حتى عمر اليوم ({currentAge})
              </button>
              <button
                onClick={() => setChartHorizon('35_days')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  chartHorizon === '35_days'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                35 يوماً (تسويق)
              </button>
              <button
                onClick={() => setChartHorizon('42_days')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  chartHorizon === '42_days'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                42 يوماً (أوزان ثقيلة)
              </button>
            </div>

            {/* View Mode */}
            <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
              <button
                onClick={() => setChartType('line')}
                className={`p-1.5 rounded-lg transition ${
                  chartType === 'line' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
                title="رسم خطي متصل"
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setChartType('bars')}
                className={`p-1.5 rounded-lg transition ${
                  chartType === 'bars' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
                title="أعمدة مقارنة يومية"
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-950/70 p-3 rounded-2xl border border-slate-800/80">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400" />
              <span className="text-white font-bold">الوزن الفعلي المسجل (Actual Weight)</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-5 h-0.5 border-t-2 border-dashed border-amber-400" />
              <span className="text-amber-300 font-bold">
                المنحنى المستهدف لسلالة {selectedBreed} (Target Curve)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500/40" />
              <span className="text-slate-400">النطاق القياسي المقبول (±5% Tolerance)</span>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 font-mono">
            اليوم المحدد: <strong className="text-emerald-400">{inspectedDay}</strong> (اضغط على أي يوم للتفاصيل)
          </div>
        </div>

        {/* Visual Chart View */}
        {chartType === 'line' ? (
          <div className="relative w-full overflow-x-auto select-none">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-72 sm:h-80 overflow-visible"
            >
              <defs>
                {/* Gradient for target corridor */}
                <linearGradient id="corridorGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>

                {/* Gradient for actual fill */}
                <linearGradient id="actualFillGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines (Horizontal) */}
              {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                const yVal = Math.round(yMax * pct);
                const yPos = getY(yVal);
                return (
                  <g key={i}>
                    <line
                      x1={padLeft}
                      y1={yPos}
                      x2={svgWidth - padRight}
                      y2={yPos}
                      stroke="#334155"
                      strokeDasharray="4 4"
                      strokeOpacity="0.4"
                    />
                    <text
                      x={padLeft - 8}
                      y={yPos + 4}
                      fill="#94a3b8"
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {yVal} غ
                    </text>
                  </g>
                );
              })}

              {/* Tolerance Corridor Area */}
              <path d={toleranceAreaD} fill="url(#corridorGrad)" />

              {/* Target Curve Line (Dashed Amber) */}
              <path
                d={targetPathD}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                strokeLinecap="round"
                className="transition-all duration-300"
              />

              {/* Actual Weight Area Under Curve */}
              {actualDaysList.length > 0 && (
                <path
                  d={`${actualPathD} L ${getX(actualDaysList[actualDaysList.length - 1]).toFixed(1)} ${getY(0)} L ${getX(actualDaysList[0]).toFixed(1)} ${getY(0)} Z`}
                  fill="url(#actualFillGrad)"
                />
              )}

              {/* Actual Weight Line (Solid Emerald) */}
              {actualDaysList.length > 0 && (
                <path
                  d={actualPathD}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* X Axis vertical lines and day labels */}
              {targetCurvePoints
                .filter((p) => p.ageDays === 1 || p.ageDays % 3 === 0 || p.ageDays === maxChartDays)
                .map((p) => {
                  const xPos = getX(p.ageDays);
                  const isCurrent = p.ageDays === currentAge;
                  const isInspected = p.ageDays === inspectedDay;
                  return (
                    <g key={p.ageDays}>
                      <line
                        x1={xPos}
                        y1={padTop}
                        x2={xPos}
                        y2={padTop + plotHeight}
                        stroke={isCurrent ? '#10b981' : isInspected ? '#38bdf8' : '#334155'}
                        strokeWidth={isCurrent || isInspected ? 1.5 : 1}
                        strokeDasharray={isCurrent || isInspected ? '2 2' : '4 4'}
                        strokeOpacity={isCurrent || isInspected ? 0.8 : 0.25}
                      />
                      <text
                        x={xPos}
                        y={svgHeight - 16}
                        fill={isCurrent ? '#34d399' : isInspected ? '#38bdf8' : '#94a3b8'}
                        fontSize={isCurrent || isInspected ? '11' : '10'}
                        fontWeight={isCurrent || isInspected ? 'bold' : 'normal'}
                        textAnchor="middle"
                        fontFamily="monospace"
                      >
                        {p.ageDays}
                      </text>
                    </g>
                  );
                })}

              {/* Interactive Dots for Actual Recorded Days */}
              {actualDaysList.map((day) => {
                const data = actualDataByDay.get(day);
                if (!data) return null;
                const xPos = getX(day);
                const yPos = getY(data.weight);
                const isSelected = day === inspectedDay;
                const isSample = data.source === 'sample';

                return (
                  <g
                    key={`actual-dot-${day}`}
                    onClick={() => setInspectedDay(day)}
                    className="cursor-pointer group"
                  >
                    <circle
                      cx={xPos}
                      cy={yPos}
                      r={isSelected ? 7 : isSample ? 5.5 : 4}
                      fill={isSample ? '#38bdf8' : '#10b981'}
                      stroke="#0f172a"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      className="transition-all duration-150 group-hover:scale-125"
                    />
                    {isSelected && (
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={12}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="1.5"
                        strokeOpacity="0.6"
                        className="animate-ping"
                      />
                    )}
                  </g>
                );
              })}

              {/* Target Milestone Dots (Week 1, 2, 3, 4, 5, 6) */}
              {weeklyMilestones
                .filter((m) => m.ageDays <= maxChartDays)
                .map((m) => {
                  const xPos = getX(m.ageDays);
                  const yPos = getY(m.targetWeightGrams);
                  return (
                    <g key={`milestone-${m.weekNumber}`} onClick={() => setInspectedDay(m.ageDays)} className="cursor-pointer">
                      <rect
                        x={xPos - 4}
                        y={yPos - 4}
                        width="8"
                        height="8"
                        fill="#fbbf24"
                        transform={`rotate(45 ${xPos} ${yPos})`}
                        stroke="#0f172a"
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}

              {/* Vertical Guide Line for Inspected Day */}
              <line
                x1={getX(inspectedDay)}
                y1={padTop}
                x2={getX(inspectedDay)}
                y2={padTop + plotHeight}
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                pointerEvents="none"
              />

              {/* X Axis Baseline */}
              <line
                x1={padLeft}
                y1={padTop + plotHeight}
                x2={svgWidth - padRight}
                y2={padTop + plotHeight}
                stroke="#475569"
                strokeWidth="1.5"
              />

              {/* X Axis Label */}
              <text
                x={svgWidth / 2}
                y={svgHeight - 2}
                fill="#64748b"
                fontSize="11"
                textAnchor="middle"
                fontWeight="bold"
              >
                عمر الطائر بالأيام (Age in Days)
              </text>
            </svg>
          </div>
        ) : (
          /* Comparison Bar Chart View */
          <div className="h-72 sm:h-80 flex items-end gap-1 sm:gap-2 pt-6 pb-6 px-2 overflow-x-auto border-b border-slate-800">
            {targetCurvePoints.map((p) => {
              const actual = actualDataByDay.get(p.ageDays);
              const actualH = actual ? Math.min(100, (actual.weight / yMax) * 100) : 0;
              const targetH = Math.min(100, (p.targetWeightGrams / yMax) * 100);
              const isInspected = p.ageDays === inspectedDay;
              const isCurrent = p.ageDays === currentAge;

              return (
                <div
                  key={p.ageDays}
                  onClick={() => setInspectedDay(p.ageDays)}
                  className={`flex-1 min-w-[18px] sm:min-w-[24px] flex flex-col items-center justify-end h-full group cursor-pointer p-0.5 rounded-lg transition ${
                    isInspected ? 'bg-slate-800' : 'hover:bg-slate-800/50'
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-0.5 h-full">
                    {/* Actual Bar */}
                    {actual && (
                      <div
                        style={{ height: `${actualH}%` }}
                        className={`w-1/2 rounded-t-sm transition ${
                          actual.weight >= p.targetWeightGrams ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        title={`الفعلي: ${actual.weight} غ`}
                      />
                    )}
                    {/* Target Bar */}
                    <div
                      style={{ height: `${targetH}%` }}
                      className="w-1/2 bg-amber-500/60 rounded-t-sm group-hover:bg-amber-400 transition"
                      title={`المستهدف: ${p.targetWeightGrams} غ`}
                    />
                  </div>
                  <span
                    className={`text-[9px] sm:text-[10px] mt-1 font-mono ${
                      isCurrent ? 'text-emerald-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {p.ageDays}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Selected Day Inspector Panel */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono font-bold text-xs">
                يوم {inspectedDay}
              </span>
              <span className="text-xs text-white font-bold">
                تحليل النقطة المستهدفة لسلالة {selectedBreed}
              </span>
              {inspectedDay === currentAge && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                  عمر اليوم الفعلي
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-400">
                المستهدف:{' '}
                <strong className="text-amber-300 font-mono font-bold">
                  {inspectedTargetWeight} غرام
                </strong>
              </span>
              <span className="text-slate-400">
                الفعلي:{' '}
                {inspectedActual ? (
                  <strong className="text-emerald-400 font-mono font-bold">
                    {inspectedActual.weight} غرام
                  </strong>
                ) : (
                  <span className="text-slate-500 italic">لم يُسجل بعد</span>
                )}
              </span>
              {inspectedDiff !== undefined && (
                <span
                  className={`font-mono font-bold px-1.5 py-0.2 rounded text-[11px] ${
                    inspectedDiff >= 0
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : 'bg-rose-950 text-rose-300 border border-rose-800'
                  }`}
                >
                  {inspectedDiff >= 0 ? `+${inspectedDiff} غ` : `${inspectedDiff} غ`} (
                  {inspectedDiffPercent?.toFixed(1)}%)
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <div className="flex items-center gap-1.5 text-slate-300">
              <span className="text-slate-400">الزيادة اليومية المتوقعة (ADG):</span>
              <strong className="text-white font-mono">
                {getBreedExpectedADG(selectedBreed, inspectedDay)} غرام / يوم
              </strong>
            </div>

            <div className="flex items-center gap-1.5 text-slate-300">
              <span className="text-slate-400">النطاق الطبيعي المقبول:</span>
              <span className="font-mono text-slate-300">
                {Math.round(inspectedTargetWeight * 0.95)} -{' '}
                {Math.round(inspectedTargetWeight * 1.05)} غرام
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-300">
              <span className="text-slate-400">مرحلة العلف الموصى بها:</span>
              <span className="text-emerald-400 font-bold truncate">
                {inspectedDay <= 12
                  ? 'بادي 23% بروتين'
                  : inspectedDay <= 25
                  ? 'نامي 21% بروتين'
                  : 'ناهي 19% بروتين'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 📅 WEEKLY MILESTONES & TARGET REALIZATION TABLE */}
      {/* ============================================================ */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span>جدول المحطات الأسبوعية القياسية لسلالة {selectedBreed} (Weekly Milestones)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              مقارنة الإنجاز الفعلي مقابل الأهداف المحددة في كتالوج السلالة عند نهاية كل أسبوع
            </p>
          </div>
          <span className="text-xs text-slate-400">
            أهداف رسمية معتمدة لسلالة {selectedBreed}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3 font-medium">المحطة الأسبوعية</th>
                <th className="py-2.5 px-3 font-medium">العمر</th>
                <th className="py-2.5 px-3 font-medium">الوزن المستهدف (الكتالوج)</th>
                <th className="py-2.5 px-3 font-medium">الوزن الفعلي لقطيعك</th>
                <th className="py-2.5 px-3 font-medium">نسبة تحقيق الهدف</th>
                <th className="py-2.5 px-3 font-medium">الحالة والتقييم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {weeklyMilestones.map((m) => {
                const actual = actualDataByDay.get(m.ageDays);
                const hasReachedAge = currentAge >= m.ageDays;
                const ratio = actual ? (actual.weight / m.targetWeightGrams) * 100 : undefined;
                const diff = actual ? actual.weight - m.targetWeightGrams : undefined;

                return (
                  <tr
                    key={m.weekNumber}
                    className={`hover:bg-slate-800/40 transition ${
                      m.ageDays <= currentAge && currentAge < m.ageDays + 7 ? 'bg-slate-800/30' : ''
                    }`}
                  >
                    <td className="py-3 px-3">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center font-mono text-[11px] text-emerald-400">
                          {m.weekNumber}
                        </span>
                        <span>{m.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5">{m.description}</span>
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-300">
                      يوم {m.ageDays}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-amber-300 text-sm">
                      {m.targetWeightGrams} غ
                    </td>

                    <td className="py-3 px-3">
                      {actual ? (
                        <div className="flex items-center gap-1.5">
                          <strong className="text-emerald-400 font-mono text-sm font-bold">
                            {actual.weight} غ
                          </strong>
                          {diff !== undefined && (
                            <span
                              className={`text-[10px] font-mono px-1 py-0.2 rounded ${
                                diff >= 0
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : 'bg-rose-950 text-rose-300'
                              }`}
                            >
                              {diff >= 0 ? `+${diff}` : diff} غ
                            </span>
                          )}
                        </div>
                      ) : hasReachedAge ? (
                        <span className="text-slate-500 italic">لم يؤخذ وزن في هذا اليوم</span>
                      ) : (
                        <span className="text-slate-600 font-mono">قادم (عمر لم يصله القطيع)</span>
                      )}
                    </td>

                    <td className="py-3 px-3 font-mono">
                      {ratio !== undefined ? (
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-bold ${
                              ratio >= 100 ? 'text-emerald-400' : ratio >= 95 ? 'text-amber-400' : 'text-rose-400'
                            }`}
                          >
                            {ratio.toFixed(1)}%
                          </span>
                          <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden hidden sm:block">
                            <div
                              style={{ width: `${Math.min(100, ratio)}%` }}
                              className={`h-full ${ratio >= 100 ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      {ratio !== undefined ? (
                        ratio >= 102 ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] font-bold">
                            متفوق على الكتالوج 🚀
                          </span>
                        ) : ratio >= 97 ? (
                          <span className="px-2 py-0.5 rounded-full bg-teal-950 text-teal-300 border border-teal-800 text-[11px] font-bold">
                            مثالي ومطابق 🎯
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-[11px] font-bold">
                            يحتاج دعم تحويل ⚠️
                          </span>
                        )
                      ) : hasReachedAge ? (
                        <span className="text-[11px] text-slate-500">سجل عينة اليوم</span>
                      ) : (
                        <span className="text-[11px] text-slate-600">هدف مستقبلي</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 🧬 BREED PROFILE & MANAGEMENT RECOMMENDATIONS */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Breed Profile Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xl">🧬</span>
                <h3 className="font-bold text-white text-base">
                  دليل وخصائص {breedProfile.nameArabic}
                </h3>
              </div>
              <p className="text-xs text-slate-400">
                بلد المنشأ: {breedProfile.origin} | كود السلالة: {breedProfile.nameEnglish}
              </p>
            </div>
            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${breedProfile.badgeColor}`}>
              {selectedBreed}
            </span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-2xl border border-slate-800">
            {breedProfile.description}
          </p>

          <div className="space-y-2">
            <span className="text-xs font-bold text-white block">
              ⭐ أهم الميزات الوراثية لسلالة {selectedBreed}:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {breedProfile.traits.map((t, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80 text-slate-300"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="text-[11px]">{t}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs">
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block mb-0.5">معامل التحويل المستهدف</span>
              <strong className="text-emerald-400 font-mono font-bold text-sm">
                {breedProfile.targetFCR}
              </strong>
            </div>
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block mb-0.5">وزن عمر 35 يوماً</span>
              <strong className="text-amber-300 font-mono font-bold text-sm">
                {(breedProfile.target35DayWeight / 1000).toFixed(2)} كغم
              </strong>
            </div>
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 block mb-0.5">وزن عمر 42 يوماً</span>
              <strong className="text-cyan-300 font-mono font-bold text-sm">
                {(breedProfile.target42DayWeight / 1000).toFixed(2)} كغم
              </strong>
            </div>
          </div>
        </div>

        {/* Management Recommendations for this Breed */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-white text-base">
                نصائح إدارة حقلية خاصة لسلالة {selectedBreed}
              </h3>
            </div>

            <p className="text-xs text-slate-400">
              لتحقيق أقصى استفادة وراثية من كتالوج {selectedBreed} وتفادي المشاكل الفسيولوجية:
            </p>

            <div className="space-y-2.5">
              {breedProfile.managementTips.map((tip, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-200"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <p className="text-[11px] leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Advice Based on Current Variance */}
          <div
            className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
              weightVariancePercent >= 0
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200'
                : 'bg-amber-950/40 border-amber-500/30 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold text-[11px]">
              <Info className="w-4 h-4 shrink-0" />
              <span>توصية مباشرة لوضع قطيعك اليوم (عمر {currentAge} يوماً):</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              {!hasActualWeight
                ? `الوجبة جديدة ولم يُسجل لها وزن فعلي بعد. سجّل أول عينة أوزان أو سجل يومي لبدء مقارنة الأداء الفعلي بكتالوج ${selectedBreed}.`
                : weightVariancePercent >= 3
                ? `القطيع يحقق نمواً استثنائياً يتفوق على كتالوج ${selectedBreed}. حافظ على ساعات الإظلام (4 ساعات) لتفادي إجهاد القلب وضمان تماسك الهيكل العظمي مع زيادة الوزن السريعة.`
                : weightVariancePercent >= -3
                ? `الأوزان ممتازة وتتطابق بدقة مع معيار ${selectedBreed}. استمر في برنامج التغذية المعتاد مع تفريغ المعالف نصف ساعة يومياً لحث الطيور على استهلاك المسحوق الناعم.`
                : `هناك تراجع بسيط عن معيار ${selectedBreed}. نوصي بفحص حرارة مياه الشرب، والتأكد من عدم وجود كوكسيديا أو تكتل في النشارة، وإضافة أحماض عضوية أو منشط هضم في الماء لتعزيز التحويل.`}
            </p>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 📋 SAVED WEIGHINGS HISTORY */}
      {/* ============================================================ */}
      {weights.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              <span>سجل عينات الأوزان الميدانية المحفوظة ({weights.length} عينة)</span>
            </h3>
            <span className="text-xs text-slate-400">مقسمة حسب عمر الطائر</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {weights
              .slice()
              .reverse()
              .map((w) => {
                const targetW = getBreedTargetWeight(selectedBreed, w.ageDays);
                const diff = w.averageWeightGrams - targetW;
                return (
                  <div
                    key={w.id}
                    className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 hover:border-slate-700 transition"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                        عمر {w.ageDays} يوم
                      </span>
                      <span className="text-slate-400 font-mono text-[11px]">{w.date}</span>
                    </div>

                    <div className="flex items-baseline justify-between">
                      <div className="text-2xl font-black text-white font-mono">
                        {w.averageWeightGrams} <span className="text-xs font-normal">غ</span>
                      </div>
                      <span
                        className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                          diff >= 0 ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'
                        }`}
                      >
                        {diff >= 0 ? `+${diff}` : diff} غ عن الكتالوج
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-800/80 text-slate-400">
                      <div>
                        الطيور الموزونة: <strong className="text-slate-200">{w.birdsWeighedCount}</strong>
                      </div>
                      <div>
                        معامل التباين CV:{' '}
                        <strong className="text-cyan-300">{w.uniformityPercent}%</strong>
                      </div>
                    </div>

                    {w.notes && (
                      <p className="text-[11px] text-slate-400 bg-slate-900 p-2 rounded-xl truncate">
                        {w.notes}
                      </p>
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
