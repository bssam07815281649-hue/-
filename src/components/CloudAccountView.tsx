import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { 
  Batch, 
  DailyRecord, 
  ExpenseRecord, 
  MortalityRecord, 
  HealthAdministrationLog,
  VaccineScheduleItem,
  DailyTask 
} from '../types/poultry';
import { 
  Cloud, 
  CheckCircle2, 
  RefreshCw, 
  LogOut, 
  Layers, 
  Calendar, 
  Activity, 
  DollarSign, 
  Skull, 
  Pill, 
  ShieldCheck, 
  PlusCircle, 
  Smartphone, 
  Database,
  ArrowRight,
  ExternalLink,
  ChevronLeft,
  Syringe,
  AlertTriangle,
  Clock,
  CheckSquare,
  ChevronDown
} from 'lucide-react';
import { exportAllDataAsJSON, getDailyRecords, getMortalityRecords } from '../lib/storage';

interface CloudAccountViewProps {
  currentUser: User | null;
  batches: Batch[];
  activeBatch: Batch | null;
  records: DailyRecord[];
  expenses: ExpenseRecord[];
  mortalities: MortalityRecord[];
  healthLogs: HealthAdministrationLog[];
  vaccines?: VaccineScheduleItem[];
  tasks?: DailyTask[];
  syncStatus: 'idle' | 'syncing' | 'success' | 'error';
  lastSyncTime?: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onManualSync: () => Promise<void>;
  onSelectBatch: (batchId: string) => void;
  onOpenNewBatchModal: () => void;
  onNavigateTab: (tab: string) => void;
}

export const CloudAccountView: React.FC<CloudAccountViewProps> = ({
  currentUser,
  batches,
  activeBatch,
  records,
  expenses,
  mortalities,
  healthLogs,
  vaccines = [],
  tasks = [],
  syncStatus,
  lastSyncTime,
  onSignIn,
  onSignOut,
  onManualSync,
  onSelectBatch,
  onOpenNewBatchModal,
  onNavigateTab,
}) => {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPreviousBatchesOpen, setIsPreviousBatchesOpen] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await onSignIn();
      setSuccessMessage('تم ربط حسابك بـ Google بنجاح وتمت مزامنة جميع وجباتك الحالية تلقائياً!');
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'فشل تسجيل الدخول بواسطة Google، يرجى المحاولة من جديد.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleManualSyncClick = async () => {
    setIsSyncing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await onManualSync();
      setSuccessMessage('تمت المزامنة السحابية بنجاح! بيانات جميع وجباتك مؤمنة ومحدثة على السحابة.');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(err.message || 'تعذر استكمال المزامنة السحابية.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDownloadBackup = () => {
    try {
      const dataStr = exportAllDataAsJSON();
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `poultry-farm-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-fade-in text-right" dir="rtl">
      {/* View Header */}
      <div className="bg-gradient-to-l from-slate-900 via-slate-800 to-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-2 bg-sky-500" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">
                Google Cloud Sync
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {currentUser ? '🟢 متصل ومحفوظ' : '⚪ وضع محلي (اختياري)'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <Cloud className="w-6 h-6 text-sky-400 inline" />
              <span>حساب Google والمزامنة السحابية</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              ربط الحساب ومزامنة كافة الوجبات وسجلات الأيام والعلاجات لتتمكن من فتح حقل دواجنك من أي جهاز في أي وقت.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigateTab('dashboard')}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5"
            >
              <span>العودة للرئيسية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-950/60 border border-red-800/80 text-red-200 text-xs sm:text-sm flex items-center gap-3">
          <span className="text-lg">⚠️</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-200 text-xs sm:text-sm flex items-center gap-3 shadow-md">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Account Info Section */}
      {currentUser ? (
        /* Connected Google Account Card */
        <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="flex items-center gap-4">
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'Google Account'}
                  className="w-16 h-16 rounded-2xl border-2 border-emerald-400 shadow-lg object-cover"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center shadow-lg">
                  {currentUser.displayName ? currentUser.displayName[0] : 'G'}
                </div>
              )}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black text-white">
                    {currentUser.displayName || 'مربي الدواجن'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">
                    🟢 متصل بالسحابة
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 font-mono">
                  {currentUser.email}
                </p>
                <p className="text-[11px] text-slate-400">
                  معرّف الحساب: <span className="font-mono text-slate-400">{currentUser.uid.substring(0, 12)}...</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleManualSyncClick}
                disabled={isSyncing}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'جاري المزامنة...' : 'مزامنة السحابة الآن 🔄'}</span>
              </button>

              <button
                onClick={handleDownloadBackup}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-semibold transition"
                title="تنزيل نسخة احتياطية من جميع السجلات على جهازك"
              >
                <span>نسخة JSON</span>
              </button>

              <button
                onClick={onSignOut}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-red-950/70 text-slate-300 hover:text-red-300 border border-slate-700 hover:border-red-600 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>

          {/* Sync Stats Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
              <span className="text-slate-400 block">حالة الحفظ السحابي</span>
              <strong className="text-emerald-400 font-bold text-sm flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" />
                <span>مزامنة فورية وتلقائية</span>
              </strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
              <span className="text-slate-400 block">آخر توقيت للمزامنة</span>
              <strong className="text-white font-mono text-sm block">
                {lastSyncTime || 'الآن'}
              </strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1">
              <span className="text-slate-400 block">عدد الوجبات المرتبطة</span>
              <strong className="text-sky-400 font-mono text-sm block">
                {batches.length} وجبات دواجن
              </strong>
            </div>
          </div>
        </div>
      ) : (
        /* Not Connected - Large Google Connect Card */
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-center">
          <div className="max-w-xl mx-auto space-y-3">
            <div className="w-16 h-16 rounded-3xl bg-white mx-auto flex items-center justify-center shadow-xl mb-4">
              <svg className="w-8 h-8" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white">
              زر ربط بكوكل وحفظ الوجبات سحابياً ⚡
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              اربط حسابك لتتمكن من الوصول لجميع وجباتك وسجلاتك من أي هاتف، جهاز لوحي أو كمبيوتر، وحمايتها من الضياع عند مسح المتصفح أو تغيير الجهاز.
            </p>
          </div>

          {/* Features Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-xs text-right">
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
              <strong className="text-emerald-400 block font-bold">📲 كل أجهزتك في وقت واحد</strong>
              <p className="text-slate-400 text-[11px]">سجل من جوالك بالقاعة وافتح من لابتوبك في البيت بنفس البيانات المحدثة.</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
              <strong className="text-sky-400 block font-bold">⚡ ربط فوري وتلقائي</strong>
              <p className="text-slate-400 text-[11px]">أي وجبة أو سجل مدخل حالياً في جهازك سينتقل ويرتبط بحسابك تلقائياً دون أي ضياع.</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
              <strong className="text-amber-400 block font-bold">🔒 اختياري وآمن تماماً</strong>
              <p className="text-slate-400 text-[11px]">التطبيق يواصل عمله بنظام الحفظ المحلي بكل كفاءة حتى بدون تسجيل الدخول.</p>
            </div>
          </div>

          {/* Google Sign In Big Button */}
          <div className="pt-2">
            <button
              onClick={handleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-sm sm:text-base shadow-2xl transition active:scale-95 disabled:opacity-60 ring-4 ring-sky-400/30"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{isSigningIn ? 'جاري الاتصال بـ Google...' : 'زر ربط بكوكل ⚡ (تسجيل الدخول وربط الحساب)'}</span>
            </button>
          </div>
        </div>
      )}

      {/* BATCHES IN ACCOUNT SECTION ("وشنو عنده من وجبات") */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-400" />
              <span>الوجبات المحفوظة في الحساب ({batches.length} وجبات)</span>
            </h2>
            <p className="text-xs text-slate-400">
              قائمة تفصيلية بجميع وجبات الحقل الحالية والسابقة المرتبطة بهذا الحساب
            </p>
          </div>

          <button
            onClick={onOpenNewBatchModal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 self-start sm:self-auto transition shadow-md shadow-emerald-950/50"
          >
            <PlusCircle className="w-4 h-4" />
            <span>إضافة وجبة جديدة</span>
          </button>
        </div>

        {batches.length === 0 ? (
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-3xl text-slate-400 text-xs">
            لا توجد وجبات مسجلة حالياً. اضغط على زر إضافة وجبة جديدة للبدء.
          </div>
        ) : (() => {
          const currentActive = activeBatch || batches[0] || null;
          const previousBatches = currentActive ? batches.filter((b) => b.id !== currentActive.id) : batches;

          return (
            <div className="space-y-4">
              {currentActive && (() => {
                const batchRecords = records.filter((r) => r.batchId === currentActive.id);
                const batchMorts = mortalities.filter((m) => m.batchId === currentActive.id);
                const lastRec = batchRecords.length > 0 ? batchRecords[batchRecords.length - 1] : undefined;
                const ageDays = lastRec ? lastRec.ageDays : (currentActive.arrivalAgeDays || 1);
                const remainingBirds = lastRec ? lastRec.endBirdsCount : currentActive.initialChicksCount;

                return (
                  <div className="p-5 rounded-3xl border bg-slate-900 border-emerald-500/70 shadow-xl shadow-emerald-950/30 ring-1 ring-emerald-500/40 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {currentActive.id}
                          </span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            🟢 الوجبة النشطة (عمر {ageDays} يوم)
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                            الوجبة المفتوحة الآن
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-white">
                          {currentActive.name}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {currentActive.houseId} — السلالة: <strong className="text-slate-200">{currentActive.breed}</strong>
                        </p>
                      </div>

                      <span className="text-xs px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 font-mono text-emerald-400 font-bold shrink-0">
                        ☁️ سحابية
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-2 border-t border-slate-800/80">
                      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
                        <span className="text-slate-400 text-[10px] block">العدد الحالي</span>
                        <strong className="text-white font-mono font-bold text-xs">
                          {remainingBirds.toLocaleString()} طير
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
                        <span className="text-slate-400 text-[10px] block">تاريخ البدء</span>
                        <strong className="text-slate-200 font-mono font-bold text-xs">
                          {currentActive.startDate}
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
                        <span className="text-slate-400 text-[10px] block">السجلات اليومية</span>
                        <strong className="text-sky-300 font-mono font-bold text-xs">
                          {batchRecords.length} يوم
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-0.5">
                        <span className="text-slate-400 text-[10px] block">الهلاكات الكلية</span>
                        <strong className="text-red-400 font-mono font-bold text-xs">
                          {batchMorts.reduce((acc, m) => acc + m.count, 0)} طير
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <span className="text-[11px] text-slate-400">
                        العلف: <strong className="text-slate-300">{currentActive.feedBrand}</strong> — نظام {currentActive.rearingType === 'floor' ? 'أرضي' : 'أقفاص'}
                      </span>
                      <button
                        onClick={() => onNavigateTab('dashboard')}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-md"
                      >
                        <span>متابعة الوجبة الآن</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {previousBatches.length > 0 && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIsPreviousBatchesOpen((prev) => !prev)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-800/60 transition text-right cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        الوجبات السابقة المحفوظة
                      </span>
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 border border-slate-700 shrink-0">
                        {previousBatches.length} وجبة
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
                      <span>{isPreviousBatchesOpen ? 'إخفاء القائمة' : 'عرض القائمة'}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-300 transition-transform duration-200 ${
                          isPreviousBatchesOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isPreviousBatchesOpen && (
                    <div className="border-t border-slate-800 p-2.5 space-y-1.5 bg-slate-950/50 max-h-80 overflow-y-auto">
                      {previousBatches.map((b) => {
                        const batchRecords = getDailyRecords(b.id);
                        const batchMorts = getMortalityRecords(b.id);
                        return (
                          <div
                            key={b.id}
                            className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <strong className="text-xs text-white truncate max-w-[180px] sm:max-w-xs">
                                  {b.name}
                                </strong>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                  {b.id}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                    b.status === 'active'
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  }`}
                                >
                                  {b.status === 'active' ? 'نشطة' : 'سابقة'}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5 font-mono flex-wrap">
                                <span>📅 {b.startDate}</span>
                                <span>•</span>
                                <span>{batchRecords.length} سجل يومي</span>
                                <span>•</span>
                                <span>{batchMorts.reduce((acc, m) => acc + m.count, 0)} هلاك</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onSelectBatch(b.id);
                                onNavigateTab('dashboard');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-600/30 text-slate-200 hover:text-emerald-300 border border-slate-700 text-[11px] font-bold transition shrink-0"
                            >
                              فتح
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* COMMITMENTS & OBLIGATIONS SECTION ("وشنو عنده من التزامات") */}
      {activeBatch && (
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  سجل الالتزامات والمهام
                </span>
                <span className="text-xs text-slate-400">الوجبة الحالية: {activeBatch.name}</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white mt-1 flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-amber-400" />
                <span>الالتزامات والمهام والتحصينات المستحقة للقطيع</span>
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigateTab('health_program')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-800/50 text-xs font-bold transition flex items-center gap-1.5"
              >
                <Syringe className="w-3.5 h-3.5" />
                <span>البرنامج الصحي</span>
              </button>
              <button
                onClick={() => onNavigateTab('daily_tasks')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-800/50 text-xs font-bold transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>جدول المهام</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Vaccine Commitments */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                  <Syringe className="w-4 h-4" />
                  <span>التزامات اللقاحات</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                  {vaccines.filter((v) => v.status !== 'completed').length} متبقي
                </span>
              </div>

              {vaccines.filter((v) => v.status !== 'completed').length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  ✅ جميع اللقاحات المجدولة مكتملة!
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {vaccines
                    .filter((v) => v.status !== 'completed')
                    .slice(0, 4)
                    .map((v) => (
                      <div key={v.id} className="p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <strong className="text-white font-bold truncate max-w-[130px]">{v.vaccineName}</strong>
                          <span className="text-[10px] text-emerald-400 font-mono font-bold">عمر {v.recommendedAgeDays} يوم</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{v.diseaseTargetArabic || v.diseaseTarget}</span>
                          <span className="text-slate-500 font-mono">{v.route}</span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* 2. Medical Treatments & Withdrawal Period Commitments */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                  <Pill className="w-4 h-4" />
                  <span>أمان الأدوية وفترة السحب</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-800">
                  {healthLogs.filter((l) => (l.withdrawalDays || 0) > 0).length} تنبيه
                </span>
              </div>

              {healthLogs.filter((l) => (l.withdrawalDays || 0) > 0).length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  🟢 لا توجد أدوية بفترات سحب نشطة حالياً.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {healthLogs
                    .filter((l) => (l.withdrawalDays || 0) > 0)
                    .slice(0, 4)
                    .map((l) => (
                      <div key={l.id} className="p-2 rounded-xl bg-slate-950/80 border border-rose-900/40 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <strong className="text-rose-200 font-bold truncate max-w-[120px]">{l.productName}</strong>
                          <span className="text-[10px] text-rose-400 font-mono font-bold bg-rose-950 px-1.5 py-0.5 rounded">
                            سحب: {l.withdrawalDays} أيام
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate">
                          أُعطي بعمر {l.ageDays} يوماً — يمنع البيع قبل انتهاء فترة الأمان
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* 3. Daily Tasks & Inspection Commitments */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sky-400 font-bold text-xs">
                  <CheckSquare className="w-4 h-4" />
                  <span>الواجبات اليومية</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-950 text-sky-300 border border-sky-800">
                  {tasks.filter((t) => !t.completed).length} قيد الإنجاز
                </span>
              </div>

              {tasks.filter((t) => !t.completed).length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  ✨ تم إنجاز جميع مهام اليوم بنجاح!
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {tasks
                    .filter((t) => !t.completed)
                    .slice(0, 4)
                    .map((t) => (
                      <div key={t.id} className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-0.5">
                        <strong className="text-slate-200 font-semibold block truncate">{t.title}</strong>
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span>
                            {t.category === 'water' ? '💧 ماء الشرب' : t.category === 'feed' ? '🌾 العلف' : t.category === 'health' ? '🩺 صحي' : t.category === 'environment' ? '🌡️ بيئة' : '📋 تدقيق'}
                          </span>
                          <span className="font-mono text-amber-400">واجب اليوم</span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* 4. Financial Obligations & Costs */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                  <DollarSign className="w-4 h-4" />
                  <span>المصروفات والتكاليف</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800">
                  {expenses.filter((e) => e.batchId === activeBatch.id).length} قيود
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <span className="text-[11px] text-slate-400 block">إجمالي تكاليف الوجبة المسجلة</span>
                <strong className="text-white font-mono font-black text-lg block">
                  {expenses
                    .filter((e) => e.batchId === activeBatch.id)
                    .reduce((sum, e) => sum + e.totalPrice, 0)
                    .toLocaleString()}{' '}
                  <span className="text-xs text-amber-400 font-normal">د.ع</span>
                </strong>
                <button
                  onClick={() => onNavigateTab('expenses')}
                  className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white border border-slate-800 text-[11px] font-bold transition flex items-center justify-center gap-1"
                >
                  <span>عرض التفاصيل المالية</span>
                  <ChevronLeft className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
