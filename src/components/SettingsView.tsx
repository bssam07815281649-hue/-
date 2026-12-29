import React, { useState } from 'react';
import { FarmSettings, BreedType } from '../types/poultry';
import { User as FirebaseUser } from 'firebase/auth';
import {
  exportAllDataAsJSON,
  importDataFromJSON,
  seedInitialDataIfNeeded
} from '../lib/storage';
import {
  Settings,
  Save,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Building,
  User,
  DollarSign,
  Cloud,
  LogOut,
  ShieldCheck
} from 'lucide-react';

interface SettingsViewProps {
  settings: FarmSettings;
  onSaveSettings: (s: FarmSettings) => void;
  onRefreshAllData: () => void;
  currentUser?: FirebaseUser | null;
  onOpenAuthModal?: () => void;
  onSignIn?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onManualSync?: () => Promise<void>;
  syncStatus?: 'idle' | 'syncing' | 'success' | 'error';
  lastSyncTime?: string | null;
  onNavigateTab?: (tab: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onRefreshAllData,
  currentUser,
  onOpenAuthModal,
  onSignIn,
  onSignOut,
  onManualSync,
  syncStatus = 'idle',
  lastSyncTime,
  onNavigateTab,
}) => {
  const [farmName, setFarmName] = useState<string>(settings.farmName);
  const [ownerName, setOwnerName] = useState<string>(settings.ownerName);
  const [currency, setCurrency] = useState<string>(settings.currency);
  const [currencySymbol, setCurrencySymbol] = useState<string>(settings.currencySymbol);
  const [defaultBreed, setDefaultBreed] = useState<BreedType>(settings.defaultBreed);
  const [phone, setPhone] = useState<string>(settings.phone || '');
  const [address, setAddress] = useState<string>(settings.address || '');

  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState<boolean>(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleSuccess, setGoogleSuccess] = useState<string | null>(null);

  const handleOpenAuthModal = () => {
    if (onOpenAuthModal) {
      onOpenAuthModal();
    } else {
      handleGoogleConnect();
    }
  };

  const handleGoogleConnect = async () => {
    setIsConnectingGoogle(true);
    setGoogleError(null);
    setGoogleSuccess(null);
    try {
      if (onSignIn) {
        await onSignIn();
        setGoogleSuccess('تم ربط حساب كوكل بنجاح ومزامنة جميع وجباتك وسجلاتك سحابياً!');
        setTimeout(() => setGoogleSuccess(null), 5000);
      } else if (onOpenAuthModal) {
        onOpenAuthModal();
      }
    } catch (err: any) {
      console.error(err);
      if (err?.code === 'auth/popup-blocked' || err?.message?.includes('popup')) {
        setGoogleError('⚠️ متصفحك حظر النافذة المنبثقة لـ Google تلقائياً. يرجى الضغط على زر (فتح نافذة الربط) بالأسفل أو السماح بالنوافذ المنبثقة.');
      } else {
        setGoogleError(err.message || 'حدث خطأ أثناء محاولة ربط حساب كوكل، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: FarmSettings = {
      farmName,
      ownerName,
      currency,
      currencySymbol,
      defaultBreed,
      temperatureUnit: 'C',
      phone,
      address,
    };
    onSaveSettings(updated);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleExportJSON = () => {
    const jsonStr = exportAllDataAsJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `نسخة_احتياطية_حقول_الدواجن_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const success = importDataFromJSON(reader.result as string);
        if (success) {
          setImportStatus('تمت استعادة البيانات والوجبات بنجاح!');
          onRefreshAllData();
        } else {
          setImportStatus('فشل قراءة الملف؛ يرجى التأكد من صحة ملف JSON.');
        }
      } catch (err) {
        setImportStatus('خطأ في استيراد البيانات.');
      }
    };
    reader.readAsText(file);
  };

  const handleReSeed = () => {
    if (confirm('هل ترغب في إعادة تحميل بيانات الوجبة التجريبية القياسية؟')) {
      localStorage.clear();
      seedInitialDataIfNeeded();
      onRefreshAllData();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <span>⚙️ إعدادات الحقل والنسخ الاحتياطي الدائم</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          تخصيص هوية المزرعة، العملة الافتراضية، حفظ واستعادة النسخ الاحتياطية بدون فقدان للبيانات.
        </p>
      </div>

      {isSaved && (
        <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>تم حفظ الإعدادات بنجاح!</span>
        </div>
      )}

      {/* Google Cloud Account & Sync Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-md">
              <svg className="w-7 h-7" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  حساب Google والنسخ الاحتياطي السحابي
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  currentUser
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  {currentUser ? 'متصل سحابياً' : 'اختياري (غير متصل)'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {currentUser
                  ? `الحساب المرتبط: ${currentUser.email} — يتم حفظ وتأمين سجلاتك تلقائياً.`
                  : 'يمكنك ربط الحساب اختيارياً بحساب Google لحفظ وتأمين جميع وجباتك وسجلاتك سحابياً والوصول إليها من أي جهاز.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!currentUser ? (
              <button
                type="button"
                onClick={handleGoogleConnect}
                disabled={isConnectingGoogle}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs sm:text-sm shadow-md transition active:scale-95 flex items-center gap-2 shrink-0 disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>{isConnectingGoogle ? 'جاري الاتصال...' : 'ربط الحساب عبر Google'}</span>
              </button>
            ) : (
              <>
                {onManualSync && (
                  <button
                    type="button"
                    onClick={() => onManualSync()}
                    disabled={syncStatus === 'syncing'}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                    <span>مزامنة النسخة السحابية الآن 🔄</span>
                  </button>
                )}
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('cloud_account')}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    <Cloud className="w-3.5 h-3.5 text-sky-400" />
                    <span>صفحة السحابة والوجبات</span>
                  </button>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => onSignOut()}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-red-950/70 text-slate-300 hover:text-red-300 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>خروج</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Error / Success messages */}
        {googleError && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 text-red-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{googleError}</span>
          </div>
        )}
        {googleSuccess && (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-600 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{googleSuccess}</span>
          </div>
        )}

        {/* Step-by-Step Connection & Backup Plan (خطة الإضافة والربط) */}
        {!currentUser && (
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs space-y-2">
            <span className="font-bold text-sky-300 block text-xs">
              📋 خطة ربط حساب كوكل والنسخ الاحتياطي (3 خطوات سهلة):
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-slate-300 text-[11px]">
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="font-bold text-sky-400 block">1. الضغط على زر الربط</span>
                <p className="text-slate-400">اضغط على زر (زر ربط بكوكل ⚡) أعلاه واختر حساب Gmail الخاص بك.</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="font-bold text-emerald-400 block">2. حفظ وترحيل فوري</span>
                <p className="text-slate-400">تُنقل كافة الوجبات والسجلات المدخلة في جهازك وترتبط بحسابك تلقائياً دون أي ضياع.</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <span className="font-bold text-amber-400 block">3. فتح الحقل من أي جهاز</span>
                <p className="text-slate-400">افتح التطبيق من هاتفك في القاعة أو لابتوبك وسجل الدخول لتجد كل بياناتك فوراً.</p>
              </div>
            </div>
          </div>
        )}

        {currentUser && lastSyncTime && (
          <div className="text-[11px] text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-2">
            <span>حالة النسخ السحابي: <strong className="text-emerald-400">مفعلة وتلقائية</strong></span>
            <span>آخر مزامنة ناجحة: <strong className="text-slate-200 font-mono">{lastSyncTime}</strong></span>
          </div>
        )}
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-slate-800 pb-3">
          <Building className="w-4 h-4 text-emerald-400" />
          <span>معلومات وهوية المزرعة والعملة</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">اسم المزرعة / الحقل</label>
            <input
              type="text"
              required
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">اسم المربي / مدير الحقل</label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">العملة والرمز الافتراضي</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                placeholder="IQD"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
              />
              <input
                type="text"
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                placeholder="د.ع"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">السلالة الافتراضية المفضلة</label>
            <select
              value={defaultBreed}
              onChange={(e) => setDefaultBreed(e.target.value as BreedType)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="Ross 308">روز 308 (Ross 308)</option>
              <option value="Cobb 500">كب 500 (Cobb 500)</option>
              <option value="Hubbard">هابرد (Hubbard)</option>
              <option value="Arbor Acres">أربور إيكرز (Arbor Acres)</option>
              <option value="سلالة محلية / أخرى">سلالة محلية / أخرى</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">رقم الهاتف</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">العنوان / المنطقة</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            type="submit"
            className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition active:scale-95"
          >
            حفظ التغييرات
          </button>
        </div>
      </form>

      {/* Backup and Restore Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-5">
        <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-slate-800 pb-3">
          <Download className="w-4 h-4 text-emerald-400" />
          <span>النسخ الاحتياطي واستعادة البيانات (Cloud & Offline Backup)</span>
        </h3>

        {/* 1. Google Cloud Backup Card (النسخ الاحتياطي السحابي عبر كوكل) */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-sky-500/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-md">
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>
              <div>
                <strong className="text-white text-xs sm:text-sm font-bold block">
                  النسخ الاحتياطي السحابي عبر كوكل Google (تلقائي وآمن)
                </strong>
                <p className="text-[11px] text-slate-300">
                  {currentUser
                    ? `مرتبط بحساب: ${currentUser.email} — يتم حفظ جميع وجباتك وسجلاتك وتحديثها في السحابة فورياً.`
                    : 'اربط بحساب Google ليتم حفظ جميع وجباتك وسجلاتك تلقائياً دون الحاجة لتصدير ملفات يدوياً.'}
                </p>
              </div>
            </div>

            <div className="shrink-0">
              {!currentUser ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGoogleConnect}
                    disabled={isConnectingGoogle}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-black text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 ring-2 ring-sky-400 disabled:opacity-50"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>{isConnectingGoogle ? 'جاري الاتصال...' : 'ربط بكوكل للنسخ السحابي ⚡'}</span>
                  </button>
                  {onOpenAuthModal && (
                    <button
                      type="button"
                      onClick={onOpenAuthModal}
                      className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-xs font-bold transition active:scale-95"
                    >
                      <span>فتح النافذة 🪟</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onManualSync && onManualSync()}
                  disabled={syncStatus === 'syncing'}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>مزامنة النسخة السحابية الآن 🔄</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2. Manual JSON Backup */}
        <div className="space-y-3 pt-1 border-t border-slate-800/80">
          <div>
            <strong className="text-white text-xs font-bold block">
              النسخ الاحتياطي اليدوي (ملف JSON محلي)
            </strong>
            <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
              يمكنك أيضاً تنزيل ملف نسخة احتياطية على هاتفك أو كمبيوترك بصيغة JSON واستعادتها في أي وقت بدون إنترنت.
            </p>
          </div>

          {importStatus && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-emerald-300 font-bold">
              {importStatus}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleExportJSON}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 font-bold text-xs flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>تصدير نسخة احتياطية كاملة (JSON)</span>
            </button>

            <label className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center gap-2 cursor-pointer transition">
              <Upload className="w-4 h-4 text-cyan-400" />
              <span>استعادة نسخة احتياطية من ملف (JSON)</span>
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>

            <button
              onClick={handleReSeed}
              className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-400 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition ml-auto"
              title="إعادة تحميل الوجبة التجريبية القياسية"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة تهيئة البيانات التجريبية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
