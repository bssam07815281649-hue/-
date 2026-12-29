import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { 
  Cloud, 
  CheckCircle2, 
  RefreshCw, 
  LogOut, 
  ShieldCheck, 
  Smartphone, 
  Database,
  X,
  AlertCircle
} from 'lucide-react';

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onManualSync: () => Promise<void>;
  syncStatus: 'idle' | 'syncing' | 'success' | 'error';
  lastSyncTime?: string | null;
  batchesCount: number;
  isAuthVerified?: boolean;
  onReauthSafe?: () => Promise<void>;
}

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSignIn,
  onSignOut,
  onManualSync,
  syncStatus,
  lastSyncTime,
  batchesCount,
  isAuthVerified = true,
  onReauthSafe,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await onSignIn();
    } catch (err: any) {
      const code = err?.code || '';
      const msg = err?.message || '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        msg.includes('popup-closed-by-user') ||
        msg.includes('cancelled-popup-request')
      ) {
        setErrorMessage('تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية. اضغط الزر مرة أخرى وأكمل اختيار حساب Google.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        console.error(err);
        setErrorMessage('⚠️ متصفحك حظر فتح نافذة Google المنبثقة تلقائياً. يرجى الضغط على إشعار الحظر بشريط المتصفح والسماح بالنوافذ المنبثقة (Allow Popups) لإتمام الربط.');
      } else {
        console.error(err);
        setErrorMessage(msg || 'حدث خطأ أثناء الاتصال بحساب Google، يرجى المحاولة من جديد.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    setIsLoading(true);
    try {
      await onSignOut();
      onClose();
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncNow = async () => {
    setIsLoading(true);
    try {
      await onManualSync();
    } catch (err: any) {
      setErrorMessage(err.message || 'فشلت المزامنة');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-7 space-y-6 text-right relative overflow-hidden"
        dir="rtl"
      >
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-sky-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-sky-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                حساب Google والمزامنة السحابية
              </h3>
              <p className="text-xs text-slate-400">
                حفظ بيانات الحقل والدخول من أي جهاز في أي وقت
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

        {errorMessage && (
          <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/80 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {currentUser ? (
          /* User is Signed In */
          <div className="space-y-5">
            {!isAuthVerified && (
              <div className="p-3.5 rounded-2xl bg-amber-950/50 border border-amber-500/60 text-xs text-amber-100 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>جلسة Google تحتاج تأكيد سريع لتفعيل المشاركة المباشرة</span>
                </div>
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  بياناتك المحلية محفوظة بالكامل ولن يُحذف أي سجل. اضغط الزر أدناه لتجديد الاتصال بحساب Google.
                </p>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={async () => {
                    setIsLoading(true);
                    setErrorMessage(null);
                    try {
                      if (onReauthSafe) {
                        await onReauthSafe();
                      } else {
                        await onSignIn();
                      }
                    } catch (err: any) {
                      setErrorMessage(err?.message || 'تعذر تجديد جلسة Google.');
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 shadow transition cursor-pointer"
                >
                  <span>{isLoading ? 'جاري تجديد الاتصال...' : 'تجديد تسجيل الدخول بحساب Google الآن'}</span>
                </button>
              </div>
            )}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center gap-3">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Google User'}
                    className="w-12 h-12 rounded-full border-2 border-emerald-500/60 shadow-md object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-lg">
                    {currentUser.displayName ? currentUser.displayName[0] : 'G'}
                  </div>
                )}
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-white">{currentUser.displayName || 'مربي الدواجن'}</h4>
                    {isAuthVerified ? (
                      <span className="text-[10px] px-2 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                        🟢 متصل
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.2 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                        يحتاج تأكيد
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 font-mono">{currentUser.email}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>البيانات المدخلة مرتبطة تلقائياً بالسحابة</span>
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {batchesCount} وجبات محفوظة
                </span>
              </div>

              {lastSyncTime && (
                <div className="text-[11px] text-slate-400 text-left" dir="ltr">
                  Last cloud sync: <span className="text-slate-300">{lastSyncTime}</span>
                </div>
              )}
            </div>

            {/* Sync Status Feedback */}
            <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>حماية ومزامنة آنية مستمرة</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                أي تسجيل جديد للوزن، العلف، الماء، الهلاكات أو تعديل للعلاجات يتم حفظه سحابياً على الفور. يمكنك فتح التطبيق من هاتفك أو أي جهاز آخر وتسجيل الدخول بنفس الجيميل لتجد بياناتك جاهزة فوراً.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                onClick={handleSyncNow}
                disabled={isLoading}
                className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40 transition"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span>{isLoading ? 'جاري المزامنة...' : 'مزامنة السحابة الآن'}</span>
              </button>

              <button
                onClick={handleSignOut}
                disabled={isLoading}
                className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-red-950/60 text-slate-300 hover:text-red-300 border border-slate-700 hover:border-red-600 active:scale-95 transition text-xs font-semibold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        ) : (
          /* User is NOT Signed In */
          <div className="space-y-5">
            {/* Value Proposition Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-1">
                  <Smartphone className="w-4 h-4" />
                </div>
                <strong className="text-white block">أي جهاز وفي أي وقت</strong>
                <p className="text-[11px] text-slate-400">
                  افتح حقل دواجنك من جوالك في القاعة أو لابتوبك في البيت بنفس الحساب.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
                <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center mb-1">
                  <Database className="w-4 h-4" />
                </div>
                <strong className="text-white block">ربط تلقائي للبيانات</strong>
                <p className="text-[11px] text-slate-400">
                  جميع الوجبات والسجلات المدخلة حالياً في جهازك ستنتقل وترتبط بحسابك تلقائياً دون أي ضياع.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
              💡 <strong>ملاحظة:</strong> تسجيل الدخول <strong>اختياري تماماً</strong>. التطبيق يعمل بكل كفاءة ويحفظ محلياً حتى في حال عدم تسجيل الدخول.
            </div>

            {/* Google Sign-In Button */}
            <button
              onClick={handleSignIn}
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 active:scale-98 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 shadow-xl transition"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isLoading ? 'جاري الاتصال بـ Google...' : 'زر ربط بكوكل ⚡ (تسجيل الدخول بحساب Google)'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
