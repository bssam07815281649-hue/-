import React, { useState } from 'react';
import { Batch, DailyRecord, DailyTask, BreedType } from '../types/poultry';
import { generateUniqueBatchId } from '../lib/storage';
import { NumberInput } from './NumberInput';
import {
  Zap,
  Sun,
  Moon,
  HelpCircle,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  X,
  Thermometer,
  Droplets,
  Wheat,
  Skull
} from 'lucide-react';

// 1. Quick Log Modal (⚡ تسجيل سريع خلال دقيقة واحدة)
interface QuickLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: Batch;
  lastRecord: DailyRecord | undefined;
  onSaveQuickRecord: (record: DailyRecord) => void;
}

const QuickLogModalContent: React.FC<Omit<QuickLogModalProps, 'isOpen'>> = ({
  onClose,
  batch,
  lastRecord,
  onSaveQuickRecord,
}) => {
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const [isNewDayMode, setIsNewDayMode] = useState<boolean>(false);
  const targetAge = isNewDayMode ? currentAge + 1 : currentAge;

  const startBirds = isNewDayMode
    ? (lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount)
    : (lastRecord ? lastRecord.startBirdsCount : batch.initialChicksCount);

  const [mortality, setMortality] = useState<number>(!isNewDayMode && lastRecord ? lastRecord.mortalityCount : 0);
  const [feedKg, setFeedKg] = useState<number>(!isNewDayMode && lastRecord ? lastRecord.feedIntakeKg : 0);
  const [waterLiters, setWaterLiters] = useState<number>(!isNewDayMode && lastRecord ? lastRecord.waterIntakeLiters : 0);
  const [temp, setTemp] = useState<number>(!isNewDayMode && lastRecord ? lastRecord.temperatureMax : (targetAge <= 3 ? 32 : 24));
  const [humidity, setHumidity] = useState<number>(!isNewDayMode && lastRecord ? lastRecord.humidityPercent : 60);
  const [hasIssue, setHasIssue] = useState<boolean>(!isNewDayMode && lastRecord ? lastRecord.hasIssue : false);
  const [notes, setNotes] = useState<string>(!isNewDayMode && lastRecord ? lastRecord.notes : '');

  const endBirds = Math.max(0, startBirds - mortality);
  const dailyMortRate = startBirds > 0 ? (mortality / startBirds) * 100 : 0;
  const prevCumulative = isNewDayMode
    ? (lastRecord ? lastRecord.calculated.cumulativeMortality : 0)
    : (lastRecord ? lastRecord.calculated.cumulativeMortality - (lastRecord.mortalityCount || 0) : 0);
  const cumulativeMortality = prevCumulative + mortality;
  const cumulativeMortRate = batch.initialChicksCount > 0 ? (cumulativeMortality / batch.initialChicksCount) * 100 : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const avgWeight = lastRecord ? lastRecord.averageWeightGrams : (batch.initialWeightGrams || 42);
    const newRecord: DailyRecord = {
      id: (!isNewDayMode && lastRecord) ? lastRecord.id : `REC-${batch.id}-${targetAge}`,
      batchId: batch.id,
      date: (!isNewDayMode && lastRecord) ? lastRecord.date : new Date().toISOString().split('T')[0],
      ageDays: targetAge,
      startBirdsCount: startBirds,
      mortalityCount: mortality,
      cullsCount: (!isNewDayMode && lastRecord) ? lastRecord.cullsCount : 0,
      endBirdsCount: endBirds,
      feedIntakeKg: feedKg,
      waterIntakeLiters: waterLiters,
      averageWeightGrams: avgWeight,
      temperatureMin: Math.floor(temp),
      temperatureMax: Math.ceil(temp),
      humidityPercent: humidity,
      ventilationLevel: 'انتقالي',
      lightingHours: targetAge <= 3 ? 24 : 20,
      symptoms: hasIssue ? notes : '',
      medicationsGiven: (!isNewDayMode && lastRecord) ? lastRecord.medicationsGiven : '',
      vaccinesGiven: (!isNewDayMode && lastRecord) ? lastRecord.vaccinesGiven : '',
      supplementsGiven: (!isNewDayMode && lastRecord) ? lastRecord.supplementsGiven : '',
      litterCondition: 'dry',
      notes,
      hasIssue,
      calculated: {
        dailyMortalityRate: dailyMortRate,
        cumulativeMortality,
        cumulativeMortalityRate: cumulativeMortRate,
        feedPerBirdGrams: endBirds > 0 ? (feedKg * 1000) / endBirds : 0,
        waterPerBirdMl: endBirds > 0 ? (waterLiters * 1000) / endBirds : 0,
        waterToFeedRatio: feedKg > 0 ? waterLiters / feedKg : 0,
        adgGrams: targetAge > 1 ? Math.round((avgWeight - (batch.initialWeightGrams || 42)) / (targetAge - 1)) : 0,
        fcrEstimated: endBirds > 0 && avgWeight > 0 && feedKg > 0 ? Number((feedKg / ((endBirds * avgWeight) / 1000)).toFixed(2)) : 0,
      },
    };
    onSaveQuickRecord(newRecord);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400 fill-current" />
            <h3 className="font-bold text-base text-white">تسجيل سريع (أقل من دقيقة)</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        {/* Day Selector: Same Day vs New Day */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => {
              setIsNewDayMode(false);
              if (lastRecord) {
                setMortality(lastRecord.mortalityCount);
                setFeedKg(lastRecord.feedIntakeKg);
                setWaterLiters(lastRecord.waterIntakeLiters);
              }
            }}
            className={`py-2 rounded-lg font-bold transition ${
              !isNewDayMode
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            اليوم الحالي (يوم {currentAge})
          </button>
          <button
            type="button"
            onClick={() => {
              setIsNewDayMode(true);
              setMortality(0);
            }}
            className={`py-2 rounded-lg font-bold transition ${
              isNewDayMode
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            بدء يوم جديد (يوم {currentAge + 1})
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
            <span>عمر التسجيل: <strong className="text-emerald-400 font-mono text-sm">{targetAge} يوم</strong></span>
            <span>عدد البداية: <strong className="text-white font-mono">{startBirds.toLocaleString()}</strong></span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-red-400 font-bold block mb-1">هلاكات اليوم ☠️</label>
              <NumberInput
                min="0"
                required
                value={mortality}
                onChange={(e) => setMortality(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-red-800/80 rounded-xl px-3 py-2 text-red-300 font-bold font-mono text-sm"
              />
            </div>

            <div>
              <label className="text-slate-300 block mb-1">العلف المستهلك (كغم) 🌾</label>
              <NumberInput
                min="0"
                required
                value={feedKg}
                onChange={(e) => setFeedKg(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="text-slate-300 block mb-1">الماء المستهلك (لتر) 💧</label>
              <NumberInput
                min="0"
                required
                value={waterLiters}
                onChange={(e) => setWaterLiters(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="text-slate-300 block mb-1">درجة الحرارة (°م) 🌡️</label>
              <NumberInput
                step="0.5"
                required
                value={temp}
                onChange={(e) => setTemp(parseFloat(e.target.value) || 20)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="hasIssueQuick"
              checked={hasIssue}
              onChange={(e) => setHasIssue(e.target.checked)}
              className="rounded bg-slate-950 border-slate-700 text-amber-500"
            />
            <label htmlFor="hasIssueQuick" className="text-slate-300 font-semibold cursor-pointer">
              هل لاحظت أي مشكلة أو عرض غير طبيعي اليوم؟
            </label>
          </div>

          {hasIssue && (
            <div>
              <label className="text-slate-400 block mb-1">وصف العرض أو المشكلة:</label>
              <input
                type="text"
                placeholder="مثال: إسهال برتقالي، خمول خفيف..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-slate-950 border border-amber-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">
              إلغاء
            </button>
            <button type="submit" className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold shadow-lg">
              حفظ السريع
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  isOpen,
  onClose,
  batch,
  lastRecord,
  onSaveQuickRecord,
}) => {
  if (!isOpen) return null;
  return (
    <QuickLogModalContent
      key={`${batch.id}-${lastRecord?.id || 'empty'}`}
      onClose={onClose}
      batch={batch}
      lastRecord={lastRecord}
      onSaveQuickRecord={onSaveQuickRecord}
    />
  );
};

// 2. Morning Report Modal (🌅 تقرير الصباح)
interface MorningReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: Batch;
  lastRecord: DailyRecord | undefined;
  tasks: DailyTask[];
  onToggleTask: (id: string) => void;
}

export const MorningReportModal: React.FC<MorningReportModalProps> = ({
  isOpen,
  onClose,
  batch,
  lastRecord,
  tasks,
  onToggleTask,
}) => {
  if (!isOpen) return null;

  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-base text-white">🌅 تقرير الصباح ومتابعات اليوم</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1.5 leading-relaxed">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">الوجبة:</span>
            <strong className="text-white font-mono">{batch.name} ({batch.id})</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">عمر القطيع اليوم:</span>
            <strong className="text-emerald-400 font-mono text-sm">{currentAge} يوم ({currentBirds.toLocaleString()} طير)</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">هلاكات الأمس المسجلة:</span>
            <strong className="text-red-400 font-mono">{lastRecord?.mortalityCount ?? 0} طيور</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">الحرارة والرطوبة الحالية:</span>
            <span className="text-slate-200 font-mono">{lastRecord?.temperatureMin || 23}°م ({lastRecord?.humidityPercent || 60}%)</span>
          </div>
        </div>

        {/* Suggested Morning Checklist */}
        <div className="space-y-2">
          <span className="text-xs font-bold text-white block">✅ مهام الجولة الصباحية المقترحة:</span>
          {tasks.map((t) => (
            <div
              key={t.id}
              onClick={() => onToggleTask(t.id)}
              className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center gap-2.5 cursor-pointer text-xs"
            >
              <input
                type="checkbox"
                checked={t.completed}
                readOnly
                className="rounded text-emerald-600 bg-slate-900 border-slate-700"
              />
              <span className={t.completed ? 'line-through text-slate-500' : 'text-slate-200'}>
                {t.title}
              </span>
            </div>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-800/40 text-xs text-amber-200">
          💡 <strong>نصيحة الصباح:</strong> افحص حلمات النبل للتأكد من سهولة تدفق الماء وتفريغ خطوط الشرب لمنح الطيور ماءً بارداً ينشط الحيوية.
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-800">
          <button onClick={onClose} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs">
            إغلاق ومتابعة العمل
          </button>
        </div>
      </div>
    </div>
  );
};

// 3. Evening Close Day Wizard (🌙 إغلاق اليوم)
interface EveningCloseModalProps {
  isOpen: boolean;
  onClose: () => void;
  batch: Batch;
  lastRecord: DailyRecord | undefined;
}

export const EveningCloseModal: React.FC<EveningCloseModalProps> = ({
  isOpen,
  onClose,
  batch,
  lastRecord,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Moon className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-base text-white">🌙 تدقيق وإغلاق اليوم</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          هل تريد التأكد من حفظ جميع هلاكات اليوم واستهلاك العلف والماء وملاحظات المربي؟
        </p>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">عمر اليوم:</span>
            <strong className="text-white font-mono">{lastRecord?.ageDays ?? (batch.arrivalAgeDays || 1)} يوماً</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">هلاكات مسجلة اليوم:</span>
            <strong className="text-red-400 font-mono">{lastRecord?.mortalityCount ?? 0} طيور</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">استهلاك العلف:</span>
            <strong className="text-amber-300 font-mono">{lastRecord?.feedIntakeKg ?? 0} كغم</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">شرب الماء:</span>
            <strong className="text-blue-300 font-mono">{lastRecord?.waterIntakeLiters ?? 0} لتر</strong>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs">
            إلغاء
          </button>
          <button
            onClick={() => {
              alert('تم إغلاق اليوم وتدقيق السجلات بنجاح! طابت ليلتك.');
              onClose();
            }}
            className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg"
          >
            تأكيد إغلاق اليوم
          </button>
        </div>
      </div>
    </div>
  );
};

// 4. "❓ علمني لماذا" (Why?) Modal
interface WhyModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  reason: string;
}

export const WhyModal: React.FC<WhyModalProps> = ({
  isOpen,
  onClose,
  title,
  reason,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-amber-700/80 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4 animate-scale-up">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-base">
            <HelpCircle className="w-5 h-5" />
            <span>❓ علمني لماذا (Why Rationale)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="space-y-2">
          <h4 className="font-bold text-white text-sm">{title}</h4>
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed font-sans whitespace-pre-wrap">
            {reason}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
          >
            فهمت، شكراً
          </button>
        </div>
      </div>
    </div>
  );
};

// 5. New Batch / Fresh Start Modal (➕ إضافة وجبة أو بدء من جديد)
interface NewBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingBatches: Batch[];
  onSaveBatch: (batch: Batch, startFreshClean: boolean) => void;
}

const NewBatchModalContent: React.FC<Omit<NewBatchModalProps, 'isOpen'>> = ({
  onClose,
  existingBatches,
  onSaveBatch,
}) => {
  const autoBatchId = generateUniqueBatchId(existingBatches);

  const [mode, setMode] = useState<'keep_archive' | 'clean_slate'>('keep_archive');
  const [name, setName] = useState<string>(`وجبة ${new Date().toLocaleDateString('ar-IQ', { month: 'long', year: 'numeric' })}`);
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [initialChicks, setInitialChicks] = useState<number>(3000);
  const [breed, setBreed] = useState<BreedType>('Ross 308');
  const [hatcherySource, setHatcherySource] = useState<string>('مفقس دجلة المركزي');
  const [initialWeight, setInitialWeight] = useState<number>(42);
  const [houseId, setHouseId] = useState<string>('قاعة رقم 1 (نظام مغلق)');
  const [houseArea, setHouseArea] = useState<number>(800);
  const [rearingType] = useState<'floor' | 'cages'>('floor');
  const [beddingType] = useState<string>('نشارة خشب بيضاء معقمة');
  const [feedBrand, setFeedBrand] = useState<string>('علف بادي محبب 23%');
  const [waterSource] = useState<string>('بئر ارتدوازي مع محطة RO');
  const [notes, setNotes] = useState<string>('استقبال صيصان بعمر يوم واحد بحالة جيدة ونشاط طبيعي');

  // Health & Prevention setup questions
  const [hasHatcheryVaccines, setHasHatcheryVaccines] = useState<'yes' | 'no' | 'unknown'>('yes');
  const [hatcheryVacDetails, setHatcheryVacDetails] = useState<string>('ماريك (Marek HVT) + آي بي سبراي (IB Spray)');
  const [coccidiosisMethod, setCoccidiosisMethod] = useState<'feed_medicated' | 'vaccine' | 'other' | 'unknown'>('feed_medicated');
  const [coccidiostatName, setCoccidiostatName] = useState<string>('علف محتوي على ديكلازوريل (Diclazuril 0.5%)');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'clean_slate' && existingBatches.length > 0) {
      const ok = window.confirm('تنبيه: هذا الخيار سيمسح جميع الوجبات السابقة وسجلاتها نهائياً! إذا أردت حفظ الوجبات السابقة والبدء بسجلات مصفرة للوجبة الجديدة اختر الخيار الأول. هل تريد المتابعة بالمسح؟');
      if (!ok) return;
    }

    const newBatch: Batch = {
      id: autoBatchId,
      name: name.trim() || autoBatchId,
      startDate,
      initialChicksCount: initialChicks,
      breed,
      hatcherySource,
      arrivalAgeDays: 1,
      initialWeightGrams: initialWeight,
      houseId,
      houseAreaM2: houseArea,
      rearingType,
      beddingType,
      feedBrand,
      waterSource,
      lightingProgram: '24 ساعة أول 3 أيام، ثم 20 ساعة إضاءة و4 عتمة متواصلة',
      ventilationSystem: 'تهوية انتقالية مع مراوح 140 سم وخلايا تبريد',
      notes,
      status: 'active',
      createdAt: new Date().toISOString(),
      hasHatcheryVaccines,
      hatcheryVaccinesGiven: hasHatcheryVaccines === 'yes' ? [
        { name: hatcheryVacDetails || 'ماريك + آي بي', ageDays: 1, route: 'مفرخ (سبراي / حقن)' }
      ] : [],
      coccidiosisControlMethod: coccidiosisMethod,
      coccidiostatProduct: coccidiosisMethod === 'feed_medicated' ? {
        productName: coccidiostatName,
        activeIngredient: 'مضاد كوكسيديا علفي',
        concentration: 'حسب تركيبة المصنع',
      } : undefined,
    };

    onSaveBatch(newBatch, mode === 'clean_slate');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-emerald-600/80 rounded-3xl w-full max-w-2xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto animate-scale-up">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              🐔
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white">إضافة وجبة جديدة وتفعيلها</h3>
              <p className="text-[11px] text-slate-400">معرف الوجبة الدائم: <strong className="text-emerald-400 font-mono">{autoBatchId}</strong></p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">✕</button>
        </div>

        {/* Choice: Keep Old vs Clean Slate */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1 rounded-2xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => setMode('keep_archive')}
            className={`p-3 rounded-xl text-right transition flex items-start gap-2.5 ${
              mode === 'keep_archive'
                ? 'bg-emerald-950/80 border border-emerald-500 text-emerald-200 shadow-md'
                : 'bg-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <PlusCircle className={`w-5 h-5 shrink-0 mt-0.5 ${mode === 'keep_archive' ? 'text-emerald-400' : 'text-slate-500'}`} />
            <div>
              <strong className="block text-xs font-bold text-white mb-0.5">➕ وجبة جديدة بسجلات مصفرة (مع حفظ الوجبات السابقة)</strong>
              <span className="text-[11px] text-slate-300 block">
                تبدأ الوجبة الجديدة بسجلات فارغة ومصفرة تماماً، مع حفظ جميع الوجبات السابقة في الأرشيف دون أي حذف.
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('clean_slate')}
            className={`p-3 rounded-xl text-right transition flex items-start gap-2.5 ${
              mode === 'clean_slate'
                ? 'bg-amber-950/80 border border-amber-500 text-amber-200 shadow-md'
                : 'bg-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${mode === 'clean_slate' ? 'text-amber-400' : 'text-slate-500'}`} />
            <div>
              <strong className="block text-xs font-bold text-white mb-0.5">🧹 مسح جميع الوجبات السابقة والبدء من الصفر</strong>
              <span className="text-[11px] text-slate-300 block">
                يحذف الوجبات السابقة بالكامل (يُستخدم فقط لمسح البيانات التجريبية القديمة).
              </span>
            </div>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">اسم الوجبة</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-semibold"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">تاريخ إدخال الصيصان (تاريخ البدء)</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">عدد الصيصان عند الاستقبال</label>
              <NumberInput
                min="50"
                required
                value={initialChicks}
                onChange={(e) => setInitialChicks(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">سلالة الدجاج (Breed)</label>
              <select
                value={breed}
                onChange={(e) => setBreed(e.target.value as BreedType)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="Ross 308">روز 308 (Ross 308)</option>
                <option value="Cobb 500">كب 500 (Cobb 500)</option>
                <option value="Hubbard">هابرد (Hubbard)</option>
                <option value="Arbor Acres">أربور إيكرز (Arbor Acres)</option>
                <option value="سلالة محلية / أخرى">سلالة محلية / أخرى</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">متوسط وزن الاستلام (غرام)</label>
              <NumberInput
                value={initialWeight}
                onChange={(e) => setInitialWeight(parseInt(e.target.value) || 40)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">مصدر الصيصان / المفقس</label>
              <input
                type="text"
                value={hatcherySource}
                onChange={(e) => setHatcherySource(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">الحظيرة / القاعة</label>
              <input
                type="text"
                value={houseId}
                onChange={(e) => setHouseId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">مساحة الحظيرة (م²)</label>
              <NumberInput
                value={houseArea}
                onChange={(e) => setHouseArea(parseInt(e.target.value) || 500)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">نوع وعلامة العلف</label>
              <input
                type="text"
                value={feedBrand}
                onChange={(e) => setFeedBrand(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          {/* Health & Prevention Settings for New Batch */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-base">🩺</span>
              <strong className="text-white text-xs">إعدادات الرعاية الصحية والوقاية للوجبة</strong>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Question 1: Hatchery Vaccines */}
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">هل أعطى المفرخ أي لقاحات عند الفقس؟</label>
                <select
                  value={hasHatcheryVaccines}
                  onChange={(e) => setHasHatcheryVaccines(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
                >
                  <option value="yes">نعم (تم إعطاء لقاحات بالمفرخ)</option>
                  <option value="no">لا (لم يُعطَ أي لقاح)</option>
                  <option value="unknown">غير معروف / يحتاج تأكيد</option>
                </select>
                {hasHatcheryVaccines === 'yes' && (
                  <input
                    type="text"
                    value={hatcheryVacDetails}
                    onChange={(e) => setHatcheryVacDetails(e.target.value)}
                    placeholder="أسماء اللقاحات المعطاة بالمفرخ"
                    className="w-full mt-1.5 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1 text-white text-[11px]"
                  />
                )}
              </div>

              {/* Question 2: Coccidiosis Control Method */}
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">طريقة السيطرة على الكوكسيديا (التربية على الفرشة)</label>
                <select
                  value={coccidiosisMethod}
                  onChange={(e) => setCoccidiosisMethod(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
                >
                  <option value="feed_medicated">برنامج دوائي في العلف (Coccidiostat)</option>
                  <option value="vaccine">برنامج لقاح كوكسيديا</option>
                  <option value="other">برنامج وقائي بالماء / آخر</option>
                  <option value="unknown">غير محدد حالياً</option>
                </select>
                {coccidiosisMethod === 'feed_medicated' && (
                  <input
                    type="text"
                    value={coccidiostatName}
                    onChange={(e) => setCoccidiostatName(e.target.value)}
                    placeholder="اسم ومادة مضاد الكوكسيديا في العلف"
                    className="w-full mt-1.5 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1 text-white text-[11px]"
                  />
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ملاحظات أولية ومواصفات الاستلام</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <span className="text-[11px] text-slate-400">
              {mode === 'clean_slate' ? '⚠️ سيتم مسح بيانات الوجبة السابقة والبدء من الصفر' : '✅ سيتم الاحتفاظ بكافة الوجبات السابقة في الأرشيف'}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/40"
              >
                {mode === 'clean_slate' ? 'تنظيف والبدء من الصفر' : 'حفظ وتفعيل الوجبة الجديدة'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export const NewBatchModal: React.FC<NewBatchModalProps> = ({
  isOpen,
  onClose,
  existingBatches,
  onSaveBatch,
}) => {
  if (!isOpen) return null;
  return (
    <NewBatchModalContent
      key={`new-batch-${existingBatches.length}`}
      onClose={onClose}
      existingBatches={existingBatches}
      onSaveBatch={onSaveBatch}
    />
  );
};
