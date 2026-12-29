import React, { useState } from 'react';
import {
  Batch,
  DailyRecord,
  HealthEvent,
  VaccineScheduleItem,
  FarmSettings
} from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import { getResolvedAlertIds, markAlertResolved, unmarkAlertResolved } from '../lib/storage';

import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Stethoscope,
  MessageSquare,
  ArrowUpRight,
  Plus,
  Thermometer,
  Droplets,
  Wheat,
  Skull,
  ShieldCheck,
  Calendar,
  Filter,
  Check,
  Clock,
  Pill,
  Sparkles,
  RotateCcw,
} from 'lucide-react';

export interface FieldAlertItem {
  id: string;
  type: 'danger' | 'warning' | 'info';
  category: 'mortality' | 'water_feed' | 'temperature' | 'litter' | 'health_event' | 'vaccine' | 'withdrawal';
  title: string;
  text: string;
  cause: string;
  action: string;
  actionTab?: string;
  isHealthEvent?: boolean;
  healthEventId?: string;
  date?: string;
  ageDays?: number;
  resolved?: boolean;
}

interface AlertsViewProps {
  batch: Batch;
  records: DailyRecord[];
  healthEvents: HealthEvent[];
  vaccines: VaccineScheduleItem[];
  settings: FarmSettings;
  onNavigateTab: (tab: string) => void;
  onResolveHealthEvent?: (eventId: string, outcomeNotes?: string) => void;
  onSaveHealthEvent?: (event: HealthEvent) => void;
  onAlertResolved?: () => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  batch,
  records,
  healthEvents,
  vaccines,
  settings,
  onNavigateTab,
  onResolveHealthEvent,
  onSaveHealthEvent,
  onAlertResolved,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'danger' | 'warning' | 'resolved'>('all');
  const [isNewIssueModalOpen, setIsNewIssueModalOpen] = useState<boolean>(false);
  const [issueTitle, setIssueTitle] = useState<string>('');
  const [issueDescription, setIssueDescription] = useState<string>('');
  const [issueSymptoms, setIssueSymptoms] = useState<string>('');
  const [issueDiagnosis, setIssueDiagnosis] = useState<string>('');
  const [issueTreatment, setIssueTreatment] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [resolvedAlertIds, setResolvedAlertIds] = useState<string[]>(() => getResolvedAlertIds(batch.id));

  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : 18;
  const currentBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const standard = getStandardForAge(currentAge);

  // Build active live alerts
  const activeAlerts: FieldAlertItem[] = [];
  const resolvedAlerts: FieldAlertItem[] = [];

  const pushAlert = (item: FieldAlertItem) => {
    if (resolvedAlertIds.includes(item.id)) {
      resolvedAlerts.push({
        ...item,
        resolved: true,
        text: `${item.text} (✅ تمت معالجة المشكلة ميدانياً وتأكيد سلامة القاعة)`,
      });
    } else {
      activeAlerts.push(item);
    }
  };

  // 1. Pending Health Events from database
  healthEvents.forEach((event) => {
    if (event.outcome === 'pending') {
      pushAlert({
        id: `HE-ALERT-${event.id}`,
        type: event.eventType === 'disease_suspect' ? 'danger' : 'warning',
        category: 'health_event',
        title: event.title,
        text: event.description || 'حالة صحية مسجلة تتطلب المتابعة والتدقيق الميداني.',
        cause: event.suspectedDiagnosis || 'تحت الفحص والمتابعة',
        action: event.treatmentGiven
          ? `العلاج المسجل: ${event.treatmentGiven} (${event.dosage || 'حسب الإشراف'})`
          : 'فحص الطيور ومراجعة الطبيب البيطري',
        actionTab: 'diagnostics',
        isHealthEvent: true,
        healthEventId: event.id,
        date: event.date,
        ageDays: event.ageDays,
        resolved: false,
      });
    } else {
      resolvedAlerts.push({
        id: `HE-RESOLVED-${event.id}`,
        type: 'info',
        category: 'health_event',
        title: `تم حل: ${event.title}`,
        text: event.outcomeNotes || event.description || 'تمت معالجة الحالة واستقرار القطيع بنجاح.',
        cause: event.suspectedDiagnosis || 'عولجت بنجاح',
        action: event.treatmentGiven ? `العلاج الذي استُخدم: ${event.treatmentGiven}` : 'متابعة دورية',
        isHealthEvent: true,
        healthEventId: event.id,
        date: event.date,
        ageDays: event.ageDays,
        resolved: true,
      });
    }
  });

  // 2. High Mortality Check
  if (lastRecord && lastRecord.mortalityCount > 5) {
    pushAlert({
      id: 'ALERT-MORTALITY-HIGH',
      type: 'danger',
      category: 'mortality',
      title: '🚨 ارتفاع ملحوظ في هلاكات اليوم (Mortality Spike)',
      text: `سُجلت ${lastRecord.mortalityCount} هلاكات اليوم بعمر ${currentAge} يوماً (أعلى من المعدل اليومي الطبيعي).`,
      cause: 'اشتباه إصابة تنفسية أو معوية حادة أو إجهاد حراري بالقاعة',
      action: 'عزل وتشريح عينات طازجة فوراً وفحص خطوط المياه والتهوية وسرعة الهواء',
      actionTab: 'mortality',
      ageDays: currentAge,
      resolved: false,
    });
  }

  // 3. Water-to-feed ratio deviation
  if (
    lastRecord &&
    lastRecord.calculated &&
    (lastRecord.calculated.waterToFeedRatio > 2.2 || lastRecord.calculated.waterToFeedRatio < 1.6)
  ) {
    pushAlert({
      id: 'ALERT-WATER-RATIO',
      type: 'warning',
      category: 'water_feed',
      title: '⚠️ انحراف نسبة استهلاك الماء إلى العلف',
      text: `نسبة استهلاك الماء إلى العلف اليوم هي ${lastRecord.calculated.waterToFeedRatio.toFixed(2)}:1 (المعيار الطبيعي 1.8 إلى 2.0).`,
      cause:
        lastRecord.calculated.waterToFeedRatio > 2.2
          ? 'حرارة مرتفعة بالقاعة، بداية نشاط كوكسيديا/كلوستريديا، أو زيادة أملاح في الماء/العلف'
          : 'برودة شديدة في الماء، انسداد في حلمات النبل، أو مرض تنفسي يقلل الرغبة في الشرب',
      action: 'فحص ضغط ودرجة حرارة الماء ومراقبة قوام الزرق في القاعة وتجفيف أي تسريب',
      actionTab: 'feed_water',
      ageDays: currentAge,
      resolved: false,
    });
  }

  // 4. Temperature deviation
  if (
    lastRecord &&
    (lastRecord.temperatureMax > standard.targetTempMaxC + 2 ||
      lastRecord.temperatureMin < standard.targetTempMinC - 2)
  ) {
    pushAlert({
      id: 'ALERT-TEMPERATURE-DEV',
      type: 'warning',
      category: 'temperature',
      title: '🌡️ تذبذب وابتعاد درجات الحرارة عن المعيار',
      text: `الحرارة المسجلة (${lastRecord.temperatureMin}° - ${lastRecord.temperatureMax}°م) تبتعد عن الحرارة الموصى بها لعمر ${currentAge} يوماً (${standard.targetTempMinC}° - ${standard.targetTempMaxC}°م).`,
      cause: 'عدم كفاية التدفئة ليلاً أو ضعف سرعة الهواء والتبريد بالوسائد نهاراً',
      action: 'إعادة معايرة حساسات الحرارة وضبط مراحل تشغيل المراوح والستائر',
      actionTab: 'environment',
      ageDays: currentAge,
      resolved: false,
    });
  }

  // 5. Wet or caked litter
  if (lastRecord && (lastRecord.litterCondition === 'caked' || lastRecord.litterCondition === 'wet')) {
    pushAlert({
      id: 'ALERT-LITTER-CONDITION',
      type: 'warning',
      category: 'litter',
      title: '⚠️ رطوبة وتكتل في الفرشة (خطر الكوكسيديا والأمونيا)',
      text: 'النشارة رطبة أو متكتلة تحت خطوط الماء، مما يوفر بيئة مثالية لتبوغ بويضات الإيميريا وحروق الأقدام.',
      cause: 'تسريب في حلمات النبل أو عدم كفاية سرعة التهوية الأرضية لسحب الرطوبة',
      action: 'تقليب الفرشة، إضافة نشارة جافة وفيتامين K3 وقائياً، وضبط ضغط الماء',
      actionTab: 'environment',
      ageDays: currentAge,
      resolved: false,
    });
  }

  // 6. Vaccines due today or delayed
  vaccines.forEach((vac) => {
    if (vac.status !== 'completed') {
      if (vac.recommendedAgeDays === currentAge) {
        pushAlert({
          id: `ALERT-VAC-DUE-${vac.id}`,
          type: 'danger',
          category: 'vaccine',
          title: `💉 لقاح مستحق اليوم: ${vac.vaccineName}`,
          text: `لقاح ${vac.vaccineName} ضد مرض (${vac.diseaseTarget}) مجدول لليوم (عمر ${currentAge} يوماً) عبر طريقة (${vac.route}).`,
          cause: 'موعد التحصين المبرمج لحماية المناعة القطيعية',
          action: 'تجهيز اللقاح بسلسلة تبريد (2-8°م) وتعطيش الطيور وتثبيت الإعطاء في السجل',
          actionTab: 'health_program',
          ageDays: currentAge,
          resolved: false,
        });
      } else if (vac.recommendedAgeDays < currentAge) {
        pushAlert({
          id: `ALERT-VAC-DELAYED-${vac.id}`,
          type: 'warning',
          category: 'vaccine',
          title: `⏳ لقاح متأخر عن موعده: ${vac.vaccineName}`,
          text: `اللقاح كان مستحقاً بعمر ${vac.recommendedAgeDays} يوماً (متأخر بـ ${currentAge - vac.recommendedAgeDays} أيام) ضد (${vac.diseaseTarget}).`,
          cause: 'تأخر في جدول التحصين أو عدم تثبيته بالسجل',
          action: 'استشارة الطبيب البيطري حول إمكانية الإعطاء التعويضي أو التثبيت بالسجل إن كان قد أُعطي',
          actionTab: 'health_program',
          ageDays: vac.recommendedAgeDays,
          resolved: false,
        });
      }
    }
  });

  // 7. Withdrawal warning if age is >= 28 and marketing is soon
  if (currentAge >= 28 && lastRecord?.medicationsGiven && !lastRecord.medicationsGiven.includes('نظيفة')) {
    pushAlert({
      id: 'ALERT-WITHDRAWAL-WARNING',
      type: 'danger',
      category: 'withdrawal',
      title: '🛑 تحذير فترة السحب الدوائي (Withdrawal Period)',
      text: `القطيع بعمر ${currentAge} يوماً مقبل على التسويق، مع وجود علاجات مسجلة: "${lastRecord.medicationsGiven}".`,
      cause: 'التزام صحي وقانوني لمنع وصول متبقيات المضادات الحيوية إلى المستهلك',
      action: 'سحب جميع المضادات الحيوية فوراً والاعتماد فقط على المياه النقية والبروبيوتيك والأحماض',
      actionTab: 'health_program',
      ageDays: currentAge,
      resolved: false,
    });
  }

  // Handle resolving an issue
  const handleResolve = (alertItem: FieldAlertItem) => {
    markAlertResolved(batch.id, alertItem.id);
    setResolvedAlertIds((prev) => [...prev, alertItem.id]);

    if (alertItem.isHealthEvent && alertItem.healthEventId && onResolveHealthEvent) {
      onResolveHealthEvent(alertItem.healthEventId, 'تمت السيطرة على المشكلة بنجاح واستقرار حالة الحقل.');
    } else if (onSaveHealthEvent) {
      onSaveHealthEvent({
        id: `HE-${batch.id}-${Date.now()}`,
        batchId: batch.id,
        date: new Date().toISOString().split('T')[0],
        ageDays: currentAge,
        eventType: 'symptom',
        title: alertItem.title,
        description: alertItem.text,
        symptoms: [],
        suspectedDiagnosis: alertItem.cause,
        treatmentGiven: alertItem.action,
        dosage: 'تمت المعالجة والحل الميداني',
        durationDays: 1,
        outcome: 'resolved',
        outcomeNotes: 'تم حل التنبيه ميدانياً وتأكيد سلامة القاعة واستقرار القطيع.',
      });
    }

    if (onAlertResolved) {
      onAlertResolved();
    }

    setToastMessage(`✅ تم حل مشكلة "${alertItem.title}" وإزالتها نهائياً من التنبيهات النشطة!`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleUnresolve = (alertItem: FieldAlertItem) => {
    unmarkAlertResolved(batch.id, alertItem.id);
    setResolvedAlertIds((prev) => prev.filter((id) => id !== alertItem.id));
    if (onAlertResolved) {
      onAlertResolved();
    }
    setToastMessage(`تمت إعادة التنبيه للقائمة النشطة للمتابعة.`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Handle adding new problem manually
  const handleCreateNewIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTitle.trim()) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const event: HealthEvent = {
      id: `HE-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      date: todayStr,
      ageDays: currentAge,
      eventType: 'symptom',
      title: issueTitle.trim(),
      description: issueDescription.trim() || issueTitle.trim(),
      symptoms: issueSymptoms
        .split('،')
        .map((s) => s.trim())
        .filter(Boolean),
      suspectedDiagnosis: issueDiagnosis.trim() || 'قيد الفحص والمتابعة الميدانية',
      treatmentGiven: issueTreatment.trim() || 'مراقبة حقلية وضبط بيئي',
      dosage: 'حسب إرشادات الطبيب البيطري',
      durationDays: 2,
      outcome: 'pending',
      outcomeNotes: 'تم تسجيل المشكلة في مركز التنبيهات للمتابعة والحل.',
    };

    if (onSaveHealthEvent) {
      onSaveHealthEvent(event);
    }
    setIsNewIssueModalOpen(false);
    setIssueTitle('');
    setIssueDescription('');
    setIssueSymptoms('');
    setIssueDiagnosis('');
    setIssueTreatment('');
    setToastMessage('✅ تم تسجيل المشكلة الجديدة في قائمة التنبيهات بنجاح!');
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filter alerts according to active tab
  const displayedAlerts =
    filterType === 'all'
      ? activeAlerts
      : filterType === 'danger'
      ? activeAlerts.filter((a) => a.type === 'danger')
      : filterType === 'warning'
      ? activeAlerts.filter((a) => a.type === 'warning')
      : resolvedAlerts;

  const dangerCount = activeAlerts.filter((a) => a.type === 'danger').length;
  const warningCount = activeAlerts.filter((a) => a.type === 'warning').length;

  return (
    <div className="space-y-6 pb-20 animate-fade-in">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="p-3 rounded-2xl bg-emerald-950/90 border border-emerald-500 text-emerald-200 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xl animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-gradient-to-b from-red-500 via-amber-500 to-emerald-500" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-red-500/20 text-red-300 border border-red-500/30 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span>مركز التنبيهات والمشاكل الحقلية (Alerts & Issues Center)</span>
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono border border-slate-700">
                {batch.name} (عمر {currentAge} يوم)
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              قائمة التنبيهات والمشاكل النشطة للقطيع
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              رصد مستمر ولحظي لأي خلل في الهلاكات، توازن الماء والعلف، درجات الحرارة، رطوبة النشارة، اللقاحات المستحقة، مع إمكانية الحل الفوري بنقرة زر واحدة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsNewIssueModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل مشكلة جديدة</span>
            </button>
            <button
              onClick={() => onNavigateTab('diagnostics')}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-600/40 font-bold text-xs flex items-center gap-1.5 transition active:scale-95"
            >
              <Stethoscope className="w-4 h-4 text-emerald-400" />
              <span>التشخيص البيطري الشامل</span>
            </button>
          </div>
        </div>
      </div>



      {/* KPI Status Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">إجمالي التنبيهات النشطة</span>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-white font-mono">{activeAlerts.length}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
              activeAlerts.length === 0
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
            }`}>
              {activeAlerts.length === 0 ? 'مستقر 100%' : 'بحاجة متابعة'}
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">مشاكل حرجة (عاجلة)</span>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-red-400 font-mono">{dangerCount}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 font-bold">
              {dangerCount > 0 ? 'تدخل فوري' : 'لا يوجد خطر'}
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">تنبيهات للمتابعة</span>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-amber-300 font-mono">{warningCount}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">
              وقائي
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          <span className="text-xs text-slate-400 block mb-1">مشكلات تم حلها</span>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-emerald-400 font-mono">{resolvedAlerts.length}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
              في الأرشيف ✅
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto text-xs font-bold">
        <button
          onClick={() => setFilterType('all')}
          className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap ${
            filterType === 'all'
              ? 'bg-slate-700 text-white shadow-md'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <span>📋 كافة التنبيهات النشطة</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300 font-mono text-[10px]">
            {activeAlerts.length}
          </span>
        </button>

        <button
          onClick={() => setFilterType('danger')}
          className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap ${
            filterType === 'danger'
              ? 'bg-red-600 text-white shadow-md'
              : 'bg-slate-900 text-slate-400 hover:text-red-300 border border-slate-800'
          }`}
        >
          <span>🚨 مشاكل حرجة</span>
          {dangerCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-red-950 text-red-300 font-mono text-[10px]">
              {dangerCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setFilterType('warning')}
          className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap ${
            filterType === 'warning'
              ? 'bg-amber-600 text-white shadow-md'
              : 'bg-slate-900 text-slate-400 hover:text-amber-300 border border-slate-800'
          }`}
        >
          <span>⚠️ تنبيهات وقائية</span>
          {warningCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-950 text-amber-300 font-mono text-[10px]">
              {warningCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setFilterType('resolved')}
          className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap ${
            filterType === 'resolved'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'bg-slate-900 text-slate-400 hover:text-emerald-300 border border-slate-800'
          }`}
        >
          <span>✅ سجل المشكلات المحلولة</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-emerald-400 font-mono text-[10px]">
            {resolvedAlerts.length}
          </span>
        </button>
      </div>

      {/* Main Alerts List */}
      {displayedAlerts.length > 0 ? (
        <div className="space-y-4">
          {displayedAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-5 rounded-3xl border transition space-y-3.5 shadow-md ${
                alert.resolved
                  ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                  : alert.type === 'danger'
                  ? 'bg-gradient-to-br from-red-950/40 to-slate-900 border-red-500/50 text-red-100'
                  : 'bg-gradient-to-br from-amber-950/30 to-slate-900 border-amber-500/50 text-amber-100'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        alert.resolved
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                          : alert.type === 'danger'
                          ? 'bg-red-500/20 text-red-300 border-red-500/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      {alert.resolved ? '✅ تم الحل' : alert.type === 'danger' ? '🚨 مشكلة حرجة' : '⚠️ تنبيه للمتابعة'}
                    </span>
                    {alert.ageDays && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono border border-slate-700">
                        عمر {alert.ageDays} يوم
                      </span>
                    )}
                    {alert.date && (
                      <span className="text-[10px] text-slate-400 font-mono">
                        {alert.date}
                      </span>
                    )}
                    <h3 className="font-black text-sm sm:text-base text-white">{alert.title}</h3>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
                    {alert.text}
                  </p>
                </div>

                {/* Action Buttons for this alert */}
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {!alert.resolved ? (
                    <>
                      <button
                        onClick={() => handleResolve(alert)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950 transition active:scale-95 cursor-pointer"
                        title="حل المشكلة وتأكيد معالجتها وإزالتها نهائياً"
                      >
                        <Check className="w-4 h-4" />
                        <span>✅ حل المشكلة الآن</span>
                      </button>

                      <button
                        onClick={() => handleResolve(alert)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 text-xs font-medium transition cursor-pointer"
                        title="إخفاء التنبيه وتأكيد المتابعة"
                      >
                        <span>إخفاء التنبيه</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleUnresolve(alert)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 border border-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      title="إعادة التنبيه إلى القائمة النشطة إذا عادت المشكلة"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة تفعيل التنبيه</span>
                    </button>
                  )}

                  <button
                    onClick={() => onNavigateTab('chat')}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                    <span>استشارة بالدردشة</span>
                  </button>

                  {alert.actionTab && (
                    <button
                      onClick={() => onNavigateTab(alert.actionTab!)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center gap-1 transition"
                    >
                      <span>تفاصيل القسم</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Cause & Recommended Action Box */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-800/80">
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                  <strong className="text-amber-300 block font-bold flex items-center gap-1 text-[11px]">
                    <span>🔍 السبب المرجح:</span>
                  </strong>
                  <p className="text-slate-300 leading-relaxed text-xs">{alert.cause}</p>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                  <strong className="text-emerald-400 block font-bold flex items-center gap-1 text-[11px]">
                    <span>⚡ الإجراء الموصى به:</span>
                  </strong>
                  <p className="text-slate-200 leading-relaxed text-xs">{alert.action}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Clearance State when 0 issues found in current filter */
        <div className="p-8 sm:p-10 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 max-w-xl mx-auto shadow-xl">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto text-3xl shadow-lg">
            🛡️
          </div>
          <div>
            <h3 className="text-lg font-black text-white">
              {filterType === 'resolved'
                ? 'لا توجد مشكلات محلولة بالأرشيف حتى الآن'
                : 'القاعة مستقرة وآمنة 100% — لا توجد تنبيهات!'}
            </h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              {filterType === 'resolved'
                ? 'عند قيامك بحل المشاكل الحقلية، ستظهر هنا موثقة بالكامل للرجوع إليها في أي وقت.'
                : 'جميع المؤشرات الحيوية للوجبة (الهلاكات، نسبة الماء للعلف، الحرارة، رطوبة الفرشة، وجدول اللقاحات) ضمن المعايير المثالية القياسية.'}
            </p>
          </div>

          <div className="pt-2 flex justify-center gap-2">
            <button
              onClick={() => setIsNewIssueModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل ملاحظة أو عارض سريري يدوياً</span>
            </button>
          </div>
        </div>
      )}

      {/* Manual Issue Registration Modal */}
      {isNewIssueModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <form
            onSubmit={handleCreateNewIssue}
            className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-base text-white">تسجيل مشكلة أو عارض سريري جديد</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewIssueModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">عنوان المشكلة أو العارض:</label>
                <input
                  type="text"
                  required
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  placeholder="مثال: رطوبة تحت خطوط الماء، أصوات تنفسية خفيفة..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">وصف الملاحظة الميدانية:</label>
                <textarea
                  rows={2}
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="اكتب ما لاحظته بدقة بالقاعة..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">الأعراض المشاهدة (افصل بفاصلة):</label>
                <input
                  type="text"
                  value={issueSymptoms}
                  onChange={(e) => setIssueSymptoms(e.target.value)}
                  placeholder="مثال: رطوبة نشارة، تراجع سحب علف، خمول"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">التشخيص المتوقع أو السبب المرجح:</label>
                <input
                  type="text"
                  value={issueDiagnosis}
                  onChange={(e) => setIssueDiagnosis(e.target.value)}
                  placeholder="مثال: تسريب نبل، اضطراب معوي، برودة بالمساء..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">الإجراء أو التدبير المتخذ:</label>
                <input
                  type="text"
                  value={issueTreatment}
                  onChange={(e) => setIssueTreatment(e.target.value)}
                  placeholder="مثال: تقليب النشارة وإضافة أحماض وتعديل ضغط الماء..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsNewIssueModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-700 transition"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg transition active:scale-95"
              >
                حفظ في قائمة التنبيهات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
