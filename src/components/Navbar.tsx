import React from 'react';
import { Batch, DailyRecord, FarmSettings } from '../types/poultry';
import { Zap, Menu, X, WifiOff, RefreshCw, CloudUpload, CheckCircle2 } from 'lucide-react';

interface NavbarProps {
  batches: Batch[];
  activeBatch: Batch | null;
  todayRecord: DailyRecord | undefined;
  settings: FarmSettings;
  onSelectBatch: (id: string) => void;
  onOpenNewBatchModal: () => void;
  onOpenQuickLogModal: () => void;
  onOpenMorningReport: () => void;
  onOpenEveningClose: () => void;
  onOpenInstallModal?: () => void;
  onNavigateTab?: (tab: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeTab: string;
  totalActiveAlertsCount?: number;
  currentUser?: any;
  onOpenAuthModal?: () => void;
  syncStatus?: 'idle' | 'syncing' | 'success' | 'error';
  isOnline?: boolean;
  pendingSyncCount?: number;
  onManualSync?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeBatch,
  todayRecord,
  settings,
  onOpenQuickLogModal,
  sidebarOpen,
  setSidebarOpen,
  syncStatus = 'idle',
  isOnline = true,
  pendingSyncCount = 0,
  onManualSync,
}) => {
  const currentAge = todayRecord ? todayRecord.ageDays : (activeBatch ? 1 : null);

  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 text-white px-3 sm:px-4 py-2.5">
      <div className="flex items-center justify-between gap-2 sm:gap-3 max-w-7xl mx-auto">
        {/* App Title & Mobile menu button & Batch details */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 focus:outline-none transition shrink-0"
            aria-label="القائمة"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-2xl select-none shrink-0">🐔</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="font-black text-xs sm:text-base leading-tight text-emerald-400 truncate">
                  {settings.farmName || 'خبير ومربي الدجاج اللاحم'}
                </h1>
                {activeBatch && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800 font-mono font-bold shrink-0">
                    {activeBatch.id}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 truncate mt-0.5">
                {activeBatch ? (
                  <>
                    <span className="text-amber-300 font-bold">
                      {currentAge ? `يوم ${currentAge}` : 'الوجبة الحالية'}
                    </span>
                    <span className="text-slate-600 hidden xs:inline">•</span>
                    <span className="text-slate-300 hidden sm:inline truncate">
                      {activeBatch.name}
                    </span>
                  </>
                ) : (
                  <span>إدارة الحقول ومتابعة القطعان</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons: Sync Status + Quick Record */}
        <div className="flex items-center gap-2 shrink-0">
          {onManualSync && (
            <button
              type="button"
              onClick={onManualSync}
              disabled={syncStatus === 'syncing'}
              className={`h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition active:scale-95 shrink-0 cursor-pointer ${
                !isOnline
                  ? 'bg-amber-950/70 border-amber-500/60 text-amber-300'
                  : pendingSyncCount > 0
                  ? 'bg-cyan-950/80 border-cyan-500/60 text-cyan-200 hover:bg-cyan-900/70'
                  : syncStatus === 'syncing'
                  ? 'bg-slate-800 border-cyan-500/50 text-cyan-300'
                  : 'bg-slate-800/80 border-emerald-600/40 text-emerald-300 hover:bg-slate-800'
              }`}
              title={!isOnline ? 'تعمل الآن بدون نت — التعديلات تُحفظ على الجهاز' : 'اضغط لمزامنة التعديلات مع السحابة'}
            >
              {syncStatus === 'syncing' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span className="hidden xs:inline">مزامنة...</span>
                </>
              ) : !isOnline ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  <span>{pendingSyncCount > 0 ? `بانتظار النت (${pendingSyncCount})` : 'بدون نت'}</span>
                </>
              ) : pendingSyncCount > 0 ? (
                <>
                  <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                  <span>رفع ({pendingSyncCount})</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">متزامن</span>
                </>
              )}
            </button>
          )}

          <button
            onClick={onOpenQuickLogModal}
            className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-slate-950 font-black rounded-2xl shadow-lg shadow-amber-500/25 transition shrink-0 group relative"
            title="تسجيل يوم فوري"
            aria-label="تسجيل يوم فوري"
          >
            <Zap className="w-5 h-5 sm:w-6 sm:h-6 fill-current transition group-hover:scale-110" />
            <span className="sr-only">تسجيل يوم فوري</span>
          </button>
        </div>
      </div>
    </header>
  );
};
