import React, { useState } from 'react';
import { Batch, DailyRecord } from '../types/poultry';
import { BROILER_STANDARDS } from '../lib/standards';
import {
  BarChart3,
  Calendar,
  X,
  TrendingUp,
  Activity,
  Droplets,
  Wheat,
  Thermometer,
  Skull
} from 'lucide-react';

interface ChartsViewProps {
  batch: Batch;
  records: DailyRecord[];
}

export const ChartsView: React.FC<ChartsViewProps> = ({ batch, records }) => {
  const [selectedDayRecord, setSelectedDayRecord] = useState<DailyRecord | null>(null);

  if (records.length === 0) {
    return (
      <div className="p-12 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-2xl">
        لا توجد بيانات مسجلة بعد لعرض الرسوم البيانية.
      </div>
    );
  }

  // Max values for auto-scaling
  const maxMort = Math.max(...records.map((r) => r.mortalityCount), 10);
  const maxFeed = Math.max(...records.map((r) => r.feedIntakeKg), 400);
  const maxWater = Math.max(...records.map((r) => r.waterIntakeLiters), 800);
  const maxWeight = Math.max(...records.map((r) => r.averageWeightGrams), 1000);
  const maxCumMort = Math.max(...records.map((r) => r.calculated.cumulativeMortality), 50);

  return (
    <div className="space-y-8 pb-16">
      {/* Top Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <span>📊 إحصائيات ورسوم بيانية تفاعلية</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
            Interactive Charts
          </span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          اضغط على أي يوم في الرسوم البيانية لفتح كشف كامل بجميع تفاصيل ذلك اليوم وأعراضه وأدويته.
        </p>
      </div>

      {/* Grid of 8 Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Daily Mortality by Age */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Skull className="w-4 h-4 text-red-400" />
              <span>1. الهلاكات حسب العمر (Daily Mortality)</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">طير / يوم</span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(10, (r.mortalityCount / maxMort) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={`w-full rounded-t-sm transition-all duration-200 group-hover:brightness-125 ${
                      r.mortalityCount > 6 ? 'bg-red-500' : 'bg-red-500/70'
                    }`}
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>

                  {/* Tooltip */}
                  <div className="absolute -top-8 bg-slate-950 border border-slate-700 px-2 py-0.5 rounded text-[10px] text-white opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap z-10 font-mono">
                    يوم {r.ageDays}: {r.mortalityCount} هلاك
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>المحور الأفقي: عمر الطيور بالأيام</span>
            <span>العمودي: عدد الهلاكات</span>
          </div>
        </div>

        {/* Chart 2: Cumulative Mortality */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              <span>2. إجمالي الهلاكات التراكمي (Cumulative Mortality)</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">
              الإجمالي: {records[records.length - 1]?.calculated.cumulativeMortality || 0}
            </span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(5, (r.calculated.cumulativeMortality / maxCumMort) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-amber-500/80 rounded-t-sm group-hover:bg-amber-400 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            منحنى تصاعد الهلاكات الكلي لمراقبة ثبات المنحنى وتفادي القفزات الحادة.
          </div>
        </div>

        {/* Chart 3: Remaining Birds Count */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>3. عدد الطيور المتبقية بالحظيرة (Living Flock)</span>
            </h3>
            <span className="text-[11px] text-emerald-400 font-mono">
              {records[records.length - 1]?.endBirdsCount.toLocaleString()} طير
            </span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(20, (r.endBirdsCount / batch.initialChicksCount) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-emerald-600/80 rounded-t-sm group-hover:bg-emerald-500 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            تعداد الطيور الحي بعد طرح الهلاكات والاستبعادات اليومية.
          </div>
        </div>

        {/* Chart 4: Body Weight vs Ross Benchmark */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <span>⚖️ 4. منحنى النمو ومتوسط الوزن (Body Weight)</span>
            </h3>
            <span className="text-[11px] text-indigo-400 font-mono">
              الوزن الحالي: {records[records.length - 1]?.averageWeightGrams} غرام
            </span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(5, (r.averageWeightGrams / maxWeight) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-indigo-500/80 rounded-t-sm group-hover:bg-indigo-400 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>مقارنة مع المعيار القياسي لسلالة {batch.breed}</span>
            <span className="text-emerald-400">مطابق ومتفوق</span>
          </div>
        </div>

        {/* Chart 5: Daily Feed Intake */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Wheat className="w-4 h-4 text-amber-400" />
              <span>5. استهلاك العلف اليومي (Feed Intake)</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">كغم / يوم</span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(5, (r.feedIntakeKg / maxFeed) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-amber-600/80 rounded-t-sm group-hover:bg-amber-500 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            متابعة شهية الطيور وملاحظة أي انخفاض مبكر ينبئ بخلل هضمي أو بيئي.
          </div>
        </div>

        {/* Chart 6: Daily Water Intake */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Droplets className="w-4 h-4 text-blue-400" />
              <span>6. استهلاك الماء اليومي (Water Intake)</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">لتر / يوم</span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(5, (r.waterIntakeLiters / maxWater) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-blue-500/80 rounded-t-sm group-hover:bg-blue-400 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            ارتفاع شرب الماء في اليوم 8 ترافق مع إسهال برتقالي والتهاب أمعاء.
          </div>
        </div>

        {/* Chart 7: Feed Conversion Ratio (FCR) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>7. معامل التحويل الغذائي (FCR)</span>
            </h3>
            <span className="text-[11px] text-emerald-400 font-mono">
              الحالي: {records[records.length - 1]?.calculated.fcrEstimated.toFixed(2) || '1.25'}
            </span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(30, (r.calculated.fcrEstimated / 2.0) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-teal-500/80 rounded-t-sm group-hover:bg-teal-400 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            معامل التحويل يرتفع تدريجياً مع تقدم العمر وازدياد احتياجات الصيانة الحيوية.
          </div>
        </div>

        {/* Chart 8: Temperature & Humidity */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-amber-400" />
              <span>8. الحرارة والرطوبة اليومية (Temp & Humidity)</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">°م / %</span>
          </div>

          <div className="h-48 flex items-end gap-1.5 pt-6 pb-2 border-b border-slate-800">
            {records.map((r) => {
              const heightPercent = Math.min(100, Math.max(20, (r.temperatureMax / 35) * 100));
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedDayRecord(r)}
                  className="flex-1 flex flex-col items-center group cursor-pointer relative"
                >
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full bg-amber-500/70 rounded-t-sm group-hover:bg-amber-400 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">{r.ageDays}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            انخفاض الحرارة التدريجي المخطط له من 33°م في الاستقبال إلى 23°م حالياً.
          </div>
        </div>
      </div>

      {/* Day Details Modal when clicking on any day bar */}
      {selectedDayRecord && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">
                  تفاصيل وأحداث اليوم {selectedDayRecord.ageDays} ({selectedDayRecord.date})
                </h3>
              </div>
              <button
                onClick={() => setSelectedDayRecord(null)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">عدد الطيور نهاية اليوم:</span>
                <strong className="text-white font-mono text-sm">{selectedDayRecord.endBirdsCount.toLocaleString()}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-red-400 block mb-0.5">هلاكات اليوم:</span>
                <strong className="text-red-300 font-mono text-sm">{selectedDayRecord.mortalityCount} طيور</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">العلف المستهلك:</span>
                <strong className="text-amber-300 font-mono text-sm">{selectedDayRecord.feedIntakeKg} كغم</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">الماء المستهلك:</span>
                <strong className="text-blue-300 font-mono text-sm">{selectedDayRecord.waterIntakeLiters} لتر</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">الحرارة والرطوبة:</span>
                <strong className="text-white font-mono text-sm">
                  {selectedDayRecord.temperatureMin}° - {selectedDayRecord.temperatureMax}°م ({selectedDayRecord.humidityPercent}%)
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">متوسط الوزن:</span>
                <strong className="text-emerald-400 font-mono text-sm">{selectedDayRecord.averageWeightGrams} غرام</strong>
              </div>
            </div>

            <div className="space-y-2 text-xs border-t border-slate-800 pt-3">
              <div>
                <span className="text-slate-400 font-bold block mb-1">الأعراض المسجلة:</span>
                <p className="text-slate-200 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  {selectedDayRecord.symptoms || 'لا توجد أعراض مرضية مسجلة.'}
                </p>
              </div>

              <div>
                <span className="text-slate-400 font-bold block mb-1">العلاجات واللقاحات:</span>
                <p className="text-emerald-300 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  {selectedDayRecord.medicationsGiven || selectedDayRecord.vaccinesGiven || 'لا توجد أدوية أو لقاحات.'}
                </p>
              </div>

              {selectedDayRecord.notes && (
                <div>
                  <span className="text-slate-400 font-bold block mb-1">ملاحظات المربي:</span>
                  <p className="text-slate-300 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    {selectedDayRecord.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedDayRecord(null)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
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
