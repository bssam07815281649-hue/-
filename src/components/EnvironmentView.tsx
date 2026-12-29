import React, { useState } from 'react';
import { Batch, DailyRecord } from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import { NumberInput } from './NumberInput';

import {
  Thermometer,
  Wind,
  Droplets,
  HelpCircle,
  AlertTriangle,
  CheckCircle,
  Activity,
  Sun,
  Moon,
  Info
} from 'lucide-react';

interface EnvironmentViewProps {
  batch: Batch;
  records: DailyRecord[];
  onShowWhyModal: (title: string, reason: string) => void;
}

export const EnvironmentView: React.FC<EnvironmentViewProps> = ({
  batch,
  records,
  onShowWhyModal,
}) => {
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const standard = getStandardForAge(currentAge);

  // Ventilation calculator state
  const [calcAge, setCalcAge] = useState<number>(currentAge);
  const [calcBirds, setCalcBirds] = useState<number>(currentBirds);
  const [calcWeightKg, setCalcWeightKg] = useState<number>(
    lastRecord ? lastRecord.averageWeightGrams / 1000 : (batch.initialWeightGrams || 42) / 1000
  );

  // Standard minimum ventilation rate: ~0.6 to 0.8 m³/hr per kg live weight
  const totalWeightKg = calcBirds * calcWeightKg;
  const minVentM3PerHr = Math.round(totalWeightKg * 0.7);
  const minVentCfm = Math.round(minVentM3PerHr * 0.5886);

  // Cycle timer estimation (5 min total cycle = 300 seconds)
  // Assuming a 36-inch or 48-inch fan (e.g. 20,000 m³/hr capacity)
  const singleFanCap = 20000;
  const onTimeSeconds = Math.max(
    30,
    Math.min(300, Math.round((minVentM3PerHr / singleFanCap) * 300))
  );
  const offTimeSeconds = 300 - onTimeSeconds;

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>🌡️ البيئة، التهوية، والفرشة</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              Climate & Ventilation
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            إدارة درجات الحرارة، الرطوبة النسبية، حاسبة التهوية الدنيا بالتايمر، وجودة الهواء والفرشة.
          </p>
        </div>

        <button
          onClick={() =>
            onShowWhyModal(
              'لماذا تعتبر التهوية الدنيا بالتايمر ضرورية في الشتاء البارد؟',
              'لأن المربي قد يغلق القاعة لتدفئتها، فيتراكم غاز الأمونيا وثاني أكسيد الكربون والرطوبة في هواء القاعة. هذا يتلف الأهداب المبطنة للقصبة الهوائية للصوص في أول أسبوع، مما يفتح الباب لدخول بكتيريا الإيكولاي والميكوبلازما، ويسبب استسقاء البطن (Ascites) والموت المفاجئ.'
            )
          }
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 transition"
        >
          <HelpCircle className="w-4 h-4 text-amber-400" />
          <span>ليش التهوية إجبارية حتى في البرد؟</span>
        </button>
      </div>



      {/* Target vs Actual Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Thermometer className="w-4 h-4 text-amber-400" />
              الحرارة المستهدفة لعمر {currentAge} يوم
            </span>
            <span className="text-xs font-mono font-bold text-emerald-400">
              {standard.targetTempMinC}° - {standard.targetTempMaxC}°م
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            الحرارة المسجلة فعلياً:{' '}
            <strong className="text-white font-mono">
              {lastRecord ? `${lastRecord.temperatureMin}° - ${lastRecord.temperatureMax}°م` : '— غير مسجل بعد'}
            </strong>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Droplets className="w-4 h-4 text-cyan-400" />
              الرطوبة النسبية المستهدفة
            </span>
            <span className="text-xs font-mono font-bold text-cyan-400">
              55% - 65%
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            الرطوبة المسجلة فعلياً:{' '}
            <strong className="text-white font-mono">
              {lastRecord ? `${lastRecord.humidityPercent}%` : '— غير مسجل بعد'}
            </strong>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Wind className="w-4 h-4 text-blue-400" />
              نظام التهوية الحالي
            </span>
            <span className="text-xs font-mono font-bold text-blue-400">
              {lastRecord?.ventilationLevel || '—'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            حالة الفرشة:{' '}
            <strong className="text-emerald-400">
              {lastRecord
                ? lastRecord.litterCondition === 'dry'
                  ? 'جافة ومثالية'
                  : lastRecord.litterCondition === 'moderate'
                  ? 'مقبولة'
                  : lastRecord.litterCondition === 'wet'
                  ? 'رطبة وتحتاج تهوية'
                  : 'متكتلة وتحتاج تدخل'
                : '— غير مسجل بعد'}
            </strong>
          </div>
        </div>
      </div>

      {/* Minimum Ventilation Calculator */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Wind className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-base text-white">حاسبة التهوية الدنيا بالتايمر (Min Vent Timer Calculator)</h3>
          </div>
          <span className="text-xs text-slate-400">دورة تايمر 5 دقائق (300 ثانية)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">عمر القطيع (بالأيام)</label>
            <NumberInput
              value={calcAge}
              onChange={(e) => setCalcAge(parseInt(e.target.value) || 1)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">عدد الطيور الحية</label>
            <NumberInput
              value={calcBirds}
              onChange={(e) => setCalcBirds(parseInt(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">متوسط وزن الطير (كغم)</label>
            <NumberInput
              step="0.05"
              value={calcWeightKg}
              onChange={(e) => setCalcWeightKg(parseFloat(e.target.value) || 0.1)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
            />
          </div>
        </div>

        {/* Output Timer Box */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center">
            <span className="text-xs text-slate-400 block mb-1">حجم الهواء المطلوب بالساعة</span>
            <div className="text-2xl font-black text-emerald-400 font-mono">
              {minVentM3PerHr.toLocaleString()} <span className="text-xs font-normal">م³/ساعة</span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">({minVentCfm.toLocaleString()} CFM)</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center">
            <span className="text-xs text-emerald-400 block mb-1 font-bold">زمن تشغيل الشفاط (ON)</span>
            <div className="text-2xl font-black text-white font-mono">
              {onTimeSeconds} <span className="text-xs font-normal text-slate-400">ثانية</span>
            </div>
            <span className="text-[10px] text-slate-500">في كل دورة 5 دقائق</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center">
            <span className="text-xs text-slate-400 block mb-1">زمن إيقاف الشفاط (OFF)</span>
            <div className="text-2xl font-black text-slate-300 font-mono">
              {offTimeSeconds} <span className="text-xs font-normal text-slate-400">ثانية</span>
            </div>
            <span className="text-[10px] text-slate-500">للحفاظ على دفء الحظيرة</span>
          </div>
        </div>
      </div>

      {/* Global Broiler Lighting & Darkness Schedule (1–40 Days) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-base text-white">
              جدول الإضاءة والظلام العالمي للدجاج اللاحم (عمر 1–40 يوم)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-amber-300 bg-amber-950/50 border border-amber-800/60 px-2.5 py-1 rounded-lg self-start sm:self-auto">
            Ross 308 / Cobb 500
          </span>
        </div>

        {/* Today's Recommended Lighting Card */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/40 text-center">
            <span className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mb-1">
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              ساعات الإضاءة اليوم (عمر {currentAge} يوم)
            </span>
            <div className="text-2xl font-black text-amber-300 font-mono">
              {standard.lightingHours} <span className="text-xs font-normal text-slate-400">ساعة</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/40 text-center">
            <span className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mb-1">
              <Moon className="w-3.5 h-3.5 text-indigo-300" />
              ساعات الظلام المتواصلة اليوم
            </span>
            <div className="text-2xl font-black text-indigo-300 font-mono">
              {standard.darknessHours} <span className="text-xs font-normal text-slate-400">ساعة</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-center gap-2">
            <span className="text-[11px] text-slate-400 text-center">توزيع 24 ساعة اليوم</span>
            <div className="w-full h-4 rounded-lg overflow-hidden flex border border-slate-700">
              <div
                className="bg-amber-400 h-full transition-all"
                style={{ width: `${(standard.lightingHours / 24) * 100}%` }}
                title={`إضاءة: ${standard.lightingHours} ساعة`}
              />
              <div
                className="bg-indigo-600 h-full transition-all"
                style={{ width: `${(standard.darknessHours / 24) * 100}%` }}
                title={`ظلام: ${standard.darknessHours} ساعة`}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span className="text-amber-300">إضاءة {standard.lightingHours}س</span>
              <span className="text-indigo-300">ظلام {standard.darknessHours}س</span>
            </div>
          </div>
        </div>

        {/* Scientific Fact-Check Callout for Day 30+ */}
        <div className="p-4 rounded-2xl bg-amber-950/35 border border-amber-500/40 space-y-2 text-xs leading-relaxed">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <Info className="w-4 h-4 shrink-0" />
            <span>تصحيح علمي مهم حول الإضاءة من عمر 30 يوم فما فوق:</span>
          </div>
          <p className="text-slate-200">
            من الشائع الاعتقاد أن إطفاء الظلام وتشغيل الإضاءة <strong>24 ساعة متواصلة من عمر 30 يوم</strong> يزيد الأكل والوزن أسرع — لكن أدلة <strong>Ross 308 وCobb 500</strong> العالمية تنصح بـ<strong>عدم إلغاء الظلام كلياً فجأة</strong>؛ لأن الإضاءة المستمرة ترفع خطر <strong>الموت المفاجئ (SDS)</strong>، ومشاكل القلب (الاستسقاء)، والعرج، وتُضعف المناعة والهضم.
          </p>
          <p className="text-slate-300">
            الأصح لعمر تسويق <strong>35 إلى 40 يوم</strong>: تبدأ الإضاءة <strong>24 ساعة في اليوم 1–2</strong>، ثم نُدخل <strong>الظلام تدريجياً من اليوم 3</strong> حتى نثبت على <strong>4 ساعات ظلام (أيام 6–28)</strong>، وبعد عمر 28 يوم <strong>نُقلّل الظلام تدريجياً</strong> (3 ثم 2 ثم <strong>ساعة ظلام واحدة على الأقل</strong> في الأيام الأخيرة قبل البيع).
          </p>
        </div>

        {/* Schedule Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">العمر (أيام)</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">ساعات الإضاءة</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">ساعات الظلام</th>
                <th className="py-2.5 px-3 font-bold min-w-[110px]">التوزيع</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">الشدة (Lux)</th>
                <th className="py-2.5 px-3 font-bold min-w-[170px]">الهدف التربوي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {[
                {
                  label: '1 – 2',
                  min: 1,
                  max: 2,
                  light: 24,
                  dark: 0,
                  lux: '30 – 40',
                  note: 'استقبال الصيصان وتعريفها بالماء والعلف',
                },
                {
                  label: '3',
                  min: 3,
                  max: 3,
                  light: 23,
                  dark: 1,
                  lux: '30 – 40',
                  note: 'بدء تعويد الصيصان على الظلام لتفادي الهلع',
                },
                {
                  label: '4',
                  min: 4,
                  max: 4,
                  light: 22,
                  dark: 2,
                  lux: '20 – 30',
                  note: 'تدرج الإظلام وتحفيز إفراز الميلاتونين',
                },
                {
                  label: '5',
                  min: 5,
                  max: 5,
                  light: 21,
                  dark: 3,
                  lux: '20 – 30',
                  note: 'تدرج إضافي وتقوية الهيكل العظمي',
                },
                {
                  label: '6 – 28',
                  min: 6,
                  max: 28,
                  light: 20,
                  dark: 4,
                  lux: '5 – 10',
                  note: 'فترة التثبيت (راحة، مناعة، تقليل النفوق المفاجئ وتحسين FCR)',
                },
                {
                  label: '29 – 30',
                  min: 29,
                  max: 30,
                  light: 21,
                  dark: 3,
                  lux: '5 – 10',
                  note: 'تقليل الظلام تدريجياً لزيادة فرصة الأكل',
                },
                {
                  label: '31 – 33',
                  min: 31,
                  max: 33,
                  light: 22,
                  dark: 2,
                  lux: '5 – 10',
                  note: 'رفع استهلاك العلف مع الحفاظ على راحة القلب',
                },
                {
                  label: '34 – 40',
                  min: 34,
                  max: 40,
                  light: 23,
                  dark: 1,
                  lux: '5 – 10',
                  note: 'نهاية الدورة والتسويق (إبقاء ساعة ظلام على الأقل)',
                },
              ].map((row) => {
                const isActive = currentAge >= row.min && currentAge <= row.max;
                return (
                  <tr
                    key={row.label}
                    className={
                      isActive
                        ? 'bg-amber-500/15 text-white'
                        : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800/40'
                    }
                  >
                    <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                      <span>{row.label}</span>
                      {isActive && (
                        <span className="mr-1.5 text-[10px] font-sans bg-amber-500 text-slate-950 px-1.5 py-0.5 rounded font-black">
                          اليوم
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-300 whitespace-nowrap">
                      {row.light} ساعة
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-300 whitespace-nowrap">
                      {row.dark} ساعة
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="w-24 h-2.5 rounded overflow-hidden flex bg-slate-950 border border-slate-700">
                        <div
                          className="bg-amber-400 h-full"
                          style={{ width: `${(row.light / 24) * 100}%` }}
                        />
                        <div
                          className="bg-indigo-600 h-full"
                          style={{ width: `${(row.dark / 24) * 100}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                      {row.lux}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-300">
                      {row.note}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          💡 <strong>نصيحة عملية:</strong> اجعل ساعات الظلام <strong>متواصلة في الليل</strong>، وتأكد من وصول كل الطيور إلى العلف والماء فور عودة الإضاءة. في حالات الحر الشديد، يُفضَّل جدولة الإضاءة لتكون في الأوقات الأبرد ليلاً وتخفيف الإجهاد ظهراً.
        </p>
      </div>
    </div>
  );
};
