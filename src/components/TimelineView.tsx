import React, { useState } from 'react';
import { Batch, DailyRecord, HealthEvent, DecisionRecord } from '../types/poultry';
import {
  History,
  Calendar,
  AlertCircle,
  Pill,
  Syringe,
  Wheat,
  Plus,
  CheckCircle2,
  Clock,
  HelpCircle
} from 'lucide-react';

interface TimelineViewProps {
  batch: Batch;
  records: DailyRecord[];
  healthEvents: HealthEvent[];
  decisions: DecisionRecord[];
  onAddDecision: (decision: DecisionRecord) => void;
  onShowWhyModal: (title: string, reason: string) => void;
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  batch,
  records,
  healthEvents,
  decisions,
  onAddDecision,
  onShowWhyModal,
}) => {
  const [isAddDecisionOpen, setIsAddDecisionOpen] = useState<boolean>(false);
  const [decisionTitle, setDecisionTitle] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [basedOnData, setBasedOnData] = useState<string>('');
  const [outcome24h, setOutcome24h] = useState<string>('');

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);

  // Compile timeline events from records, healthEvents, and decisions
  interface TimelineItem {
    id: string;
    day: number;
    date: string;
    type: 'reception' | 'health' | 'decision' | 'vaccine' | 'feed_change' | 'milestone';
    title: string;
    description: string;
    badge?: string;
  }

  const items: TimelineItem[] = [
    {
      id: 'START-01',
      day: 1,
      date: batch.startDate,
      type: 'reception',
      title: 'استقبال الصيصان بنجاح',
      description: `استلام ${batch.initialChicksCount.toLocaleString()} صوص سلالة ${batch.breed} بمتوسط وزن ${batch.initialWeightGrams || 42} غرام في ${batch.houseId}.`,
      badge: 'نقطة البداية',
    },
    ...healthEvents.map((he) => ({
      id: he.id,
      day: he.ageDays,
      date: he.date,
      type: 'health' as const,
      title: he.title,
      description: `${he.description} ${he.treatmentGiven ? `— العلاج: ${he.treatmentGiven}` : ''}`,
      badge: he.outcome === 'improved' ? 'تحسنت الحالة ✅' : 'قيد المتابعة ⚠️',
    })),
    ...decisions.map((dec) => ({
      id: dec.id,
      day: dec.ageDays,
      date: dec.date,
      type: 'decision' as const,
      title: `قرار إداري: ${dec.decisionTitle}`,
      description: `السبب: ${dec.reason} | بناءً على: ${dec.basedOnData} ${dec.outcomeAfter24h ? `| النتيجة: ${dec.outcomeAfter24h}` : ''}`,
      badge: 'قرار موثق',
    })),
  ];

  // Add vaccine events if found in records
  records.forEach((r) => {
    if (r.vaccinesGiven) {
      items.push({
        id: `VAC-EVENT-${r.id}`,
        day: r.ageDays,
        date: r.date,
        type: 'vaccine',
        title: `تنفيذ تحصين: ${r.vaccinesGiven}`,
        description: `تم إعطاء اللقاح بنجاح ومتابعة نشاط الطيور ورد الفعل التحصيني.`,
        badge: 'تحصين',
      });
    }
  });

  items.sort((a, b) => a.day - b.day);

  const handleSaveDecision = (e: React.FormEvent) => {
    e.preventDefault();
    const newDec: DecisionRecord = {
      id: `DEC-${Date.now()}`,
      batchId: batch.id,
      date: new Date().toISOString().split('T')[0],
      ageDays: currentAge,
      decisionTitle,
      reason,
      basedOnData,
      outcomeAfter24h: outcome24h,
    };
    onAddDecision(newDec);
    setIsAddDecisionOpen(false);
    setDecisionTitle('');
    setReason('');
    setBasedOnData('');
    setOutcome24h('');
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>🕐 الخط الزمني وسجل القرارات</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              Batch Timeline
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            شريط زمني متسلسل لجميع الأحداث، الأمراض، اللقاحات، وتوثيق نتائج القرارات الحقلية بعد 24 و 72 ساعة.
          </p>
        </div>

        <button
          onClick={() => setIsAddDecisionOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-900/30 transition active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>توثيق قرار إداري جديد</span>
        </button>
      </div>

      {/* Timeline Stream */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative">
        {/* Vertical track line */}
        <div className="absolute right-9 top-8 bottom-8 w-0.5 bg-slate-800 hidden sm:block" />

        <div className="space-y-6">
          {items.map((item) => (
            <div key={item.id} className="flex items-start gap-4 relative">
              {/* Day marker node */}
              <div className="w-10 h-10 rounded-2xl bg-slate-950 border-2 border-emerald-500 flex items-center justify-center font-bold text-xs text-emerald-300 font-mono shrink-0 shadow-md z-10">
                {item.day}د
              </div>

              {/* Event card */}
              <div className="flex-1 bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 space-y-1.5 hover:border-slate-700 transition">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-white">{item.title}</h3>
                    {item.badge && (
                      <span className="text-[10px] px-2 py-0.2 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400 font-mono">{item.date}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Decision Modal */}
      {isAddDecisionOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white">📝 توثيق قرار إداري في ذاكرة الوجبة</h3>
              <button
                onClick={() => setIsAddDecisionOpen(false)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDecision} className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">عنوان القرار</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: تغيير العلف إلى نامي، رفع التهوية الليلية..."
                  value={decisionTitle}
                  onChange={(e) => setDecisionTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">السبب (ليش اتخذت هذا القرار؟)</label>
                <textarea
                  rows={2}
                  required
                  placeholder="مثال: وصول متوسط وزن الطيور لـ 390غ وحاجتها لبناء العضلات..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">البيانات التي بُني عليها القرار</label>
                <input
                  type="text"
                  placeholder="مثال: بيانات الوزن ليوم 12 واستهلاك العلف الطبيعي"
                  value={basedOnData}
                  onChange={(e) => setBasedOnData(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">النتيجة المتوقعة / الملاحظة بعد 24 ساعة</label>
                <input
                  type="text"
                  placeholder="مثال: ثبات استهلاك العلف دون حدوث إسهال"
                  value={outcome24h}
                  onChange={(e) => setOutcome24h(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddDecisionOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg"
                >
                  حفظ القرار في السجل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
