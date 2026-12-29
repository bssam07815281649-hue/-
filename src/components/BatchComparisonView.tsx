import React from 'react';
import { Batch, DailyRecord, ExpenseRecord } from '../types/poultry';
import { getDailyRecords, getExpenses, isExpenseForBatch } from '../lib/storage';
import { AlertCircle } from 'lucide-react';

interface BatchComparisonViewProps {
  batches: Batch[];
  records: DailyRecord[];
  expenses: ExpenseRecord[];
}

export const BatchComparisonView: React.FC<BatchComparisonViewProps> = ({
  batches,
}) => {
  const batchStats = batches.map((b) => {
    const bRecords = getDailyRecords(b.id);
    const bExpenses = getExpenses(b.id).filter((e) => isExpenseForBatch(e, b.id));
    const lastRec = bRecords.length > 0 ? bRecords[bRecords.length - 1] : undefined;
    const totalFeedKg = bRecords.reduce((s, r) => s + r.feedIntakeKg, 0);
    const totalMortality = lastRec ? lastRec.calculated.cumulativeMortality : 0;
    const mortalityPct =
      b.initialChicksCount > 0 ? (totalMortality / b.initialChicksCount) * 100 : 0;
    const livabilityPct = bRecords.length > 0 ? 100 - mortalityPct : 0;
    const currentBirds = lastRec ? lastRec.endBirdsCount : b.initialChicksCount;
    const avgWeightG = lastRec ? lastRec.averageWeightGrams : 0;
    const totalLiveKg = (currentBirds * avgWeightG) / 1000;
    const fcr = totalLiveKg > 0 && totalFeedKg > 0 ? totalFeedKg / totalLiveKg : 0;
    const totalCost = bExpenses.reduce((sum, e) => {
      if (e.batchId === 'general' && e.distribution && e.distribution[b.id]) {
        return sum + (e.totalPrice * e.distribution[b.id]) / 100;
      }
      return sum + (e.batchId === b.id ? e.totalPrice : 0);
    }, 0);
    const costPerBird = currentBirds > 0 && totalCost > 0 ? totalCost / currentBirds : 0;
    const ageDays = lastRec ? lastRec.ageDays : (b.arrivalAgeDays || 1);
    const epef =
      fcr > 0 && avgWeightG > 0
        ? Math.round(((livabilityPct * (avgWeightG / 1000)) / (Math.max(1, ageDays) * fcr)) * 100)
        : 0;

    return {
      batch: b,
      hasRecords: bRecords.length > 0,
      ageDays,
      mortalityPct,
      fcr,
      avgWeightG,
      costPerBird,
      epef,
    };
  });

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <span>🔄 مقارنة أداء الوجبات (Batch Comparison)</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
            Benchmark Analysis
          </span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          مقارنة فعلية وموضوعية بين الوجبات المحفوظة استناداً إلى السجلات والمصروفات المسجلة لكل وجبة.
        </p>
      </div>

      {/* Caution notice */}
      <div className="p-4 rounded-xl bg-slate-900 border border-amber-800/80 text-amber-200 text-xs flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong className="block mb-0.5 font-bold">
            {batches.length < 2 ? 'ملاحظة المقارنة:' : 'تنبيه المربي التحليلي:'}
          </strong>
          {batches.length < 2
            ? 'تتوفر حالياً وجبة واحدة فقط في السجل. عند إضافة وجبات جديدة وتسجيل بياناتها ستظهر المقارنة الكاملة هنا تلقائياً.'
            : 'لا تجعل المقارنة مضللة؛ يجب دائماً مراعاة اختلاف درجات الحرارة الخارجية بين الصيف والشتاء، واختلاف مصادر الصيصان وتركيبة العلف.'}
        </div>
      </div>

      {/* Comparison Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-3 px-4 font-bold text-white">المؤشر الإنتاجي / الاقتصادي</th>
              {batchStats.map(({ batch: b }) => (
                <th key={b.id} className="py-3 px-4 text-center">
                  <span className="font-bold text-white block text-sm">{b.name}</span>
                  <span className="text-[10px] text-emerald-400 font-mono">{b.id}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">السلالة (Breed)</td>
              {batchStats.map(({ batch: b }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-bold text-slate-200">
                  {b.breed}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">عدد الصيصان بالاستلام</td>
              {batchStats.map(({ batch: b }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-mono text-slate-200">
                  {b.initialChicksCount.toLocaleString()} صوص
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">معدل الهلاك الكلي %</td>
              {batchStats.map(({ batch: b, hasRecords, mortalityPct }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-mono font-bold text-red-400">
                  {hasRecords ? `${mortalityPct.toFixed(2)}%` : '0.00%'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">معامل التحويل (FCR)</td>
              {batchStats.map(({ batch: b, hasRecords, fcr, ageDays }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-mono font-bold text-amber-300">
                  {hasRecords && fcr > 0 ? `${fcr.toFixed(2)} (عمر ${ageDays})` : '— (لا توجد سجلات)'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">متوسط وزن البيع / الحالي</td>
              {batchStats.map(({ batch: b, hasRecords, avgWeightG }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-mono font-bold text-emerald-400">
                  {hasRecords && avgWeightG > 0 ? `${avgWeightG.toLocaleString()} غرام` : '0 غرام'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">تكلفة إنتاج الطير الحي</td>
              {batchStats.map(({ batch: b, costPerBird }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-mono text-slate-200">
                  {costPerBird > 0 ? `${Math.round(costPerBird).toLocaleString()} د.ع` : '0 د.ع'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 px-4 font-semibold text-slate-300">مؤشر الكفاءة الأوروبي (EPEF)</td>
              {batchStats.map(({ batch: b, hasRecords, epef }) => (
                <td key={b.id} className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">
                  {hasRecords && epef > 0 ? epef : '0'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
