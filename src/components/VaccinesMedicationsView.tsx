import React, { useState } from 'react';
import { Batch, VaccineScheduleItem } from '../types/poultry';
import { NumberInput } from './NumberInput';
import {
  Syringe,
  Pill,
  Camera,
  CheckCircle2,
  Clock,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  Loader2,
  ShieldCheck
} from 'lucide-react';

interface VaccinesMedicationsViewProps {
  batch: Batch;
  vaccines: VaccineScheduleItem[];
  onSaveVaccine: (v: VaccineScheduleItem) => void;
  onShowWhyModal: (title: string, reason: string) => void;
}

export const VaccinesMedicationsView: React.FC<VaccinesMedicationsViewProps> = ({
  batch,
  vaccines,
  onSaveVaccine,
  onShowWhyModal,
}) => {
  // Packaging scan state
  const [productImage, setProductImage] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [userNotes, setUserNotes] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanAnalysis, setScanAnalysis] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // New vaccine form state
  const [newVacTarget, setNewVacTarget] = useState<string>('');
  const [newVacName, setNewVacName] = useState<string>('');
  const [newVacAge, setNewVacAge] = useState<number>(21);
  const [newVacRoute, setNewVacRoute] = useState<'ماء الشرب' | 'رش (سبراي)' | 'تقطير عين' | 'حقن عضلي / تحت الجلد'>('ماء الشرب');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setProductImage({
        base64: reader.result as string,
        mimeType: file.type,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleScanProduct = async () => {
    if (!productImage && !userNotes) {
      alert('يرجى التقاط أو رفع صورة عبوة الدواء أو كتابة اسمه.');
      return;
    }

    setIsScanning(true);
    setScanError(null);
    setScanAnalysis(null);

    try {
      const response = await fetch('/api/analyze-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: productImage?.base64,
          mimeType: productImage?.mimeType,
          userNotes,
          batchAge: 18,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'فشل فحص العبوة');
      }

      setScanAnalysis(data.analysis);
    } catch (err: any) {
      console.error(err);
      setScanError(err.message || 'حدث خطأ أثناء فحص المنتج.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleToggleVaccine = (vac: VaccineScheduleItem) => {
    const updated: VaccineScheduleItem = {
      ...vac,
      status: vac.status === 'completed' ? 'scheduled' : 'completed',
      actualDate: vac.status === 'completed' ? undefined : new Date().toISOString().split('T')[0],
    };
    onSaveVaccine(updated);
  };

  const handleAddVaccine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVacTarget || !newVacName) return;

    const newVac: VaccineScheduleItem = {
      id: `VAC-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      diseaseTarget: newVacTarget,
      vaccineName: newVacName,
      recommendedAgeDays: newVacAge,
      route: newVacRoute,
      status: 'scheduled',
    };
    onSaveVaccine(newVac);
    setNewVacTarget('');
    setNewVacName('');
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>💉 اللقاحات، الأدوية، وفترة السحب</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              Vaccines & Pharmacy
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            جدول التحصينات المعتمد، قارئ عبوات الأدوية، وحماية سلامة الغذاء ومكافحة المقاومة الدوائية.
          </p>
        </div>

        <button
          onClick={() =>
            onShowWhyModal(
              'لماذا تعتبر فترة السحب (Withdrawal Period) التزاماً أخلاقياً وقانونياً صارماً؟',
              'لأن ذبح الطيور قبل انتهاء فترة سحب الدواء يبقي متبقيات كيميائية للمضادات الحيوية في لحم الصدر والفخذ. عند تناول الإنسان لهذا اللحم، يُصاب بحساسية مزمنة، وتنشأ لديه بكتيريا مقاومة للأدوية لا تستجيب لأي مضاد في المستشفيات. لذلك يجب سحب الأدوية قبل البيع حسب النشرة البيطرية.'
            )
          }
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 transition"
        >
          <HelpCircle className="w-4 h-4 text-amber-400" />
          <span>ليش فترة السحب خط أحمر؟</span>
        </button>
      </div>

      {/* Vaccine Schedule Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Syringe className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-base text-white">برنامج التحصينات واللقاحات للوجبة</h3>
          </div>
          <span className="text-xs text-slate-400">اضغط على اللقاح لتحديد إنجازه</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {vaccines.map((v) => {
            const isDone = v.status === 'completed';
            return (
              <div
                key={v.id}
                onClick={() => handleToggleVaccine(v)}
                className={`p-4 rounded-xl border cursor-pointer transition select-none flex flex-col justify-between gap-3 ${
                  isDone
                    ? 'bg-emerald-950/20 border-emerald-800/60 text-slate-200'
                    : 'bg-slate-950 border-slate-800 text-white hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      عمر {v.recommendedAgeDays} يوم
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono border ${
                        isDone
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                          : 'bg-amber-950 text-amber-300 border-amber-800'
                      }`}
                    >
                      {isDone ? 'تم التنفيذ ✅' : 'مجدول ⏳'}
                    </span>
                  </div>

                  <h4 className="font-bold text-sm text-white">{v.diseaseTarget}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">اللقاح: {v.vaccineName}</p>
                </div>

                <div className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 flex items-center justify-between">
                  <span>طريقة الإعطاء: {v.route}</span>
                  {v.actualDate && <span className="font-mono text-emerald-400">{v.actualDate}</span>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Custom Vaccine */}
        <form onSubmit={handleAddVaccine} className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            type="text"
            required
            placeholder="المرض المستهدف (مثال: نيوكاسل منشط)"
            value={newVacTarget}
            onChange={(e) => setNewVacTarget(e.target.value)}
            className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            required
            placeholder="اسم اللقاح التجاري"
            value={newVacName}
            onChange={(e) => setNewVacName(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
          />
          <NumberInput
            min="1"
            max="45"
            placeholder="العمر (يوم)"
            value={newVacAge}
            onChange={(e) => setNewVacAge(parseInt(e.target.value) || 1)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
          >
            ➕ إضافة لقاح
          </button>
        </form>
      </div>

      {/* AI Medication Packaging Scanner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-base text-white">فحص وقراءة عبوة الدواء بالذكاء الاصطناعي (Product Scanner)</h3>
          </div>
          <span className="text-xs text-slate-400">استخراج المادة الفعالة وفترة السحب</span>
        </div>

        <p className="text-xs text-slate-300">
          التقط صورة لعلبة العلاج أو النشرة الداخلية، وسيقوم النظام فوراً بقراءة المادة الفعالة، والتركيز، وفترة السحب الإلزامية قبل الذبح.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white cursor-pointer transition">
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>التقاط / رفع صورة العبوة</span>
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          </label>

          {productImage && (
            <span className="text-xs text-emerald-400 font-mono truncate max-w-xs">
              تم تحميل: {productImage.name}
            </span>
          )}

          <input
            type="text"
            placeholder="أو اكتب اسم الدواء / ملاحظة للمساعد..."
            value={userNotes}
            onChange={(e) => setUserNotes(e.target.value)}
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
          />

          <button
            onClick={handleScanProduct}
            disabled={isScanning || (!productImage && !userNotes)}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-2 shrink-0 transition"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري قراءة وتحليل العبوة...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>تحليل المنتج</span>
              </>
            )}
          </button>
        </div>

        {scanAnalysis && (
          <div className="p-5 rounded-2xl bg-slate-950 border border-emerald-800 text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap font-sans mt-4">
            {scanAnalysis}
          </div>
        )}
      </div>
    </div>
  );
};
