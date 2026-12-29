import React, { useState, useEffect } from 'react';
import { Pill, Trash2, X, AlertTriangle, Check, Calendar } from 'lucide-react';
import { HealthAdministrationLog } from '../types/poultry';
import { NumberInput } from './NumberInput';

interface EditTreatmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  log?: HealthAdministrationLog | null;
  dayRecordInfo?: {
    ageDays: number;
    date: string;
    currentMedications: string;
  } | null;
  onSaveLog: (updatedLog: HealthAdministrationLog) => void;
  onDeleteLog?: (logId: string) => void;
  onUpdateDayMedication?: (ageDays: number, newMeds: string) => void;
}

export const EditTreatmentModal: React.FC<EditTreatmentModalProps> = ({
  isOpen,
  onClose,
  log,
  dayRecordInfo,
  onSaveLog,
  onDeleteLog,
  onUpdateDayMedication,
}) => {
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<HealthAdministrationLog['category']>('antibiotic');
  const [activeIngredient, setActiveIngredient] = useState('');
  const [dosage, setDosage] = useState('');
  const [route, setRoute] = useState('ماء الشرب');
  const [ageDays, setAgeDays] = useState(1);
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [withdrawalDays, setWithdrawalDays] = useState<number>(0);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  useEffect(() => {
    if (log) {
      setProductName(log.productName || '');
      setCategory(log.category || 'antibiotic');
      setActiveIngredient(log.activeIngredient || '');
      setDosage(log.dosage || '');
      setRoute(log.route || 'ماء الشرب');
      setAgeDays(log.ageDays || 1);
      setDate(log.date || new Date().toISOString().split('T')[0]);
      setReason(log.reason || '');
      setWithdrawalDays(log.withdrawalDays || 0);
      setShowConfirmDelete(false);
    } else if (dayRecordInfo) {
      setProductName(dayRecordInfo.currentMedications || '');
      setCategory('antibiotic');
      setActiveIngredient('');
      setDosage('');
      setRoute('ماء الشرب');
      setAgeDays(dayRecordInfo.ageDays);
      setDate(dayRecordInfo.date || new Date().toISOString().split('T')[0]);
      setReason('');
      setWithdrawalDays(0);
      setShowConfirmDelete(false);
    }
  }, [log, dayRecordInfo]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;

    if (log) {
      const updated: HealthAdministrationLog = {
        ...log,
        productName: productName.trim(),
        category,
        activeIngredient: activeIngredient.trim(),
        dosage: dosage.trim(),
        route,
        ageDays: Number(ageDays),
        date,
        reason: reason.trim() || 'وقائي / علاجي',
        withdrawalDays: Number(withdrawalDays) || 0,
      };
      onSaveLog(updated);
    }

    // Also update Day record if provided
    if (onUpdateDayMedication) {
      onUpdateDayMedication(Number(ageDays), productName.trim());
    }

    onClose();
  };

  const handleDelete = () => {
    if (log && onDeleteLog) {
      onDeleteLog(log.id);
    }
    if (onUpdateDayMedication) {
      onUpdateDayMedication(Number(ageDays), '');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5 text-right relative"
        dir="rtl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                تعديل أو إلغاء العلاج المعطى
              </h3>
              <p className="text-xs text-slate-400">
                عمر {ageDays} يوماً ({date})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">
              اسم العلاج أو المادة المعطاة <span className="text-amber-400">*</span>
            </label>
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="مثال: تولترازوريل، أموكسيسيلين، فيتامين C..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-400">الفئة / النوع</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="antibiotic">مضاد حيوي</option>
                <option value="anticoccidial">مضاد كوكسيديا</option>
                <option value="vitamin">فيتامين ومكمل</option>
                <option value="electrolyte">أملاح وإلكتروليت</option>
                <option value="disinfectant">مطهر ومعقم</option>
                <option value="vaccine">لقاح</option>
                <option value="other">أخرى</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-400">طريقة الإعطاء</label>
              <select
                value={route}
                onChange={(e) => setRoute(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ماء الشرب">ماء الشرب</option>
                <option value="مع العلف">مع العلف</option>
                <option value="رش / سبراي">رش / سبراي</option>
                <option value="حقن">حقن</option>
                <option value="تقطير">تقطير</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-400">الجرعة المحددة</label>
              <input
                type="text"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="مثال: 1 مل/لتر ماء"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-400">فترة السحب (أيام)</label>
              <NumberInput
                min="0"
                value={withdrawalDays}
                onChange={(e) => setWithdrawalDays(Number(e.target.value))}
                placeholder="0"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-400">السبب أو الملاحظة</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="مثال: وقائي للكوكسيديا / علاج إسهالات..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Delete confirmation box */}
          {showConfirmDelete ? (
            <div className="p-3.5 rounded-2xl bg-red-950/40 border border-red-800/80 space-y-2">
              <div className="flex items-center gap-2 text-red-300 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <span>تأكيد إلغاء ومسح العلاج بالكامل؟</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                هل أنت متأكد من مسح هذا العلاج لعدم إعطائه للقطيع؟ سيتم تحديث قراءات السجل اليومي وإلغاء أي فترة سحب مسجلة فوراً.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs transition"
                >
                  نعم، امسح العلاج واضبط القراءات
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfirmDelete(false)}
                  className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
                >
                  تراجع
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(true)}
                className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-red-950/60 text-slate-300 hover:text-red-300 border border-slate-700 hover:border-red-600 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-4 h-4 text-red-400" />
                <span>إلغاء ومسح العلاج</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  إغلاق
                </button>
                <button
                  type="submit"
                  className="py-2.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ التعديل</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
