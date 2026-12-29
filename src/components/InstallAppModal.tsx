import React, { useState, useEffect } from 'react';
import { Download, Smartphone, Apple, Monitor, CheckCircle2, X, ExternalLink, HelpCircle } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [activeDeviceTab, setActiveDeviceTab] = useState<'android' | 'ios' | 'pc'>('android');
  const [installSuccess, setInstallSuccess] = useState<boolean>(false);

  useEffect(() => {
    // Check if app is already running in standalone mode (installed)
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      setIsStandalone(true);
    }

    // Detect device type automatically to show relevant tab
    const userAgent = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(userAgent)) {
      setActiveDeviceTab('ios');
    } else if (/android/.test(userAgent)) {
      setActiveDeviceTab('android');
    } else {
      setActiveDeviceTab('pc');
    }

    // Capture beforeinstallprompt event for 1-click install
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallSuccess(true);
      setDeferredPrompt(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-slate-900 border border-emerald-500/50 rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xl border border-emerald-500/30">
              📲
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg text-white">تثبيت التطبيق على جهازك</h3>
              <p className="text-[11px] text-slate-400">ليعمل كتطبيق مستقل وسريع على الشاشة الرئيسية</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status: Already Installed? */}
        {isStandalone || installSuccess ? (
          <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <strong className="block text-sm text-white">✅ التطبيق مثبت ويعمل بالفعل كبرنامج مستقل!</strong>
              <p className="text-[11px] text-slate-300 mt-0.5">
                يمكنك فتحه في أي وقت مباشرة من شاشة جهازك الرئيسية، كما يدعم حفظ البيانات والعمل السريع.
              </p>
            </div>
          </div>
        ) : deferredPrompt ? (
          /* One-Click Native Install Button (Android / Chrome) */
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/60 via-slate-800 to-emerald-950/60 border border-emerald-500/50 text-center space-y-3">
            <div className="space-y-1">
              <strong className="text-white text-sm block">✨ جهازك يدعم التثبيت المباشر بضغطة واحدة!</strong>
              <p className="text-xs text-slate-300">اضغط على الزر أدناه لإضافة أيقونة التطبيق لشاشة هاتفك فوراً:</p>
            </div>
            <button
              onClick={handleNativeInstall}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition active:scale-95"
            >
              <Download className="w-5 h-5" />
              <span>تثبيت الآن على الهاتف / الكمبيوتر</span>
            </button>
          </div>
        ) : null}

        {/* Device Switcher Tabs */}
        <div className="space-y-3">
          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800 text-xs font-bold">
            <button
              onClick={() => setActiveDeviceTab('android')}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                activeDeviceTab === 'android'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>أندرويد (سامسونج وغيرها)</span>
            </button>

            <button
              onClick={() => setActiveDeviceTab('ios')}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                activeDeviceTab === 'ios'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Apple className="w-4 h-4" />
              <span>آيفون وآيباد (iOS)</span>
            </button>

            <button
              onClick={() => setActiveDeviceTab('pc')}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                activeDeviceTab === 'pc'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="w-4 h-4" />
              <span>كمبيوتر ولابتوب</span>
            </button>
          </div>

          {/* Instructions for Android */}
          {activeDeviceTab === 'android' && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs space-y-3">
              <strong className="text-emerald-400 block text-sm">طريقة التثبيت على هواتف أندرويد (متصفح Chrome):</strong>
              <div className="space-y-2.5 text-slate-300">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                  <span>اضغط على <strong>زر القائمة (الثلاث نقاط ⋮)</strong> في الزاوية العلوية للمتصفح.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                  <span>اضغط على خيار <strong>"تثبيت التطبيق" (Install app)</strong> أو <strong>"إضافة إلى الشاشة الرئيسية" (Add to Home screen)</strong>.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                  <span>اضغط <strong>"تثبيت" (Install)</strong>؛ ستظهر أيقونة التطبيق 🐔 فوراً على شاشة هاتفك مع باقي التطبيقات وتفتح بكامل الشاشة وبدون إعلانات.</span>
                </div>
              </div>
            </div>
          )}

          {/* Instructions for iPhone / Safari */}
          {activeDeviceTab === 'ios' && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs space-y-3">
              <strong className="text-emerald-400 block text-sm">طريقة التثبيت على الآيفون (متصفح Safari):</strong>
              <div className="space-y-2.5 text-slate-300">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                  <span>تأكد من فتح الرابط داخل متصفح <strong>سفاري (Safari)</strong> الأصلي.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                  <span>اضغط على <strong>زر المشاركة (المربع مع سهم للأعلى ⎋)</strong> في أسفل شاشة الهاتف.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                  <span>مرر القائمة للأسفل واضغط على <strong>"إضافة إلى الصفحة الرئيسية" (Add to Home Screen ➕)</strong>.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">4</span>
                  <span>اضغط <strong>"إضافة" (Add)</strong> في أعلى الزاوية، وسيظهر التطبيق كأيقونة مستقلة على شاشتك.</span>
                </div>
              </div>
            </div>
          )}

          {/* Instructions for PC / Laptop */}
          {activeDeviceTab === 'pc' && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs space-y-3">
              <strong className="text-emerald-400 block text-sm">طريقة التثبيت على الكمبيوتر (Windows / Mac):</strong>
              <div className="space-y-2.5 text-slate-300">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</span>
                  <span>في متصفح Chrome أو Edge، انظر إلى شريط العنوان بأعلى الشاشة (بجانب رابط الموقع).</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</span>
                  <span>ستجد أيقونة شاشة كمبيوتر صغيرة أو علامة <strong>(تثبيت التطبيق 🖥️)</strong>، اضغط عليها.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</span>
                  <span>اضغط <strong>"تثبيت" (Install)</strong>، وسيفتح التطبيق فوراً كنافذة برنامج مستقلة على سطح المكتب.</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Benefits of Installing */}
        <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 text-[11px] text-slate-400 space-y-1">
          <strong className="text-slate-300 block">مميزات تثبيت التطبيق على جهازك:</strong>
          <ul className="list-disc list-inside space-y-0.5">
            <li>فتح سريع ومباشر من الشاشة دون كتابة الرابط أو البحث في المتصفح.</li>
            <li>واجهة شاشة كاملة نظيفة بدون شريط عناوين أو أزرار متصفح.</li>
            <li>حفظ البيانات وسجل الوجبات محلياً على جهازك.</li>
          </ul>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
