import React, { useState } from 'react';
import { Batch, DailyRecord, ExpenseRecord, HealthEvent, FarmSettings } from '../types/poultry';
import { isExpenseForBatch } from '../lib/storage';
import {
  FileText,
  Printer,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Skull,
  Award,
  DollarSign,
  HelpCircle,
  Lightbulb
} from 'lucide-react';

interface FinalReportViewProps {
  batch: Batch;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  healthEvents: HealthEvent[];
  settings: FarmSettings;
  onShowWhyModal: (title: string, reason: string) => void;
}

export const FinalReportView: React.FC<FinalReportViewProps> = ({
  batch,
  records,
  expenses,
  healthEvents,
  settings,
  onShowWhyModal,
}) => {
  const [lessonsLearned, setLessonsLearned] = useState<string>('');
  const [nextBatchImprovements, setNextBatchImprovements] = useState<string>('');

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const totalMortality = lastRecord ? lastRecord.calculated.cumulativeMortality : 0;
  const mortalityPercent = batch.initialChicksCount > 0 ? (totalMortality / batch.initialChicksCount) * 100 : 0;
  const livabilityPercent = records.length > 0 ? 100 - mortalityPercent : 0;
  const avgWeight = lastRecord ? lastRecord.averageWeightGrams : (batch.initialWeightGrams || 42);
  const totalFeedKg = records.reduce((s, r) => s + r.feedIntakeKg, 0);
  const totalWaterLiters = records.reduce((s, r) => s + r.waterIntakeLiters, 0);

  // Financial summary strictly scoped to this batch
  const totalCost = expenses
    .filter((e) => isExpenseForBatch(e, batch.id))
    .reduce((sum, e) => {
      if (e.batchId === 'general' && e.distribution && e.distribution[batch.id]) {
        return sum + (e.totalPrice * e.distribution[batch.id]) / 100;
      }
      return sum + (e.batchId === batch.id ? e.totalPrice : 0);
    }, 0);

  const totalKgLive = (currentBirds * avgWeight) / 1000;
  const finalFcr = totalKgLive > 0 && totalFeedKg > 0 ? totalFeedKg / totalKgLive : 0;
  const costPerBird = currentBirds > 0 ? totalCost / currentBirds : 0;
  const costPerKg = totalKgLive > 0 && totalCost > 0 ? totalCost / totalKgLive : 0;

  // Highest mortality day from real records
  const highestDay = records.length > 0
    ? records.reduce((max, r) => (r.mortalityCount > max.mortalityCount ? r : max), records[0])
    : null;

  const recordedVaccines = [
    ...records.filter((r) => r.vaccinesGiven?.trim()).map((r) => `عمر ${r.ageDays} يوم: ${r.vaccinesGiven}`),
    ...healthEvents
      .filter((he) => he.eventType === 'vaccine')
      .map((he) => `عمر ${he.ageDays} يوم: ${he.title}`),
  ];

  const recordedTreatments = [
    ...records.filter((r) => r.medicationsGiven?.trim()).map((r) => `عمر ${r.ageDays} يوم: ${r.medicationsGiven}`),
    ...healthEvents
      .filter((he) => he.treatmentGiven?.trim())
      .map((he) => `عمر ${he.ageDays} يوم: ${he.treatmentGiven}`),
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>📄 التقرير النهائي الشامل للوجبة</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              {batch.id}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ملخص إنتاجي، بيطري، ومالي شامل لكل أحداث الوجبة من الاستلام حتى التسويق، جاهز للطباعة.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg transition active:scale-95"
        >
          <Printer className="w-4 h-4" />
          <span>طباعة التقرير (Print / PDF)</span>
        </button>
      </div>

      {/* Printable Sheet Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl space-y-8 print:bg-white print:text-black print:border-none print:p-0">
        {/* Farm & Report Header */}
        <div className="border-b-2 border-emerald-600 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">🐔</span>
              <h1 className="text-xl sm:text-2xl font-black text-white print:text-black">
                {settings.farmName}
              </h1>
            </div>
            <p className="text-xs text-slate-400 print:text-slate-600">
              إشراف المربي: {settings.ownerName} | هاتف: {settings.phone} | الموقع: {settings.address}
            </p>
          </div>

          <div className="text-left font-mono text-xs text-slate-300 print:text-slate-700">
            <div>معرف الوجبة: <strong className="text-emerald-400 print:text-black">{batch.id}</strong></div>
            <div>تاريخ الاستقبال: {batch.startDate}</div>
            <div>عمر القطيع: {currentAge} يوماً</div>
          </div>
        </div>

        {/* Section 1: Production Summary */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm text-emerald-400 print:text-emerald-800 flex items-center gap-2 border-b border-slate-800 print:border-slate-300 pb-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>أولاً: مؤشرات الإنتاج والأداء البيولوجي</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">عدد الصيصان بالاستقبال:</span>
              <strong className="text-white print:text-black font-mono text-base">{batch.initialChicksCount.toLocaleString()} صوص</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">العدد الحالي / المباع:</span>
              <strong className="text-emerald-400 print:text-black font-mono text-base">{currentBirds.toLocaleString()} طير</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">إجمالي الهلاكات:</span>
              <strong className="text-red-400 print:text-black font-mono text-base">{totalMortality} ({mortalityPercent.toFixed(2)}%)</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">نسبة البقاء (Livability):</span>
              <strong className="text-emerald-400 print:text-black font-mono text-base">{livabilityPercent.toFixed(2)}%</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">متوسط وزن الطير:</span>
              <strong className="text-white print:text-black font-mono text-base">{avgWeight} غرام</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">إجمالي الوزن الحي المقدر:</span>
              <strong className="text-white print:text-black font-mono text-base">{Math.round(totalKgLive).toLocaleString()} كغم</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">إجمالي العلف المستهلك:</span>
              <strong className="text-amber-300 print:text-black font-mono text-base">{totalFeedKg.toLocaleString()} كغم</strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">معامل التحويل (FCR):</span>
              <strong className="text-emerald-400 print:text-black font-mono text-base">{finalFcr.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        {/* Section 2: Financial Summary */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm text-emerald-400 print:text-emerald-800 flex items-center gap-2 border-b border-slate-800 print:border-slate-300 pb-2">
            <DollarSign className="w-4 h-4" />
            <span>ثانياً: التحليل المالي والتكاليف</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">إجمالي التكاليف المصروفة:</span>
              <strong className="text-emerald-400 print:text-black font-mono text-base">
                {totalCost.toLocaleString()} {settings.currencySymbol}
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">تكلفة إنتاج الطير الحي:</span>
              <strong className="text-white print:text-black font-mono text-base">
                {Math.round(costPerBird).toLocaleString()} {settings.currencySymbol}
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">تكلفة إنتاج 1 كغم لحم:</span>
              <strong className="text-amber-300 print:text-black font-mono text-base">
                {Math.round(costPerKg).toLocaleString()} {settings.currencySymbol}
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-100 border border-slate-800 print:border-slate-300">
              <span className="text-slate-400 print:text-slate-600 block mb-1">إجمالي ماء الشرب المستهلك:</span>
              <strong className="text-blue-300 print:text-black font-mono text-base">
                {totalWaterLiters.toLocaleString()} لتر
              </strong>
            </div>
          </div>
        </div>

        {/* Section 3: Health, Treatments & Critical Events */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm text-emerald-400 print:text-emerald-800 flex items-center gap-2 border-b border-slate-800 print:border-slate-300 pb-2">
            <Award className="w-4 h-4" />
            <span>ثالثاً: السجل الصحي واللقاحات والأحداث البارزة</span>
          </h3>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-50 border border-slate-800 print:border-slate-200">
              <strong className="text-white print:text-black block mb-1">أعلى يوم هلاك مسجل:</strong>
              <span className="text-slate-300 print:text-slate-700">
                {highestDay
                  ? `اليوم ${highestDay.ageDays} (${highestDay.date}) بعدد ${highestDay.mortalityCount} هلاكات`
                  : 'لا توجد سجلات يومية مسجلة لهذه الوجبة بعد.'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-50 border border-slate-800 print:border-slate-200">
              <strong className="text-white print:text-black block mb-1">اللقاحات المنفذة في الوجبة:</strong>
              <span className="text-slate-300 print:text-slate-700">
                {recordedVaccines.length > 0
                  ? recordedVaccines.join(' | ')
                  : 'لا توجد لقاحات مسجلة في سجل هذه الوجبة بعد.'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 print:bg-slate-50 border border-slate-800 print:border-slate-200">
              <strong className="text-white print:text-black block mb-1">الأدوية والمكملات المستخدمة:</strong>
              <span className="text-slate-300 print:text-slate-700">
                {recordedTreatments.length > 0
                  ? recordedTreatments.join(' | ')
                  : 'لا توجد أدوية أو مكملات مسجلة في سجل هذه الوجبة بعد.'}
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Lessons Learned & Next Batch Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-950 print:bg-slate-50 border border-slate-800 print:border-slate-200 space-y-2">
            <h4 className="font-bold text-xs text-amber-300 print:text-amber-800 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4" />
              <span>ما الذي تعلمناه من هذه الوجبة؟</span>
            </h4>
            <textarea
              rows={4}
              value={lessonsLearned}
              onChange={(e) => setLessonsLearned(e.target.value)}
              placeholder="اكتب الدروس والملاحظات الحقلية المستفادة من هذه الوجبة..."
              className="w-full bg-transparent text-xs text-slate-200 print:text-slate-800 leading-relaxed border-none focus:outline-none resize-none font-sans placeholder:text-slate-600"
            />
          </div>

          <div className="p-4 rounded-2xl bg-slate-950 print:bg-slate-50 border border-slate-800 print:border-slate-200 space-y-2">
            <h4 className="font-bold text-xs text-emerald-300 print:text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>ما الذي يجب تغييره في الوجبة القادمة؟</span>
            </h4>
            <textarea
              rows={4}
              value={nextBatchImprovements}
              onChange={(e) => setNextBatchImprovements(e.target.value)}
              placeholder="اكتب التحسينات المطلوبة للاستقبال والتهوية والتغذية في الوجبة القادمة..."
              className="w-full bg-transparent text-xs text-slate-200 print:text-slate-800 leading-relaxed border-none focus:outline-none resize-none font-sans placeholder:text-slate-600"
            />
          </div>
        </div>

        {/* Signature & Seal */}
        <div className="pt-8 border-t border-slate-800 print:border-slate-300 flex items-center justify-between text-xs text-slate-400 print:text-slate-600">
          <div>
            توقيع مدير الحقل: ____________________
          </div>
          <div>
            تاريخ إصدار التقرير: {new Date().toLocaleDateString('ar-IQ')}
          </div>
        </div>
      </div>
    </div>
  );
};
