import React, { useState } from 'react';
import { Batch, DailyRecord, HealthEvent } from '../types/poultry';
import {
  Stethoscope,
  Upload,
  AlertTriangle,
  FileText,
  Activity,
  CheckCircle,
  HelpCircle,
  Sparkles,
  Camera,
  Video,
  ShieldAlert,
  Loader2
} from 'lucide-react';

interface DiagnosticsViewProps {
  batch: Batch;
  records: DailyRecord[];
  healthEvents: HealthEvent[];
  onSaveHealthEvent: (event: HealthEvent) => void;
  onShowWhyModal: (title: string, reason: string) => void;
}

export const DiagnosticsView: React.FC<DiagnosticsViewProps> = ({
  batch,
  records,
  healthEvents,
  onSaveHealthEvent,
  onShowWhyModal,
}) => {
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);

  // Diagnostic form state
  const [problemDescription, setProblemDescription] = useState<string>('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [spreadingSpeed, setSpreadingSpeed] = useState<'بطيء' | 'متوسط' | 'سريع جداً / جماعي'>('متوسط');
  const [droppingsType, setDroppingsType] = useState<string>('مخاطي برتقالي');
  const [respiratorySign, setRespiratorySign] = useState<string>('طبيعي دون أصوات');
  const [mediaFile, setMediaFile] = useState<{ base64: string; mimeType: string; name: string } | null>(null);

  // Analysis result state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const symptomOptions = [
    'خمول وانعزال الطيور (Lethargy)',
    'تجمع الطيور تحت مصادر الحرارة',
    'نفش الريش وتدلي الأجنحة',
    'انخفاض استهلاك العلف',
    'ارتفاع مفاجئ في استهلاك الماء',
    'انخفاض حاد في شرب الماء',
    'لهاث وفتح الفم (Panting)',
    'سعال أو عطاس أو خروشة تنفسية',
    'تورم في العين والجيوب الأنفية',
    'عرج أو عدم القدرة على الوقوف (Lameness)',
    'براز مائي رخو (Watery Droppings)',
    'براز مدمم أحمر داكن (Bloody Droppings)',
    'براز برتقالي مخاطي',
    'براز أبيض طباشيري',
    'حبوب علف غير مهضومة في الزرق',
    'رطوبة وتكتل مفاجئ في الفرشة',
  ];

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setMediaFile({
        base64: reader.result as string,
        mimeType: file.type,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRunDiagnosis = async () => {
    if (!problemDescription && selectedSymptoms.length === 0 && !mediaFile) {
      alert('يرجى كتابة وصف المشكلة أو اختيار بعض الأعراض أو رفع صورة لفحصها.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setAnalysisResult(null);

    const diagnosticData = {
      problemDescription,
      selectedSymptoms,
      flockAgeDays: currentAge,
      birdsCount: lastRecord?.endBirdsCount || batch.initialChicksCount,
      mortalityCountToday: lastRecord?.mortalityCount || 0,
      spreadingSpeed,
      droppingsType,
      respiratorySign,
      feedIntakeKg: lastRecord?.feedIntakeKg,
      waterIntakeLiters: lastRecord?.waterIntakeLiters,
      temperatureMinMax: lastRecord ? `${lastRecord.temperatureMin}° - ${lastRecord.temperatureMax}°م` : 'غير مسجلة بعد',
      recentMedications: lastRecord?.medicationsGiven || 'لا توجد أدوية حديثة مسجلة',
    };

    const batchContext = {
      batchId: batch.id,
      batchName: batch.name,
      breed: batch.breed,
      initialChicksCount: batch.initialChicksCount,
      startDate: batch.startDate,
      houseId: batch.houseId,
      houseAreaM2: batch.houseAreaM2,
      feedBrand: batch.feedBrand,
      currentAge,
      recentRecords: records.slice(-45),
      healthEvents,
    };

    try {
      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diagnosticData,
          batchContext,
          media: mediaFile ? { base64: mediaFile.base64, mimeType: mediaFile.mimeType } : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'فشل الاتصال بمحرك التشخيص');
      }

      setAnalysisResult(data.analysis);

      // Save to Health Events history
      const newEvent: HealthEvent = {
        id: `HE-${batch.id}-${Date.now()}`,
        batchId: batch.id,
        date: new Date().toISOString().split('T')[0],
        ageDays: currentAge,
        eventType: 'symptom',
        title: problemDescription.slice(0, 50) || 'فحص وتشخيص أعراض سريرية',
        description: problemDescription,
        symptoms: selectedSymptoms,
        suspectedDiagnosis: 'تم الفحص بالمساعد البيطري الذكي',
        outcome: 'pending',
      };
      onSaveHealthEvent(newEvent);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'حدث خطأ أثناء إجراء التحليل البيطري.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <span>🩺 نظام التشخيص والتحليل البيطري المساعد</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
            Clinical Diagnostics
          </span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          تحليل استدلالي يربط الأعراض الحالية بتاريخ الوجبة والأدوية السابقة والبيئة، مع فحص الصور والبراز.
        </p>
      </div>

      {/* Mandatory Veterinary Disclaimer */}
      <div className="p-4 rounded-xl bg-slate-900 border border-amber-800/80 text-amber-200 flex items-start gap-3 text-xs leading-relaxed">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold block mb-0.5">تنبيه مهني صارم لحماية قطيعك:</strong>
          التطبيق يعمل كمساعد استدلالي وتحليلي وإداري. لا يقدم تشخيصاً نهائياً أو يصرف مضادات حيوية عشوائية. عند حالات النفوق السريع أو الأعراض العصبية أو النزفية، يجب استدعاء الطبيب البيطري فوراً لإجراء الصفة التشريحية (Necropsy) والعزل المخبري.
        </div>
      </div>

      {/* Diagnostic Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-6">
        <h3 className="font-bold text-base text-white border-b border-slate-800 pb-3 flex items-center justify-between">
          <span>📋 استمارة الفحص السريري للقطيع (عمر {currentAge} يوم)</span>
          <span className="text-xs text-slate-400 font-normal">اختر الأعراض الظاهرة بدقة</span>
        </h3>

        {/* Free text description */}
        <div>
          <label className="text-xs font-bold text-slate-300 block mb-1.5">
            صف ما تلاحظه في الحظيرة بلهجتك الطبيعية:
          </label>
          <textarea
            rows={3}
            value={problemDescription}
            onChange={(e) => setProblemDescription(e.target.value)}
            placeholder="مثال: من أمس العلف نازل والطيور متجمعة قرب الجدار، والزرق صاير لونه برتقالي وفيه مخاط خفيف، وهلاكات اليوم زادت 4..."
            className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs sm:text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* Symptoms Grid */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-300 block">
            الأعراض السريرية الملاحظة (اختر ما ينطبق):
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {symptomOptions.map((sym) => {
              const isSelected = selectedSymptoms.includes(sym);
              return (
                <button
                  type="button"
                  key={sym}
                  onClick={() => toggleSymptom(sym)}
                  className={`p-2.5 rounded-xl border text-right text-xs font-medium transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="truncate">{sym}</span>
                  {isSelected && <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mr-1" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick parameters: droppings, respiratory, spreading speed */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-800">
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1">طبيعة ولون البراز (الزرق):</label>
            <select
              value={droppingsType}
              onChange={(e) => setDroppingsType(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="طبيعي متماسك بني مع أبيض">طبيعي متماسك بني مع تاج أبيض</option>
              <option value="مخاطي برتقالي / رغوي">مخاطي برتقالي / رغوي</option>
              <option value="مدمم أحمر أو شيكولاتي داكن">مدمم أحمر أو شيكولاتي داكن</option>
              <option value="مائي إسهال أبيض طباشيري">مائي إسهال أبيض طباشيري</option>
              <option value="أخضر ساطع مع حواصل فارغة">أخضر ساطع مع حواصل فارغة</option>
              <option value="يحتوي علف غير مهضوم">يحتوي حبوب علف غير مهضومة</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1">الأعراض التنفسية والأصوات:</label>
            <select
              value={respiratorySign}
              onChange={(e) => setRespiratorySign(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="طبيعي دون أصوات">طبيعي دون أصوات أو لهاث</option>
              <option value="خروشة وشخير تنفسي خفيف ليلاً">خروشة وشخير تنفسي خفيف ليلاً</option>
              <option value="لهاث شديد مع فتح الفم (Panting)">لهاث شديد مع فتح الفم (Panting)</option>
              <option value="سعال وعطاس وإفرازات أنفية">سعال وعطاس وإفرازات أنفية</option>
              <option value="تورم الجفون ورغوة بالعين">تورم الجفون ورغوة بالعين</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1">سرعة انتشار وتطور الحالة:</label>
            <select
              value={spreadingSpeed}
              onChange={(e) => setSpreadingSpeed(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="بطيء">بطيء (حالات فردية معزولة)</option>
              <option value="متوسط">متوسط (بؤر في زوايا أو خطوط معينة)</option>
              <option value="سريع جداً / جماعي">سريع جداً / قطيع كامل</option>
            </select>
          </div>
        </div>

        {/* Media Upload (Photo / Video / Lab test) */}
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <label className="text-xs font-bold text-slate-300 block">
            📷 إرفاق صورة أو فيديو (البراز، الفرشة، الطيور، التشريح، أو تقرير مختبري):
          </label>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer transition">
              <Camera className="w-4 h-4 text-emerald-400" />
              <span>اختر صورة أو فيديو من الجهاز</span>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            {mediaFile && (
              <span className="text-xs text-emerald-400 font-mono truncate max-w-xs">
                تم تجهيز الملف: {mediaFile.name}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            سيقوم النظام بفحص الصورة بصرياً لاستخراج لون وقوام البراز أو شكل العين والريش.
          </p>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            onClick={handleRunDiagnosis}
            disabled={isLoading}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition active:scale-95 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري معالجة الأعراض والربط بذاكرة الوجبة...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>إجراء الفحص والتشخيص البيطري الشامل</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Analysis Result Display */}
      {analysisResult && (
        <div className="bg-slate-900 border border-emerald-800/80 rounded-2xl p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">🩺</span>
              <h3 className="font-black text-lg text-emerald-300">التقرير البيطري والتحليلي المساعد للوجبة</h3>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              عمر {currentAge} يوم
            </span>
          </div>

          <div className="prose prose-invert max-w-none text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
            {analysisResult}
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span className="text-slate-400">
              تم توثيق هذا التحليل تلقائياً في سجل أحداث الوجبة (Health Events).
            </span>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium border border-slate-700"
            >
              طباعة التقرير البيطري
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
