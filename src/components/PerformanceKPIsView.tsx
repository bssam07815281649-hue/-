import React from 'react';
import { Batch, DailyRecord, ExpenseRecord } from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import {
  TrendingUp,
  Activity,
  Award,
  Wheat,
  Droplets,
  DollarSign,
  HelpCircle,
  CheckCircle2
} from 'lucide-react';

interface PerformanceKPIsViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  onShowWhyModal: (title: string, reason: string) => void;
}

export const PerformanceKPIsView: React.FC<PerformanceKPIsViewProps> = ({
  batch,
  records,
  expenses,
  onShowWhyModal,
}) => {
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const standard = getStandardForAge(currentAge);
  const avgWeight = lastRecord ? lastRecord.averageWeightGrams : (batch.initialWeightGrams || 42);

  const totalMortality = lastRecord ? lastRecord.calculated.cumulativeMortality : 0;
  const mortalityPercent = batch.initialChicksCount > 0 ? (totalMortality / batch.initialChicksCount) * 100 : 0;
  const livabilityPercent = records.length > 0 ? 100 - mortalityPercent : 0;

  const totalFeedKg = records.reduce((s, r) => s + r.feedIntakeKg, 0);
  const totalLiveKg = (currentBirds * avgWeight) / 1000;

  const cumulativeFcr = totalLiveKg > 0 && totalFeedKg > 0 ? totalFeedKg / totalLiveKg : 0;
  const adgGrams =
    lastRecord && currentAge > 1
      ? Math.round((avgWeight - (batch.initialWeightGrams || 42)) / (currentAge - 1))
      : 0;

  // EPEF = (Livability % * Average Weight kg) / (Age * FCR) * 100
  const epef =
    cumulativeFcr > 0
      ? Math.round(
          ((livabilityPercent * (avgWeight / 1000)) / (Math.max(1, currentAge) * cumulativeFcr)) * 100
        )
      : 0;

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>📈 مؤشرات الأداء والتحويل الغذائي (KPIs & Efficiency)</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              Performance Analytics
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            تقييم فني وإحصائي متقدم لكفاءة تحويل العلف إلى لحم، ومقارنة النمو اليومي بالمعايير العالمية.
          </p>
        </div>

        <button
          onClick={() =>
            onShowWhyModal(
              'كيف تؤثر زيادة معدل التحويل FCR بمقدار 0.05 على أرباح الحقل؟',
              'في حقل يربي 10,000 طير بوزن 2.2 كغم، يعني استهلاك حوالي 33 طن علف. إذا تحسن FCR من 1.55 إلى 1.50، يتم توفير 1.1 طن علف (1100 كغم). بقيمة العلف الحالية (حوالي 750,000 إلى 800,000 دينار للطن)، هذا التغير البسيط يوفر أكثر من 850,000 دينار نقداً كأرباح صافية في وجبة واحدة!'
            )
          }
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 transition"
        >
          <HelpCircle className="w-4 h-4 text-amber-400" />
          <span>أهمية FCR في الأرباح الصافية</span>
        </button>
      </div>

      {/* Main KPI Matrix */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-xs text-slate-400 block">معامل التحويل التراكمي (FCR)</span>
          <div className="text-3xl font-black text-emerald-400 font-mono">
            {cumulativeFcr.toFixed(2)}
          </div>
          <span className="text-[11px] text-slate-400 block">
            {records.length === 0 ? 'بانتظار تسجيل البيانات' : `العمر المسجل: ${currentAge} يوماً`}
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-xs text-slate-400 block">متوسط الزيادة اليومية (ADG)</span>
          <div className="text-3xl font-black text-amber-300 font-mono">
            {adgGrams} <span className="text-xs font-normal">غ/يوم</span>
          </div>
          <span className="text-[11px] text-emerald-400 block font-semibold">
            {records.length === 0 ? 'بانتظار تسجيل البيانات' : `دليل سلالة ${batch.breed}`}
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-xs text-slate-400 block">نسبة البقاء (Livability)</span>
          <div className="text-3xl font-black text-white font-mono">
            {livabilityPercent.toFixed(1)}%
          </div>
          <span className="text-[11px] text-slate-400 block">
            الهلاك الكلي: {mortalityPercent.toFixed(2)}%
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
          <span className="text-xs text-slate-400 block">مؤشر الكفاءة الأوروبي (EPEF)</span>
          <div className="text-3xl font-black text-indigo-400 font-mono">{epef}</div>
          <span className="text-[11px] text-emerald-400 block font-bold">
            {records.length === 0
              ? 'بانتظار تسجيل البيانات'
              : epef >= 350
              ? 'تصنيف ممتاز جداً 🏆'
              : epef > 0
              ? 'تصنيف جيد'
              : 'قيد الحساب'}
          </span>
        </div>
      </div>

      {/* Benchmark comparison details */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-slate-800 pb-3">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span>مقارنة مؤشرات الوجبة الفعلية مقابل دليل سلالة {batch.breed} القياسي</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">متوسط الوزن الفعلي:</span>
              <strong className="text-emerald-400 font-mono text-sm">
                {lastRecord ? `${avgWeight} غرام` : '0 غرام'}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">الوزن القياسي المطلوب:</span>
              <span className="font-mono text-slate-300">{standard.targetWeightGrams} غرام</span>
            </div>
            <div className="text-[11px] text-emerald-400 font-bold pt-1 border-t border-slate-800">
              {lastRecord
                ? `فارق الوزن عن القياسي: ${avgWeight - standard.targetWeightGrams >= 0 ? '+' : ''}${
                    avgWeight - standard.targetWeightGrams
                  } غرام`
                : 'لم يُسجل وزن فعلي بعد'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">العلف اليومي للطير:</span>
              <strong className="text-amber-300 font-mono text-sm">
                {Math.round(lastRecord?.calculated.feedPerBirdGrams || 0)} غرام
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">العلف القياسي المطلوب:</span>
              <span className="font-mono text-slate-300">{standard.dailyFeedGrams} غرام</span>
            </div>
            <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
              {lastRecord ? 'استهلاك مسجل في السجل اليومي' : 'لم يُسجل استهلاك علف بعد'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">شرب الماء اليومي للطير:</span>
              <strong className="text-blue-300 font-mono text-sm">
                {Math.round(lastRecord?.calculated.waterPerBirdMl || 0)} مل
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">نسبة ماء : علف:</span>
              <span className="font-mono text-white">
                {lastRecord ? lastRecord.calculated.waterToFeedRatio.toFixed(2) : '0.00'}:1
              </span>
            </div>
            <div className="text-[11px] text-emerald-400 font-bold pt-1 border-t border-slate-800">
              {lastRecord ? 'نسبة مسجلة لهذا اليوم' : 'لم يُسجل استهلاك ماء بعد'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
