import React from 'react';
import { Batch, DailyRecord } from '../types/poultry';
import { Sun, Moon, Clock, CalendarDays } from 'lucide-react';

interface LightingProgramViewProps {
  batch: Batch;
  records: DailyRecord[];
}

interface DayLightingEntry {
  day: number;
  darkHours: number;
  lightHours: number;
  darkPeriod: string;
  isTransition?: boolean;
}

function getLightingForDay(day: number): DayLightingEntry {
  if (day <= 2) {
    return { day, darkHours: 0, lightHours: 24, darkPeriod: '—' };
  }
  if (day === 3) {
    return { day, darkHours: 0.5, lightHours: 23.5, darkPeriod: '12:00 ص – 12:30 ص', isTransition: true };
  }
  if (day === 4) {
    return { day, darkHours: 1, lightHours: 23, darkPeriod: '12:00 ص – 1:00 ص' };
  }
  if (day === 5 || day === 6) {
    return { day, darkHours: 1.5, lightHours: 22.5, darkPeriod: '12:00 ص – 1:30 ص', isTransition: true };
  }
  if (day <= 13) {
    return { day, darkHours: 2, lightHours: 22, darkPeriod: '12:00 ص – 2:00 ص' };
  }
  if (day === 14) {
    return { day, darkHours: 2.5, lightHours: 21.5, darkPeriod: '12:00 ص – 2:30 ص', isTransition: true };
  }
  if (day <= 21) {
    return { day, darkHours: 3, lightHours: 21, darkPeriod: '12:00 ص – 3:00 ص' };
  }
  if (day === 22) {
    return { day, darkHours: 2.5, lightHours: 21.5, darkPeriod: '12:00 ص – 2:30 ص', isTransition: true };
  }
  if (day <= 29) {
    return { day, darkHours: 2, lightHours: 22, darkPeriod: '12:00 ص – 2:00 ص' };
  }
  if (day === 30) {
    return { day, darkHours: 1.5, lightHours: 22.5, darkPeriod: '12:00 ص – 1:30 ص', isTransition: true };
  }
  if (day <= 36) {
    return { day, darkHours: 1, lightHours: 23, darkPeriod: '12:00 ص – 1:00 ص' };
  }
  if (day === 37) {
    return { day, darkHours: 0.5, lightHours: 23.5, darkPeriod: '12:00 ص – 12:30 ص', isTransition: true };
  }
  return { day, darkHours: 0, lightHours: 24, darkPeriod: '—' };
}

const ALL_DAYS: DayLightingEntry[] = Array.from({ length: 38 }, (_, i) =>
  getLightingForDay(i + 1)
);

const TOTAL_DARK_HOURS = ALL_DAYS.reduce((sum, entry) => sum + entry.darkHours, 0);

const STAGE_SUMMARY = [
  { label: 'أيام 1 – 2', min: 1, max: 2, darkHours: 0, lightHours: 24, darkPeriod: '—', note: 'استقبال' },
  { label: 'يوم 3', min: 3, max: 3, darkHours: 0.5, lightHours: 23.5, darkPeriod: '12:00 ص – 12:30 ص', note: 'تدرّج' },
  { label: 'يوم 4', min: 4, max: 4, darkHours: 1, lightHours: 23, darkPeriod: '12:00 ص – 1:00 ص', note: 'صعود' },
  { label: 'أيام 5 – 6', min: 5, max: 6, darkHours: 1.5, lightHours: 22.5, darkPeriod: '12:00 ص – 1:30 ص', note: 'تدرّج' },
  { label: 'أيام 7 – 13', min: 7, max: 13, darkHours: 2, lightHours: 22, darkPeriod: '12:00 ص – 2:00 ص', note: '7 أيام كاملة' },
  { label: 'يوم 14', min: 14, max: 14, darkHours: 2.5, lightHours: 21.5, darkPeriod: '12:00 ص – 2:30 ص', note: 'تدرّج' },
  { label: 'أيام 15 – 21', min: 15, max: 21, darkHours: 3, lightHours: 21, darkPeriod: '12:00 ص – 3:00 ص', note: '7 أيام كاملة' },
  { label: 'يوم 22', min: 22, max: 22, darkHours: 2.5, lightHours: 21.5, darkPeriod: '12:00 ص – 2:30 ص', note: 'تدرّج' },
  { label: 'أيام 23 – 29', min: 23, max: 29, darkHours: 2, lightHours: 22, darkPeriod: '12:00 ص – 2:00 ص', note: '7 أيام كاملة' },
  { label: 'يوم 30', min: 30, max: 30, darkHours: 1.5, lightHours: 22.5, darkPeriod: '12:00 ص – 1:30 ص', note: 'تدرّج' },
  { label: 'أيام 31 – 36', min: 31, max: 36, darkHours: 1, lightHours: 23, darkPeriod: '12:00 ص – 1:00 ص', note: 'نزول' },
  { label: 'يوم 37', min: 37, max: 37, darkHours: 0.5, lightHours: 23.5, darkPeriod: '12:00 ص – 12:30 ص', note: 'تدرّج' },
  { label: 'يوم 38', min: 38, max: 38, darkHours: 0, lightHours: 24, darkPeriod: '—', note: 'تسويق' },
];

export const LightingProgramView: React.FC<LightingProgramViewProps> = ({
  batch,
  records,
}) => {
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const computedAge = (() => {
    if (lastRecord?.ageDays) return lastRecord.ageDays;
    if (batch.startDate) {
      const startMs = new Date(`${batch.startDate}T00:00:00`).getTime();
      if (!isNaN(startMs)) {
        const diffDays = Math.floor((Date.now() - startMs) / 86_400_000) + (batch.arrivalAgeDays || 1);
        if (diffDays >= 1) return diffDays;
      }
    }
    return batch.arrivalAgeDays || 1;
  })();

  const currentAge = Math.max(1, computedAge);
  const todayPlan = getLightingForDay(currentAge);

  const firstHalf = ALL_DAYS.slice(0, 19);
  const secondHalf = ALL_DAYS.slice(19, 38);

  const renderDayRow = (entry: DayLightingEntry) => {
    const isToday = entry.day === currentAge;
    return (
      <tr
        key={entry.day}
        className={
          isToday
            ? 'bg-amber-500/20 text-white'
            : entry.isTransition
            ? 'bg-cyan-950/35 text-slate-100 hover:bg-cyan-900/30'
            : entry.darkHours === 0
            ? 'bg-slate-900/50 text-slate-300'
            : 'bg-slate-900/80 text-slate-200 hover:bg-slate-800/60'
        }
      >
        <td className="py-2 px-2.5 font-mono font-bold whitespace-nowrap">
          <span>يوم {entry.day}</span>
          {isToday && (
            <span className="mr-1.5 text-[10px] font-sans bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded font-black">
              اليوم
            </span>
          )}
          {!isToday && entry.isTransition && (
            <span className="mr-1.5 text-[10px] font-sans bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-1.5 py-0.5 rounded font-bold">
              تدرّج
            </span>
          )}
        </td>
        <td className="py-2 px-2.5 font-mono font-bold text-indigo-300 whitespace-nowrap">
          {entry.darkHours} س
        </td>
        <td className="py-2 px-2.5 font-mono font-bold text-amber-300 whitespace-nowrap">
          {entry.lightHours} س
        </td>
        <td className="py-2 px-2.5 font-mono text-[11px] text-slate-300 whitespace-nowrap">
          {entry.darkPeriod}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <Sun className="w-6 h-6 text-amber-400 shrink-0" />
          <span>نظام الإضاءة والإظلام</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          جدول الإضاءة والإظلام من يوم 1 إلى يوم 38 — وجبة{' '}
          <strong className="text-emerald-300">{batch.name}</strong> (العمر الحالي: يوم {currentAge})
        </p>
      </div>

      {/* Today's Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900 border border-indigo-500/40 text-center space-y-1">
          <span className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
            <Moon className="w-4 h-4 text-indigo-300" />
            إظلام اليوم (يوم {currentAge})
          </span>
          <div className="text-3xl font-black text-indigo-300 font-mono">
            {todayPlan.darkHours} <span className="text-xs font-normal text-slate-400">س</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-amber-500/40 text-center space-y-1">
          <span className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
            <Sun className="w-4 h-4 text-amber-400" />
            إضاءة اليوم
          </span>
          <div className="text-3xl font-black text-amber-300 font-mono">
            {todayPlan.lightHours} <span className="text-xs font-normal text-slate-400">س</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-700 text-center space-y-1">
          <span className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
            <Clock className="w-4 h-4 text-cyan-400" />
            فترة الإظلام اليوم
          </span>
          <div className="text-lg sm:text-xl font-black text-cyan-300 font-mono pt-1">
            {todayPlan.darkPeriod === '—' ? 'بدون إظلام' : todayPlan.darkPeriod}
          </div>
        </div>
      </div>

      {/* Quick Stage Summary */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm text-white">ملخص المراحل المتدرجة</h3>
          </div>
          <span className="text-xs font-mono text-indigo-300 font-bold">
            إجمالي الإظلام: {TOTAL_DARK_HOURS} س
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">الأيام</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">الإظلام</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">الإضاءة</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">فترة الإظلام</th>
                <th className="py-2.5 px-3 font-bold min-w-[100px]">التوزيع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {STAGE_SUMMARY.map((stage) => {
                const isActive = currentAge >= stage.min && currentAge <= stage.max;
                const isTransition = stage.note === 'تدرّج';
                return (
                  <tr
                    key={stage.label}
                    className={
                      isActive
                        ? 'bg-amber-500/15 text-white'
                        : isTransition
                        ? 'bg-cyan-950/30 text-slate-200 hover:bg-cyan-900/25'
                        : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800/40'
                    }
                  >
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      <span>{stage.label}</span>
                      {isActive ? (
                        <span className="mr-1.5 text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded font-black">
                          المرحلة الحالية
                        </span>
                      ) : isTransition ? (
                        <span className="mr-1.5 text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-1.5 py-0.5 rounded font-bold">
                          تدرّج
                        </span>
                      ) : (
                        <span className="mr-1.5 text-[10px] text-slate-400 font-normal">
                          ({stage.note})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-300 whitespace-nowrap">
                      {stage.darkHours} س
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-300 whitespace-nowrap">
                      {stage.lightHours} س
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-200 whitespace-nowrap">
                      {stage.darkPeriod}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="w-24 h-2.5 rounded overflow-hidden flex bg-slate-950 border border-slate-700">
                        <div
                          className="bg-amber-400 h-full"
                          style={{ width: `${(stage.lightHours / 24) * 100}%` }}
                        />
                        <div
                          className="bg-indigo-600 h-full"
                          style={{ width: `${(stage.darkHours / 24) * 100}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Full Day-by-Day Table (1 to 38) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2">
          <Moon className="w-4 h-4 text-indigo-300" />
          <h3 className="font-bold text-sm text-white">الجدول اليومي الكامل (يوم 1 – يوم 38)</h3>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">اليوم</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">إظلام</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">إضاءة</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">فترة الإظلام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {firstHalf.map(renderDayRow)}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">اليوم</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">إظلام</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">إضاءة</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">فترة الإظلام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {secondHalf.map(renderDayRow)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
