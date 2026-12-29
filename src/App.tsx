import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Batch,
  DailyRecord,
  ExpenseRecord,
  MortalityRecord,
  HealthEvent,
  DailyTask,
  VaccineScheduleItem,
  WeightRecord,
  DecisionRecord,
  SaleRecord,
  FarmSettings,
  ChatMessage,
  RecordActionProposal,
  HealthAdministrationLog,
  HealthProductItem,
  DiseaseMemoryRecord,
  ConsumptionRecord,
  SaleInvoice,
  ManureSaleRecord,
  CrateBundleItem,
} from './types/poultry';
import {
  seedInitialDataIfNeeded,
  getBatches,
  getActiveBatchId,
  setActiveBatchId,
  saveBatch,
  activateNewBatch,
  deleteBatch,
  resetWithFreshBatch,
  getDailyRecords,
  saveDailyRecord,
  getExpenses,
  saveExpense,
  deleteExpense,
  getMortalityRecords,
  saveMortalityRecord,
  deleteMortalityRecord,
  deleteDailyRecordCompletely,
  sanitizeBatchRecords,
  getHealthEvents,
  saveHealthEvent,
  resolveHealthEvent,
  getDailyTasks,
  saveDailyTasks,
  deleteDailyTask,
  regenerateDailyTasks,
  toggleTask,
  getVaccines,
  saveVaccine,
  deleteVaccine,
  getWeightRecords,
  saveWeightRecord,
  getDecisions,
  saveDecision,
  saveSale,
  getConsumptionRecords,
  saveConsumptionRecord,
  deleteConsumptionRecord,
  getSaleInvoices,
  saveSaleInvoice,
  deleteSaleInvoice,
  getManureSales,
  saveManureSale,
  deleteManureSale,
  completeAndArchiveBatch,
  getSettings,
  saveSettings,
  updateBatchName,
  updateBatchArrivalDateTime,
  applyBulkDailyUpdates,
  distributeFeedIntakeAcrossDays,
  distributeWaterIntakeAcrossDays,
  getResolvedAlertIds,
  getChatMessages,
  saveChatMessage,
  updateChatMessageAction,
  clearChatMessages,
  getHealthAdministrationLogs,
  saveHealthAdministrationLog,
  deleteHealthAdministrationLog,
  getHealthProducts,
  saveHealthProduct,
  getDiseaseMemory,
  saveDiseaseMemory,
  exportAllDataAsJSON,
  importDataFromJSON,
  clearAllFarmData,
  saveUserDataToCache,
  getUserDataFromCache,
  updateDailyRecordMedications,
  removeTreatmentFromDay,
  touchLocalLastModified,
  getLocalLastModifiedTimestamp,
  isBatchRecordsLocked,
  setBatchRecordsLock,
  setBatchChatControlLock,
  applyRemoteSharedBatchPackage,
  markSharedBatchPendingSync,
  isSharedBatchPendingSync,
  getPendingSharedBatchesCount,
  saveBatchFeedEvents,
  saveBatchWaterEvents,
} from './lib/storage';
import {
  subscribeToSharedBatch,
  syncSharedBatchNow,
  flushAllPendingSharedBatches,
  normalizeShareCode
} from './lib/batchShareService';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  signInWithGoogle,
  isPopupCancelError,
  logOut,
  uploadFarmDataToCloud,
  fetchFarmDataFromCloud,
  testConnection,
  CloudSyncData
} from './lib/firebase';
import { GoogleAuthModal } from './components/GoogleAuthModal';
import { WeatherAlertsCard } from './components/WeatherAlertsCard';
import { LoginScreen } from './components/LoginScreen';

import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { HealthProgramView } from './components/HealthProgramView';
import { TodayCompanionView } from './components/TodayCompanionView';
import { DailyLogView } from './components/DailyLogView';
import { MortalityView } from './components/MortalityView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { ExpensesView } from './components/ExpensesView';
import { ChatAssistantView } from './components/ChatAssistantView';
import { ChartsView } from './components/ChartsView';
import { TimelineView } from './components/TimelineView';
import { SalesEconomicsView } from './components/SalesEconomicsView';
import { FinalReportView } from './components/FinalReportView';
import { AcademyView } from './components/AcademyView';
import { BatchComparisonView } from './components/BatchComparisonView';
import { EnvironmentView } from './components/EnvironmentView';
import { LightingProgramView } from './components/LightingProgramView';
import { FeedWaterView } from './components/FeedWaterView';
import { VaccinesMedicationsView } from './components/VaccinesMedicationsView';
import { WeightsAnalyticsView } from './components/WeightsAnalyticsView';
import { PerformanceKPIsView } from './components/PerformanceKPIsView';
import { BatchManagementView } from './components/BatchManagementView';
import { SettingsView } from './components/SettingsView';
import { AlertsView } from './components/AlertsView';
import { DailyTasksView } from './components/DailyTasksView';
import {
  QuickLogModal,
  MorningReportModal,
  EveningCloseModal,
  WhyModal,
  NewBatchModal
} from './components/Modals';
import { InstallAppModal } from './components/InstallAppModal';
import { CloudAccountView } from './components/CloudAccountView';

export default function App() {
  // Local session recovery tokens
  const savedUid = localStorage.getItem('poultry_saved_user_uid');
  const savedGuest = localStorage.getItem('poultry_guest_mode') === 'true';
  const savedSessionActive = localStorage.getItem('poultry_session_active') === 'true';
  const initialBatches = getBatches();
  const hasLocalData = initialBatches.length > 0;
  const hasValidSession = Boolean(savedSessionActive || savedGuest || savedUid || hasLocalData);

  // Cached user for immediate offline view without waiting for Firebase
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (savedUid && (savedSessionActive || !savedGuest)) {
      return {
        uid: savedUid,
        email: localStorage.getItem('poultry_saved_user_email') || '',
        displayName: localStorage.getItem('poultry_saved_user_name') || 'مربي الدواجن',
      } as unknown as User;
    }
    return null;
  });

  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    return savedGuest || (!savedUid && hasLocalData);
  });

  // Real Firebase Auth session indicator (distinct from cached localStorage profile)
  const [realFirebaseUid, setRealFirebaseUid] = useState<string | null>(() => auth.currentUser?.uid || null);

  // Never block UI if the user already has an active session or local batches
  const [authLoading, setAuthLoading] = useState<boolean>(() => {
    return !hasValidSession;
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => {
    const sharedCount = getPendingSharedBatchesCount();
    const personalPending =
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('poultry_pending_cloud_sync') === 'true'
        ? 1
        : 0;
    return sharedCount > 0 ? sharedCount : personalPending;
  });
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() => {
    return localStorage.getItem('poultry_last_sync_time') || null;
  });

  // Main State - INITIALIZED DIRECTLY FROM LOCALSTORAGE (Instant 0ms boot!)
  const [batches, setBatches] = useState<Batch[]>(() => initialBatches);
  const [activeBatchId, setActiveBatchIdState] = useState<string | null>(() => {
    return getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
  });
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [lockToast, setLockToast] = useState<string | null>(null);
  const lockToastTimerRef = useRef<number | null>(null);

  // Batch-specific state (Loaded immediately so no blank frames or reload delays)
  const [records, setRecords] = useState<DailyRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getDailyRecords(id) : [];
  });
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getExpenses(id) : [];
  });
  const [mortalities, setMortalities] = useState<MortalityRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getMortalityRecords(id) : [];
  });
  const [healthEvents, setHealthEvents] = useState<HealthEvent[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getHealthEvents(id) : [];
  });
  const [tasks, setTasks] = useState<DailyTask[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    const todayStr = new Date().toISOString().split('T')[0];
    return id ? getDailyTasks(id, todayStr) : [];
  });
  const [vaccines, setVaccines] = useState<VaccineScheduleItem[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getVaccines(id) : [];
  });
  const [weights, setWeights] = useState<WeightRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getWeightRecords(id) : [];
  });
  const [decisions, setDecisions] = useState<DecisionRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getDecisions(id) : [];
  });
  const [settings, setSettings] = useState<FarmSettings>(() => getSettings());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return getChatMessages(id || undefined);
  });
  const [healthLogs, setHealthLogs] = useState<HealthAdministrationLog[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getHealthAdministrationLogs(id) : [];
  });
  const [healthProducts, setHealthProducts] = useState<HealthProductItem[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getHealthProducts(id) : [];
  });
  const [diseaseMemory, setDiseaseMemory] = useState<DiseaseMemoryRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getDiseaseMemory(id) : [];
  });
  const [consumptions, setConsumptions] = useState<ConsumptionRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getConsumptionRecords(id) : [];
  });
  const [saleInvoices, setSaleInvoices] = useState<SaleInvoice[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getSaleInvoices(id) : [];
  });
  const [manureSales, setManureSales] = useState<ManureSaleRecord[]>(() => {
    const id = getActiveBatchId() || (initialBatches.length > 0 ? initialBatches[0].id : null);
    return id ? getManureSales(id) : [];
  });

  // Modals state
  const [isQuickLogOpen, setIsQuickLogOpen] = useState<boolean>(false);
  const [isMorningReportOpen, setIsMorningReportOpen] = useState<boolean>(false);
  const [isEveningCloseOpen, setIsEveningCloseOpen] = useState<boolean>(false);
  const [isNewBatchModalOpen, setIsNewBatchModalOpen] = useState<boolean>(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [whyModalData, setWhyModalData] = useState<{ isOpen: boolean; title: string; reason: string }>({
    isOpen: false,
    title: '',
    reason: '',
  });

  // Debounced Auto-sync reference
  const syncDebounceTimerRef = useRef<any>(null);
  const liveShareDebounceRef = useRef<number | null>(null);
  const isApplyingRemoteShareRef = useRef<boolean>(false);
  const lastKnownShareRevisionRef = useRef<Record<string, number>>({});

  const refreshPendingSyncCount = useCallback(() => {
    const sharedCount = getPendingSharedBatchesCount();
    const personalPending = localStorage.getItem('poultry_pending_cloud_sync') === 'true' ? 1 : 0;
    setPendingSyncCount(sharedCount > 0 ? sharedCount : personalPending);
  }, []);

  const showNoticeToast = useCallback((msg: string, durationMs = 3800) => {
    setLockToast(msg);
    if (lockToastTimerRef.current !== null) {
      window.clearTimeout(lockToastTimerRef.current);
    }
    lockToastTimerRef.current = window.setTimeout(() => {
      setLockToast(null);
      lockToastTimerRef.current = null;
    }, durationMs);
  }, []);

  // Silent background auto-sync function (personal backup + offline queue awareness)
  const triggerAutoSync = useCallback(() => {
    touchLocalLastModified();
    const effectiveUid = auth.currentUser?.uid || localStorage.getItem('poultry_saved_user_uid');
    const json = exportAllDataAsJSON();

    if (effectiveUid) {
      saveUserDataToCache(effectiveUid, json);
      localStorage.setItem('poultry_pending_cloud_sync', 'true');
      refreshPendingSyncCount();

      if (navigator.onLine && auth.currentUser) {
        clearTimeout(syncDebounceTimerRef.current);
        syncDebounceTimerRef.current = setTimeout(async () => {
          try {
            await uploadFarmDataToCloud(auth.currentUser!.uid, json, getActiveBatchId() || '');
            localStorage.removeItem('poultry_pending_cloud_sync');
            const nowTime = new Date().toLocaleTimeString('ar-IQ');
            setLastSyncTime(nowTime);
            localStorage.setItem('poultry_last_sync_time', nowTime);
            setSyncStatus('success');
            refreshPendingSyncCount();
          } catch (e) {
            console.log('Background auto-sync deferred (offline or connection change):', e);
            setSyncStatus('idle');
            refreshPendingSyncCount();
          }
        }, 1500);
      }
    }
  }, [refreshPendingSyncCount]);

  // Queue and debounce live sync for a shared batch (works seamlessly offline + online)
  const scheduleSharedBatchSync = useCallback(
    (batchId: string, shareCode: string) => {
      const code = normalizeShareCode(shareCode);
      if (!code) return;
      markSharedBatchPendingSync(batchId, code);
      refreshPendingSyncCount();

      if (!navigator.onLine || !auth.currentUser) {
        return;
      }

      if (liveShareDebounceRef.current !== null) {
        window.clearTimeout(liveShareDebounceRef.current);
      }
      liveShareDebounceRef.current = window.setTimeout(async () => {
        setSyncStatus('syncing');
        const res = await syncSharedBatchNow(batchId, code, { forcePushLocal: true });
        if (res.status === 'synced') {
          if (res.revision !== null) {
            lastKnownShareRevisionRef.current[code] = Math.max(
              lastKnownShareRevisionRef.current[code] || 0,
              res.revision
            );
          }
          if (res.merged) {
            loadAllData(false);
            showNoticeToast('🔄 تم دمج تعديلاتك مع تعديلات شريكك ورفعها بنجاح');
          }
          const nowTime = new Date().toLocaleTimeString('ar-IQ');
          setLastSyncTime(nowTime);
          localStorage.setItem('poultry_last_sync_time', nowTime);
          setSyncStatus('success');
        } else {
          setSyncStatus('idle');
        }
        refreshPendingSyncCount();
      }, 900);
    },
    [refreshPendingSyncCount, showNoticeToast]
  );

  // Listen to network status changes and automatically sync queued offline edits when back online
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      console.log('Network restored. Flushing pending offline changes...');
      if (localStorage.getItem('poultry_pending_cloud_sync') === 'true') {
        triggerAutoSync();
      }
      if (auth.currentUser && getPendingSharedBatchesCount() > 0) {
        setSyncStatus('syncing');
        const result = await flushAllPendingSharedBatches();
        if (result.syncedCount > 0) {
          loadAllData(false);
          const nowTime = new Date().toLocaleTimeString('ar-IQ');
          setLastSyncTime(nowTime);
          localStorage.setItem('poultry_last_sync_time', nowTime);
          setSyncStatus('success');
          showNoticeToast(
            result.mergedCount > 0
              ? `✅ عاد الإنترنت! تم رفع ودمج ${result.syncedCount} وجبة مشتركة تلقائياً.`
              : `✅ عاد الإنترنت! تمت مزامنة ${result.syncedCount} وجبة مشتركة تلقائياً.`
          );
        } else {
          setSyncStatus('idle');
        }
        refreshPendingSyncCount();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      showNoticeToast('📵 لا يوجد إنترنت — يمكنك الإضافة والتعديل بحرية وسيُحفظ كل شيء على الجهاز');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerAutoSync, refreshPendingSyncCount, showNoticeToast]);

  // Auth & Cloud Sync listener (Local-first & offline resilient)
  useEffect(() => {
    // If authLoading is true, ensure it doesn't spin forever when offline
    const timer = setTimeout(() => {
      setAuthLoading(false);
    }, 500);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      clearTimeout(timer);
      setAuthLoading(false);
      setRealFirebaseUid(user?.uid || null);

      if (user) {
        setCurrentUser(user);
        localStorage.setItem('poultry_saved_user_uid', user.uid);
        localStorage.setItem('poultry_saved_user_email', user.email || '');
        localStorage.setItem('poultry_saved_user_name', user.displayName || 'مربي الدواجن');
        localStorage.setItem('poultry_session_active', 'true');
        localStorage.removeItem('poultry_guest_mode');
        setIsGuestMode(false);

        // Check if user just performed a fresh Google login action from the LoginScreen
        const isFreshLoginAction = sessionStorage.getItem('poultry_just_signed_in') === 'true';
        sessionStorage.removeItem('poultry_just_signed_in');

        if (isFreshLoginAction) {
          try {
            setSyncStatus('syncing');
            const cachedJson = getUserDataFromCache(user.uid);
            let cloudData: CloudSyncData | null = null;
            if (navigator.onLine) {
              try {
                cloudData = await fetchFarmDataFromCloud(user.uid);
              } catch (e) {
                console.log('Cloud fetch notice:', e);
              }
            }

            const hasExistingCloudData = Boolean(
              cloudData && cloudData.payloadJson && (cloudData.batchesCount > 0 || cloudData.payloadJson.includes('"batches"'))
            );
            const hasExistingCachedData = Boolean(cachedJson && cachedJson.length > 50);

            const hadGuestMode = localStorage.getItem('poultry_guest_mode') === 'true';
            const localBatches = getBatches();
            const hasLocalGuestData = hadGuestMode && localBatches && localBatches.length > 0;

            if (hasExistingCloudData || hasExistingCachedData) {
              // Existing account -> Pull user's saved data
              const payload = cloudData?.payloadJson || cachedJson || '';
              if (payload) {
                clearAllFarmData();
                importDataFromJSON(payload);
                saveUserDataToCache(user.uid, payload);
                loadAllData(false);
                const syncTime = new Date(cloudData?.updatedAt || Date.now()).toLocaleTimeString('ar-IQ');
                setLastSyncTime(syncTime);
                localStorage.setItem('poultry_last_sync_time', syncTime);
                setSyncStatus('success');
              }
            } else if (hasLocalGuestData) {
              // Guest user entered data and linked Google account for first time
              const json = exportAllDataAsJSON();
              saveUserDataToCache(user.uid, json);
              if (navigator.onLine) {
                await uploadFarmDataToCloud(user.uid, json, getActiveBatchId() || '');
              } else {
                localStorage.setItem('poultry_pending_cloud_sync', 'true');
              }
              const syncTime = new Date().toLocaleTimeString('ar-IQ');
              setLastSyncTime(syncTime);
              localStorage.setItem('poultry_last_sync_time', syncTime);
              setSyncStatus('success');
            } else {
              // Brand new account without guest data -> Open clean workspace
              clearAllFarmData();
              localStorage.setItem('poultry_allow_demo_seed', 'false');
              loadAllData(false);
              const emptyJson = exportAllDataAsJSON();
              saveUserDataToCache(user.uid, emptyJson);
              if (navigator.onLine) {
                await uploadFarmDataToCloud(user.uid, emptyJson, '');
              }
              const syncTime = new Date().toLocaleTimeString('ar-IQ');
              setLastSyncTime(syncTime);
              localStorage.setItem('poultry_last_sync_time', syncTime);
              setSyncStatus('success');
            }
          } catch (err) {
            console.warn('Initial sync error:', err);
            setSyncStatus('idle');
          }
        } else {
          // Reopening app while already logged in:
          // Local data is ALREADY rendered from device storage! DO NOT WIPE!
          if (navigator.onLine) {
            const hasPendingEdits = localStorage.getItem('poultry_pending_cloud_sync') === 'true';
            if (hasPendingEdits) {
              // Upload pending offline changes silently
              try {
                const json = exportAllDataAsJSON();
                saveUserDataToCache(user.uid, json);
                await uploadFarmDataToCloud(user.uid, json, getActiveBatchId() || '');
                localStorage.removeItem('poultry_pending_cloud_sync');
                const syncTime = new Date().toLocaleTimeString('ar-IQ');
                setLastSyncTime(syncTime);
                localStorage.setItem('poultry_last_sync_time', syncTime);
                setSyncStatus('success');
              } catch (e) {
                console.log('Pending sync deferred:', e);
                setSyncStatus('idle');
              }
            } else {
              // Check if cloud has newer updates from another device
              try {
                const cloudData = await fetchFarmDataFromCloud(user.uid);
                if (cloudData && cloudData.payloadJson) {
                  const cloudTs = cloudData.clientTimestamp || (cloudData.updatedAt ? new Date(cloudData.updatedAt).getTime() : 0);
                  const localTs = getLocalLastModifiedTimestamp();
                  if (cloudTs > localTs && cloudData.payloadJson.includes('"batches"')) {
                    importDataFromJSON(cloudData.payloadJson);
                    saveUserDataToCache(user.uid, cloudData.payloadJson);
                    loadAllData(false);
                  }
                  const syncTime = new Date(cloudData.updatedAt || Date.now()).toLocaleTimeString('ar-IQ');
                  setLastSyncTime(syncTime);
                  localStorage.setItem('poultry_last_sync_time', syncTime);
                }
                setSyncStatus('success');
              } catch (e) {
                console.log('Cloud check note:', e);
                setSyncStatus('idle');
              }
            }
          } else {
            // Offline -> Perfectly normal! Keep local data running smoothly.
            setSyncStatus('idle');
          }
        }
      } else {
        // user is null in Firebase Auth
        const hasSavedGoogleSession = localStorage.getItem('poultry_saved_user_uid');
        if (!navigator.onLine && hasSavedGoogleSession) {
          // Offline in the farm: preserve user session without kicking them out
          console.log('Offline session preserved for user:', hasSavedGoogleSession);
          setSyncStatus('idle');
        } else if (!localStorage.getItem('poultry_guest_mode') && !hasSavedGoogleSession) {
          setCurrentUser(null);
          setIsGuestMode(false);
          setSyncStatus('idle');
        }
      }
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const handleManualSync = async () => {
    if (!navigator.onLine) {
      showNoticeToast('📵 لا يوجد إنترنت حالياً — كل تعديلاتك محفوظة بأمان على الجهاز وبانتظار الشبكة.');
      return;
    }

    const effectiveUid = currentUser?.uid || localStorage.getItem('poultry_saved_user_uid');
    if (!auth.currentUser) {
      showNoticeToast('🔐 يرجى تسجيل الدخول بحساب جوجل لإتمام المزامنة مع السحابة.');
      setIsAuthModalOpen(true);
      return;
    }

    setSyncStatus('syncing');
    try {
      let toastMsg = '✅ تمت المزامنة مع السحابة بنجاح.';

      // 1. Flush any offline pending shared batches first
      if (getPendingSharedBatchesCount() > 0) {
        const flushed = await flushAllPendingSharedBatches();
        if (flushed.syncedCount > 0) {
          toastMsg =
            flushed.mergedCount > 0
              ? `✅ تم دمج ورفع تعديلاتك على ${flushed.syncedCount} وجبة مشتركة بنجاح.`
              : `✅ تم رفع تعديلاتك على ${flushed.syncedCount} وجبة مشتركة بنجاح.`;
        }
      }

      // 2. Also sync active live-shared batch (pull remote updates if partner edited)
      const currentActive = getBatches().find((b) => b.id === getActiveBatchId());
      if (currentActive?.shareCode && currentActive.isLiveShared) {
        const res = await syncSharedBatchNow(currentActive.id, currentActive.shareCode);
        if (res.status === 'pulled') {
          toastMsg = `🔄 تم جلب أحدث تعديلات ${res.updatedByEmail || 'شريكك'} بنجاح.`;
          if (res.revision !== null) {
            lastKnownShareRevisionRef.current[normalizeShareCode(currentActive.shareCode)] = res.revision;
          }
        } else if (res.status === 'synced' && res.revision !== null) {
          lastKnownShareRevisionRef.current[normalizeShareCode(currentActive.shareCode)] = res.revision;
          if (res.message) toastMsg = `✅ ${res.message}`;
        } else if (res.status === 'error' && res.message) {
          toastMsg = `⚠️ ${res.message}`;
        }
      }

      // 3. Upload personal full cloud backup
      const json = exportAllDataAsJSON();
      if (effectiveUid) {
        saveUserDataToCache(effectiveUid, json);
        await uploadFarmDataToCloud(effectiveUid, json, getActiveBatchId() || '');
      }
      localStorage.removeItem('poultry_pending_cloud_sync');
      loadAllData(false);
      refreshPendingSyncCount();

      const nowTime = new Date().toLocaleTimeString('ar-IQ');
      setLastSyncTime(nowTime);
      localStorage.setItem('poultry_last_sync_time', nowTime);
      setSyncStatus('success');
      showNoticeToast(toastMsg);
    } catch (e) {
      console.warn('Manual sync note:', e);
      setSyncStatus('idle');
      refreshPendingSyncCount();
      showNoticeToast('⚠️ تعذرت المزامنة الآن — تعديلاتك محفوظة على الجهاز وستتم المحاولة لاحقاً.');
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setSyncStatus('syncing');
      sessionStorage.setItem('poultry_just_signed_in', 'true');
      await signInWithGoogle();
      setIsAuthModalOpen(false);
    } catch (e) {
      sessionStorage.removeItem('poultry_just_signed_in');
      if (isPopupCancelError(e)) {
        setSyncStatus('idle');
      } else {
        console.error('Sign-in failed:', e);
        setSyncStatus('error');
      }
      throw e;
    }
  };

  // Safe re-authentication for live batch sharing: NEVER wipes local batches
  const handleReauthForSharing = async (): Promise<boolean> => {
    try {
      const user = await signInWithGoogle();
      setCurrentUser(user);
      setRealFirebaseUid(user.uid);
      localStorage.setItem('poultry_saved_user_uid', user.uid);
      localStorage.setItem('poultry_saved_user_email', user.email || '');
      localStorage.setItem('poultry_saved_user_name', user.displayName || 'مربي الدواجن');
      localStorage.setItem('poultry_session_active', 'true');
      localStorage.removeItem('poultry_guest_mode');
      setIsGuestMode(false);
      return true;
    } catch (e) {
      if (!isPopupCancelError(e)) {
        console.error('Re-auth for sharing failed:', e);
      }
      return false;
    }
  };

  const handleGoogleSignOut = async () => {
    const uid = currentUser?.uid || localStorage.getItem('poultry_saved_user_uid');
    if (uid) {
      const json = exportAllDataAsJSON();
      saveUserDataToCache(uid, json);
      if (navigator.onLine && auth.currentUser) {
        try {
          await uploadFarmDataToCloud(uid, json, activeBatchId || '');
        } catch (e) {
          console.warn('Backup on signout notice:', e);
        }
      }
    }
    try {
      await logOut();
    } catch (e) {
      console.warn('Firebase logout note:', e);
    }
    clearAllFarmData();
    setCurrentUser(null);
    setIsGuestMode(false);
    localStorage.removeItem('poultry_session_active');
    localStorage.removeItem('poultry_saved_user_uid');
    localStorage.removeItem('poultry_saved_user_email');
    localStorage.removeItem('poultry_saved_user_name');
    localStorage.removeItem('poultry_guest_mode');
    localStorage.setItem('poultry_allow_demo_seed', 'false');
    loadAllData(false);
    setSyncStatus('idle');
    setIsAuthModalOpen(false);
  };

  const handleContinueAsGuest = () => {
    setIsGuestMode(true);
    localStorage.setItem('poultry_guest_mode', 'true');
    localStorage.setItem('poultry_session_active', 'true');
    localStorage.removeItem('poultry_saved_user_uid');
    localStorage.removeItem('poultry_allow_demo_seed');
    seedInitialDataIfNeeded(true);
    loadAllData(false);
  };

  const loadAllData = (triggerSync = false) => {
    const allBatches = getBatches();
    setBatches(allBatches);

    const activeId = getActiveBatchId() || (allBatches.length > 0 ? allBatches[0].id : null);
    setActiveBatchIdState(activeId);

    if (activeId) {
      sanitizeBatchRecords(activeId);
      setRecords(getDailyRecords(activeId));
      setExpenses(getExpenses(activeId));
      setMortalities(getMortalityRecords(activeId));
      setHealthEvents(getHealthEvents(activeId));
      const todayStr = new Date().toISOString().split('T')[0];
      setTasks(getDailyTasks(activeId, todayStr));
      setVaccines(getVaccines(activeId));
      setWeights(getWeightRecords(activeId));
      setDecisions(getDecisions(activeId));
      setHealthLogs(getHealthAdministrationLogs(activeId));
      setHealthProducts(getHealthProducts(activeId));
      setDiseaseMemory(getDiseaseMemory(activeId));
      setConsumptions(getConsumptionRecords(activeId));
      setSaleInvoices(getSaleInvoices(activeId));
      setManureSales(getManureSales(activeId));
    } else {
      setRecords([]);
      setExpenses([]);
      setMortalities([]);
      setHealthEvents([]);
      setTasks([]);
      setVaccines([]);
      setWeights([]);
      setDecisions([]);
      setHealthLogs([]);
      setHealthProducts([]);
      setDiseaseMemory([]);
      setConsumptions([]);
      setSaleInvoices([]);
      setManureSales([]);
    }

    setSettings(getSettings());
    setChatMessages(getChatMessages(activeId || undefined));

    if (triggerSync && !isApplyingRemoteShareRef.current) {
      triggerAutoSync();

      // Mark shared batch pending immediately (even if offline!) and debounce live cloud push
      if (activeId) {
        const currentObj = allBatches.find((b) => b.id === activeId);
        if (currentObj?.shareCode && currentObj.isLiveShared) {
          scheduleSharedBatchSync(currentObj.id, currentObj.shareCode);
        }
      }
    }
  };

  const activeBatch = batches.find((b) => b.id === activeBatchId) || (batches.length > 0 ? batches[0] : null);
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const isActiveBatchLocked = isBatchRecordsLocked(activeBatch);

  const notifyActiveBatchMutated = useCallback(() => {
    triggerAutoSync();
    const curId = getActiveBatchId();
    if (!curId) return;
    const cur = getBatches().find((b) => b.id === curId);
    if (cur?.shareCode && cur.isLiveShared) {
      scheduleSharedBatchSync(cur.id, cur.shareCode);
    }
  }, [triggerAutoSync, scheduleSharedBatchSync]);

  // Real-time two-way subscription for the currently active live-shared batch
  // NOTE: Depends on realFirebaseUid (NOT cached localStorage user) so listener ALWAYS attaches after Auth restores!
  useEffect(() => {
    const shareCode = activeBatch?.shareCode ? normalizeShareCode(activeBatch.shareCode) : '';
    const isLive = Boolean(activeBatch?.isLiveShared);
    const localBatchId = activeBatch?.id || '';
    if (!realFirebaseUid || !shareCode || !isLive || !localBatchId) {
      return;
    }

    if (activeBatch?.lastSyncedRevision && !lastKnownShareRevisionRef.current[shareCode]) {
      lastKnownShareRevisionRef.current[shareCode] = activeBatch.lastSyncedRevision;
    }

    // If reconnecting with pending offline edits, flush/merge immediately on mount/reconnect
    if (isOnline && isSharedBatchPendingSync(shareCode)) {
      syncSharedBatchNow(localBatchId, shareCode, { forcePushLocal: true }).then((res) => {
        if (res.status === 'synced') {
          if (res.revision !== null) {
            lastKnownShareRevisionRef.current[shareCode] = Math.max(
              lastKnownShareRevisionRef.current[shareCode] || 0,
              res.revision
            );
          }
          if (res.merged) {
            loadAllData(false);
          }
          refreshPendingSyncCount();
        }
      });
    }

    const unsubscribe = subscribeToSharedBatch(
      shareCode,
      (snapshot) => {
        const knownRev = lastKnownShareRevisionRef.current[shareCode] || 0;
        if (snapshot.revision <= knownRev) {
          return;
        }

        // Protect unsynced local offline edits: merge instead of overwriting!
        if (isSharedBatchPendingSync(shareCode)) {
          if (navigator.onLine) {
            syncSharedBatchNow(localBatchId, shareCode, { forcePushLocal: true }).then((res) => {
              if (res.status === 'synced') {
                if (res.revision !== null) {
                  lastKnownShareRevisionRef.current[shareCode] = Math.max(
                    lastKnownShareRevisionRef.current[shareCode] || 0,
                    res.revision
                  );
                }
                isApplyingRemoteShareRef.current = true;
                try {
                  loadAllData(false);
                } finally {
                  isApplyingRemoteShareRef.current = false;
                }
                refreshPendingSyncCount();
                if (snapshot.updatedByUid && snapshot.updatedByUid !== realFirebaseUid) {
                  showNoticeToast(`🔄 تم دمج تحديثات ${snapshot.updatedByEmail || 'شريكك'} مع تعديلاتك`);
                }
              }
            });
          }
          return;
        }

        lastKnownShareRevisionRef.current[shareCode] = snapshot.revision;

        isApplyingRemoteShareRef.current = true;
        try {
          const updated = applyRemoteSharedBatchPackage(
            snapshot.pkg,
            shareCode,
            snapshot.revision
          );
          if (updated) {
            loadAllData(false);
            if (snapshot.updatedByUid && snapshot.updatedByUid !== realFirebaseUid) {
              const partnerLabel = snapshot.updatedByEmail || 'شريكك';
              showNoticeToast(`🔄 تم تحديث الوجبة مباشرة بواسطة ${partnerLabel}`);
            }
          }
        } finally {
          isApplyingRemoteShareRef.current = false;
        }
      },
      (err) => {
        console.warn('Live shared batch listener warning:', err);
      }
    );

    return () => {
      unsubscribe();
      if (liveShareDebounceRef.current !== null) {
        window.clearTimeout(liveShareDebounceRef.current);
        liveShareDebounceRef.current = null;
      }
    };
  }, [realFirebaseUid, isOnline, activeBatch?.id, activeBatch?.shareCode, activeBatch?.isLiveShared, refreshPendingSyncCount, showNoticeToast]);

  const notifyBatchLocked = (customMsg?: string) => {
    setLockToast(
      customMsg ||
        '🔒 سجلات هذه الوجبة مقفلة للمراجعة فقط! افتح القفل من قائمة (البيع والربح النهائي) للتعديل ثم أعد قفلها.'
    );
    if (lockToastTimerRef.current !== null) {
      window.clearTimeout(lockToastTimerRef.current);
    }
    lockToastTimerRef.current = window.setTimeout(() => {
      setLockToast(null);
      lockToastTimerRef.current = null;
    }, 4500);
  };

  const handleToggleRecordsLock = (batchId: string, locked: boolean) => {
    setBatchRecordsLock(batchId, locked);
    loadAllData(true);
    setLockToast(
      locked
        ? '🔒 تم قفل جميع السجلات وتحكم المحادثة — الوضع الآن للمراجعة فقط.'
        : '🔓 تم فتح القفل — يمكنك الآن التعديل على السجلات والمحادثة، ولا تنسَ إرجاع القفل بعد الانتهاء.'
    );
    if (lockToastTimerRef.current !== null) {
      window.clearTimeout(lockToastTimerRef.current);
    }
    lockToastTimerRef.current = window.setTimeout(() => {
      setLockToast(null);
      lockToastTimerRef.current = null;
    }, 4500);
  };

  const handleToggleChatControlLock = (batchId: string, locked: boolean) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    setBatchChatControlLock(batchId, locked);
    loadAllData(true);
  };

  const handleSelectBatch = (id: string) => {
    setActiveBatchId(id);
    setActiveBatchIdState(id);
    sanitizeBatchRecords(id);
    setRecords(getDailyRecords(id));
    setExpenses(getExpenses(id));
    setMortalities(getMortalityRecords(id));
    setHealthEvents(getHealthEvents(id));
    const todayStr = new Date().toISOString().split('T')[0];
    setTasks(getDailyTasks(id, todayStr));
    setVaccines(getVaccines(id));
    setWeights(getWeightRecords(id));
    setDecisions(getDecisions(id));
    setHealthLogs(getHealthAdministrationLogs(id));
    setHealthProducts(getHealthProducts(id));
    setDiseaseMemory(getDiseaseMemory(id));
    setConsumptions(getConsumptionRecords(id));
    setSaleInvoices(getSaleInvoices(id));
    setManureSales(getManureSales(id));
    // Load this specific batch's isolated chat history
    setChatMessages(getChatMessages(id));
  };

  const handleSaveRecord = (rec: DailyRecord) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    saveDailyRecord(rec);
    loadAllData(true);
  };

  const handleUpdateArrivalDateTime = (startDate: string, startTime: string) => {
    if (!activeBatch) return;
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    updateBatchArrivalDateTime(activeBatch.id, startDate, startTime);
    loadAllData(true);
  };

  const handleSaveExpense = (exp: ExpenseRecord) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    saveExpense(exp);
    loadAllData(true);
  };

  const handleDeleteExpense = (id: string) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    deleteExpense(id);
    loadAllData(true);
  };

  const handleSaveManureSale = (sale: ManureSaleRecord) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    saveManureSale(sale);
    loadAllData(true);
  };

  const handleDeleteManureSale = (id: string) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    deleteManureSale(id);
    loadAllData(true);
  };

  const handleCompleteBatch = (batchId: string, notes?: string) => {
    completeAndArchiveBatch(batchId, notes);
    loadAllData(true);
  };

  const handleToggleTask = (taskId: string) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    try {
      // Optimistic update so UI responds instantly without any error or delay
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
      );
      toggleTask(taskId);
      if (activeBatchId) {
        const todayStr = new Date().toISOString().split('T')[0];
        setTasks(getDailyTasks(activeBatchId, todayStr));
      }
      notifyActiveBatchMutated();
    } catch (e) {
      console.error('Error toggling task:', e);
    }
  };

  const handleAddTask = (task: DailyTask) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    saveDailyTasks([task]);
    if (activeBatchId) {
      const todayStr = new Date().toISOString().split('T')[0];
      setTasks(getDailyTasks(activeBatchId, todayStr));
    }
    notifyActiveBatchMutated();
  };

  const handleDeleteTask = (taskId: string) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    deleteDailyTask(taskId);
    if (activeBatchId) {
      const todayStr = new Date().toISOString().split('T')[0];
      setTasks(getDailyTasks(activeBatchId, todayStr));
    }
    notifyActiveBatchMutated();
  };

  const handleRegenerateTasks = () => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    if (activeBatchId) {
      const todayStr = new Date().toISOString().split('T')[0];
      const age = lastRecord ? lastRecord.ageDays : (activeBatch?.arrivalAgeDays || 1);
      const newTasks = regenerateDailyTasks(activeBatchId, todayStr, age);
      setTasks(newTasks);
      notifyActiveBatchMutated();
    }
  };

  const handleSaveHealthEvent = (event: HealthEvent) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    saveHealthEvent(event);
    if (activeBatchId) {
      setHealthEvents(getHealthEvents(activeBatchId));
    }
    notifyActiveBatchMutated();
  };

  const handleResolveHealthEvent = (eventId: string, outcomeNotes?: string) => {
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    resolveHealthEvent(eventId, outcomeNotes);
    if (activeBatchId) {
      setHealthEvents(getHealthEvents(activeBatchId));
    }
    notifyActiveBatchMutated();
  };

  const handleShowWhy = (title: string, reason: string) => {
    setWhyModalData({ isOpen: true, title, reason });
  };

  const handleApplyChatAction = (action: RecordActionProposal) => {
    if (!activeBatch) return;
    if (isActiveBatchLocked) {
      notifyBatchLocked();
      return;
    }
    if (activeBatch.isChatControlLocked) {
      notifyBatchLocked('🔒 تحكم المحادثة بالسجل مقفل حالياً — افتح قفل المحادثة من الأعلى لتطبيق التعديلات.');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const targetAge = action.data.ageDays || (lastRecord ? lastRecord.ageDays : 1);

    if (action.type === 'add_mortality' || action.type === 'update_mortality') {
      const existingRec = records.find((r) => r.ageDays === targetAge);
      const birdsAtStart = existingRec ? existingRec.startBirdsCount : (lastRecord ? lastRecord.endBirdsCount : activeBatch.initialChicksCount);
      const count = action.data.mortalityCount || 0;
      const ratePercent = birdsAtStart > 0 ? (count / birdsAtStart) * 100 : 0;

      saveMortalityRecord({
        id: `MORT-${activeBatch.id}-${targetAge}`,
        batchId: activeBatch.id,
        date: action.data.date || existingRec?.date || todayStr,
        ageDays: targetAge,
        count,
        ratePercent,
        recordedCause: action.data.recordedCause || 'مسجل بواسطة الخبير البيطري',
        suspectedCause: action.data.recordedCause || '',
        symptoms: action.data.notes ? [action.data.notes] : [],
        actionTaken: action.data.treatmentName || 'متابعة وإشراف بيطري',
        notes: action.data.notes || `تم التثبيت من الخبير الذكي: ${action.title}`,
      });
    } else if (action.type === 'add_treatment') {
      // Update DailyRecord medication & create health event
      const existingRec = records.find((r) => r.ageDays === targetAge);
      if (existingRec) {
        existingRec.medicationsGiven = action.data.treatmentName || existingRec.medicationsGiven;
        if (action.data.notes) {
          existingRec.notes = (existingRec.notes ? existingRec.notes + ' | ' : '') + action.data.notes;
        }
        saveDailyRecord(existingRec);
      }

      saveHealthEvent({
        id: `HE-${activeBatch.id}-${Date.now()}`,
        batchId: activeBatch.id,
        date: action.data.date || todayStr,
        ageDays: targetAge,
        eventType: 'treatment',
        title: action.data.treatmentName || action.title,
        description: action.data.notes || `جرعة: ${action.data.dosage || 'حسب الإشراف'}، مدة: ${action.data.durationDays || 3} أيام`,
        symptoms: [],
        suspectedDiagnosis: action.data.recordedCause || 'وقائي / علاجي',
        treatmentGiven: action.data.treatmentName || '',
        dosage: action.data.dosage || '',
        durationDays: action.data.durationDays || 3,
        outcome: 'pending',
      });
    } else if (action.type === 'remove_treatment') {
      removeTreatmentFromDay(
        activeBatch.id,
        targetAge,
        action.data.treatmentName || action.data.oldTreatmentName
      );
      loadAllData(true);
    } else if (action.type === 'update_treatment') {
      updateDailyRecordMedications(
        activeBatch.id,
        targetAge,
        action.data.treatmentName || ''
      );
      loadAllData(true);
    } else if (action.type === 'add_health_event') {
      const d = action.data || {};
      saveHealthEvent({
        id: `HE-${activeBatch.id}-${Date.now()}`,
        batchId: activeBatch.id,
        date: d.date || todayStr,
        ageDays: targetAge,
        eventType: 'disease_suspect',
        title: action.title || d.title || 'حالة صحية',
        description: d.notes || d.symptoms || d.treatmentPlan || 'تسجيل حالة مرضية من الخبير البيطري',
        symptoms: d.notes ? [d.notes] : d.symptoms ? [d.symptoms] : [],
        suspectedDiagnosis: d.probableDiagnosis || d.recordedCause || action.title,
        treatmentGiven: d.treatmentName || d.treatmentPlan || '',
        dosage: d.dosage || '',
        durationDays: d.durationDays || 3,
        outcome: 'pending',
      });
    } else if (action.type === 'add_vaccine') {
      const d = action.data || {};
      saveVaccine({
        id: `VAC-${activeBatch.id}-${Date.now()}`,
        batchId: activeBatch.id,
        diseaseTarget: d.diseaseTarget || 'تحصين وقائي',
        vaccineName: d.vaccineName || action.title || 'لقاح',
        recommendedAgeDays: d.ageDays || targetAge,
        route: (d.method as any) || 'ماء الشرب',
        status: d.status === 'ACTUAL' ? 'completed' : 'scheduled',
        actualDate: d.status === 'ACTUAL' ? todayStr : undefined,
        actualAgeDays: d.status === 'ACTUAL' ? (d.ageDays || targetAge) : undefined,
        notes: d.notes || action.title,
      });
    } else if (action.type === 'update_environment') {
      const existingRec = records.find((r) => r.ageDays === targetAge);
      if (existingRec) {
        if (action.data.temp !== undefined) {
          existingRec.temperatureMax = action.data.temp;
          existingRec.temperatureMin = Math.floor(action.data.temp - 1);
        }
        if (action.data.humidity !== undefined) {
          existingRec.humidityPercent = action.data.humidity;
        }
        saveDailyRecord(existingRec);
      }
    } else if (action.type === 'add_expense') {
      const totalAmount = action.data.expenseAmount || 0;
      saveExpense({
        id: `EXP-${activeBatch.id}-${Date.now()}`,
        batchId: activeBatch.id,
        date: action.data.date || todayStr,
        time: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
        category: (action.data.expenseCategory as any) || 'medication',
        itemName: action.data.expenseName || action.data.treatmentName || 'مصروف علاجي',
        quantity: 1,
        unit: 'دفعة',
        unitPrice: totalAmount,
        totalPrice: totalAmount,
        paymentStatus: 'paid',
        amountPaid: totalAmount,
        amountDue: 0,
        notes: action.data.notes || 'مسجل بواسطة الخبير',
      });
    } else if (action.type === 'update_weight') {
      const targetAge = action.data.ageDays || (lastRecord ? lastRecord.ageDays : 1);
      const grams = action.data.averageWeightGrams || (action.data as any).weight || (action.data as any).weightGrams || 0;
      applyBulkDailyUpdates(activeBatch.id, [
        {
          ageDays: targetAge,
          weightGrams: grams,
          date: action.data.date,
          notes: action.data.notes || action.title,
        },
      ]);
    } else if (action.type === 'update_feed') {
      const targetAge = action.data.ageDays || (lastRecord ? lastRecord.ageDays : 1);
      const feedKg = action.data.feedIntakeKg || (action.data as any).feedKg || 0;
      applyBulkDailyUpdates(activeBatch.id, [
        {
          ageDays: targetAge,
          feedKg,
          date: action.data.date,
          notes: action.data.notes || action.title,
        },
      ]);
    } else if (action.type === 'update_water') {
      const targetAge = action.data.ageDays || (lastRecord ? lastRecord.ageDays : 1);
      const waterLiters = action.data.waterIntakeLiters || (action.data as any).waterLiters || (action.data as any).liters || 0;
      applyBulkDailyUpdates(activeBatch.id, [
        {
          ageDays: targetAge,
          waterLiters,
          date: action.data.date,
          notes: action.data.notes || action.title,
        },
      ]);
    } else if (action.type === 'distribute_feed') {
      let items = action.data.dailyItems;
      if (!items || items.length === 0) {
        const totalKg = action.data.totalAmountDistributed || action.data.feedIntakeKg || (action.data as any).expenseAmount || 0;
        const startAge = action.data.startAgeDays || 1;
        const endAge = action.data.endAgeDays || (lastRecord ? lastRecord.ageDays : 10);
        items = distributeFeedIntakeAcrossDays(activeBatch.id, totalKg, startAge, endAge);
      }
      applyBulkDailyUpdates(activeBatch.id, items);
    } else if (action.type === 'distribute_water') {
      let items = action.data.dailyItems;
      if (!items || items.length === 0) {
        const totalLiters = action.data.totalAmountDistributed || action.data.waterIntakeLiters || (action.data as any).liters || 0;
        const startAge = action.data.startAgeDays || 1;
        const endAge = action.data.endAgeDays || (lastRecord ? lastRecord.ageDays : 10);
        items = distributeWaterIntakeAcrossDays(activeBatch.id, totalLiters, startAge, endAge);
      }
      applyBulkDailyUpdates(activeBatch.id, items);
    } else if (action.type === 'bulk_daily_update') {
      if (action.data.dailyItems && action.data.dailyItems.length > 0) {
        applyBulkDailyUpdates(activeBatch.id, action.data.dailyItems);
      } else {
        const d = action.data as any;
        if (
          d.mortalityCount !== undefined ||
          d.feedIntakeKg !== undefined ||
          d.waterIntakeLiters !== undefined ||
          d.averageWeightGrams !== undefined
        ) {
          applyBulkDailyUpdates(activeBatch.id, [
            {
              ageDays: targetAge,
              date: d.date,
              feedKg: d.feedIntakeKg,
              waterLiters: d.waterIntakeLiters,
              weightGrams: d.averageWeightGrams,
              notes: d.notes || action.title,
            },
          ]);
        }
        if (typeof d.mortalityCount === 'number' && d.mortalityCount > 0) {
          const existingRec = records.find((r) => r.ageDays === targetAge);
          const birdsAtStart = existingRec ? existingRec.startBirdsCount : (lastRecord ? lastRecord.endBirdsCount : activeBatch.initialChicksCount);
          saveMortalityRecord({
            id: `MORT-${activeBatch.id}-${targetAge}`,
            batchId: activeBatch.id,
            date: d.date || existingRec?.date || todayStr,
            ageDays: targetAge,
            count: d.mortalityCount,
            ratePercent: birdsAtStart > 0 ? (d.mortalityCount / birdsAtStart) * 100 : 0,
            recordedCause: d.recordedCause || 'مسجل عبر المستشار الذكي',
            suspectedCause: d.recordedCause || '',
            symptoms: [],
            actionTaken: 'متابعة',
            notes: d.notes || action.title,
          });
        }
      }
    }

    loadAllData(true);
  };

  // Count active alerts for notification badges and dedicated alerts list
  const resolvedAlerts = activeBatch ? getResolvedAlertIds(activeBatch.id) : [];
  const pendingHealthCount = healthEvents.filter((e) => e.outcome === 'pending' && !resolvedAlerts.includes(`HE-ALERT-${e.id}`)).length;
  const mortalitySpike = lastRecord && lastRecord.mortalityCount > 5 && !resolvedAlerts.includes('ALERT-MORTALITY-HIGH') ? 1 : 0;
  const waterRatioAlert =
    lastRecord &&
    lastRecord.calculated &&
    (lastRecord.calculated.waterToFeedRatio > 2.2 || lastRecord.calculated.waterToFeedRatio < 1.6) &&
    !resolvedAlerts.includes('ALERT-WATER-RATIO')
      ? 1
      : 0;
  const currentBatchAge = lastRecord ? lastRecord.ageDays : (activeBatch?.arrivalAgeDays || 1);
  const dueVaccineCount = vaccines.filter(
    (v) =>
      v.status !== 'completed' &&
      v.recommendedAgeDays <= currentBatchAge &&
      !resolvedAlerts.includes(`ALERT-VAC-DUE-${v.id}`) &&
      !resolvedAlerts.includes(`ALERT-VAC-DELAYED-${v.id}`)
  ).length;
  const totalActiveAlertsCount = pendingHealthCount + mortalitySpike + waterRatioAlert + dueVaccineCount;

  // Only show initial loader if there is no active session, no user, no guest mode, and no local batches
  if (authLoading && !currentUser && !isGuestMode && batches.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center font-sans text-slate-100" dir="rtl">
        <span className="text-4xl animate-bounce mb-3">🐔</span>
        <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
          <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          <span>جارٍ فتح النظام وتجهيز البيانات...</span>
        </div>
      </div>
    );
  }

  // If user is logged out (no user, not guest, and workspace cleared), show LoginScreen
  if (!currentUser && !isGuestMode && batches.length === 0) {
    return (
      <LoginScreen
        onSignIn={handleGoogleSignIn}
        onContinueAsGuest={handleContinueAsGuest}
        isLoading={syncStatus === 'syncing'}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navigation Bar */}
      <Navbar
        batches={batches}
        activeBatch={activeBatch}
        todayRecord={lastRecord}
        settings={settings}
        onSelectBatch={handleSelectBatch}
        onOpenNewBatchModal={() => setIsNewBatchModalOpen(true)}
        onOpenQuickLogModal={() => {
          if (isActiveBatchLocked) {
            notifyBatchLocked();
            return;
          }
          setIsQuickLogOpen(true);
        }}
        onOpenMorningReport={() => setIsMorningReportOpen(true)}
        onOpenEveningClose={() => setIsEveningCloseOpen(true)}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        onNavigateTab={setActiveTab}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeTab={activeTab}
        totalActiveAlertsCount={totalActiveAlertsCount}
        currentUser={currentUser}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        syncStatus={syncStatus}
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        onManualSync={handleManualSync}
      />

      {/* Main App Layout */}

      <div className="flex-1 flex max-w-7xl w-full mx-auto relative">
        {/* Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isOpen={sidebarOpen}
          setIsOpen={setSidebarOpen}
          activeBatchMortalityToday={lastRecord?.mortalityCount || 0}
          unresolvedHealthIssuesCount={healthEvents.filter((e) => e.outcome === 'pending').length}
          totalActiveAlertsCount={totalActiveAlertsCount}
          onOpenInstallModal={() => setIsInstallModalOpen(true)}
          currentUser={currentUser}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
        />

        {/* Main Content Area */}
        <main className={`flex-1 ${activeTab === 'chat' ? 'p-1.5 sm:p-2.5 pb-1 max-w-full' : 'px-4 py-6'} lg:mr-72 w-full overflow-hidden flex flex-col`}>
          {activeTab === 'cloud_account' ? (
            <CloudAccountView
              currentUser={currentUser}
              batches={batches}
              activeBatch={activeBatch}
              records={records}
              expenses={expenses}
              mortalities={mortalities}
              healthLogs={healthLogs}
              vaccines={vaccines}
              tasks={tasks}
              syncStatus={syncStatus}
              lastSyncTime={lastSyncTime}
              onSignIn={handleGoogleSignIn}
              onSignOut={handleGoogleSignOut}
              onManualSync={handleManualSync}
              onSelectBatch={handleSelectBatch}
              onOpenNewBatchModal={() => setIsNewBatchModalOpen(true)}
              onNavigateTab={setActiveTab}
            />
          ) : activeTab === 'settings' ? (
            <SettingsView
              settings={settings}
              onSaveSettings={(s) => {
                saveSettings(s);
                loadAllData();
              }}
              onRefreshAllData={loadAllData}
              currentUser={currentUser}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onSignIn={handleGoogleSignIn}
              onSignOut={handleGoogleSignOut}
              onManualSync={handleManualSync}
              syncStatus={syncStatus}
              lastSyncTime={lastSyncTime}
              onNavigateTab={setActiveTab}
            />
          ) : activeTab === 'weather' ? (
            <div className="space-y-4">
              <WeatherAlertsCard
                key={activeBatch?.id || 'no-batch'}
                batch={activeBatch}
                currentAge={lastRecord?.ageDays || activeBatch?.arrivalAgeDays || 1}
                currentIndoorTemp={lastRecord ? Math.round((lastRecord.temperatureMin + lastRecord.temperatureMax) / 2) : 24}
                currentIndoorHumidity={lastRecord?.humidityPercent || 60}
              />
            </div>
          ) : activeBatch ? (
            <>
              {lockToast && (
                <div className="mb-3 p-3 rounded-2xl bg-rose-950/90 border border-rose-500 text-rose-100 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-lg">
                  <span>{lockToast}</span>
                  {isActiveBatchLocked && activeTab !== 'sales' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('sales')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition"
                    >
                      🔓 فتح القفل في الربح
                    </button>
                  )}
                </div>
              )}

              {isActiveBatchLocked && activeTab === 'dashboard' && (
                  <div className="mb-4 p-3 rounded-2xl bg-gradient-to-r from-rose-950/85 to-slate-900 border border-rose-500/60 text-rose-100 flex flex-wrap items-center justify-between gap-3 shadow-md">
                    <div className="space-y-0.5">
                      <div className="text-xs sm:text-sm font-black text-rose-300 flex items-center gap-1.5">
                        <span>🔒 وضع المراجعة فقط — سجلات الوجبة مقفلة</span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        تم قفل التعديل والحذف لحماية السجلات بعد إتمام الوجبة. إذا أردت التعديل، افتح القفل من قائمة البيع والربح النهائي ثم أعد قفله.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('sales')}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition active:scale-95 shrink-0"
                    >
                      🔓 الذهاب لقائمة الربح وفتح القفل
                    </button>
                  </div>
                )}

              {activeTab === 'dashboard' && (
                <DashboardView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  tasks={tasks}
                  healthEvents={healthEvents}
                  settings={settings}
                  onNavigateTab={setActiveTab}
                  onToggleTask={handleToggleTask}
                  onAddTask={handleAddTask}
                  onDeleteTask={handleDeleteTask}
                  onRegenerateTasks={handleRegenerateTasks}
                  onSaveHealthEvent={handleSaveHealthEvent}
                  onResolveHealthEvent={handleResolveHealthEvent}
                  onOpenQuickLog={() => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    setIsQuickLogOpen(true);
                  }}
                  onOpenExpenseModal={() => setActiveTab('expenses')}
                  onOpenNewBatch={() => setIsNewBatchModalOpen(true)}
                  onShowWhyModal={handleShowWhy}
                  currentUser={currentUser}
                  onOpenAuthModal={() => setIsAuthModalOpen(true)}
                  onUpdateArrivalDateTime={handleUpdateArrivalDateTime}
                />
              )}

              {activeTab === 'alerts' && (
                <AlertsView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  healthEvents={healthEvents}
                  vaccines={vaccines}
                  settings={settings}
                  onNavigateTab={setActiveTab}
                  onResolveHealthEvent={handleResolveHealthEvent}
                  onSaveHealthEvent={handleSaveHealthEvent}
                  onAlertResolved={loadAllData}
                />
              )}

              {activeTab === 'daily_tasks' && (
                <DailyTasksView
                  key={activeBatch.id}
                  batch={activeBatch}
                  tasks={tasks}
                  lastRecord={lastRecord}
                  onToggleTask={handleToggleTask}
                  onAddTask={handleAddTask}
                  onDeleteTask={handleDeleteTask}
                  onRegenerateTasks={handleRegenerateTasks}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'today_companion' && (
                <TodayCompanionView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  onSaveRecord={handleSaveRecord}
                  onNavigateTab={setActiveTab}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'batch' && (
                <BatchManagementView
                  batches={batches}
                  activeBatch={activeBatch}
                  onSelectBatch={handleSelectBatch}
                  onSaveBatch={(b) => {
                    activateNewBatch(b);
                    loadAllData(true);
                  }}
                  onUpdateBatchName={(id, newName) => {
                    if (isActiveBatchLocked && id === activeBatch?.id) {
                      notifyBatchLocked();
                      return;
                    }
                    updateBatchName(id, newName);
                    loadAllData(true);
                  }}
                  onDeleteBatch={(id) => {
                    deleteBatch(id);
                    const remaining = getBatches();
                    if (remaining.length > 0) {
                      handleSelectBatch(remaining[0].id);
                      loadAllData(true);
                    } else {
                      loadAllData(true);
                    }
                  }}
                  onResetCleanBatch={(b) => {
                    resetWithFreshBatch(b);
                    loadAllData(true);
                    setActiveTab('dashboard');
                  }}
                  onImportBatch={(b) => {
                    if (b.shareCode && b.lastSyncedRevision) {
                      lastKnownShareRevisionRef.current[normalizeShareCode(b.shareCode)] =
                        b.lastSyncedRevision;
                    }
                    loadAllData(false);
                    handleSelectBatch(b.id);
                    if (b.isLiveShared) {
                      setLockToast(`🔗 تم ربط الوجبة المشتركة (${b.name}) بنجاح — أي تعديل سيظهر فوراً للطرفين`);
                      if (lockToastTimerRef.current !== null) {
                        window.clearTimeout(lockToastTimerRef.current);
                      }
                      lockToastTimerRef.current = window.setTimeout(() => {
                        setLockToast(null);
                        lockToastTimerRef.current = null;
                      }, 4500);
                    }
                  }}
                  onRefreshBatches={() => {
                    loadAllData(false);
                    refreshPendingSyncCount();
                  }}
                  isSignedIn={Boolean(realFirebaseUid)}
                  onRequestSignIn={handleReauthForSharing}
                />
              )}

              {activeTab === 'daily_log' && (
                <DailyLogView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  onSaveRecord={handleSaveRecord}
                  onUpdateArrivalDateTime={handleUpdateArrivalDateTime}
                />
              )}

              {activeTab === 'mortality' && (
                <MortalityView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  mortalities={mortalities}
                  consumptions={consumptions}
                  onAddMortalityRecord={(m) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveMortalityRecord(m);
                    loadAllData(true);
                  }}
                  onDeleteMortalityRecord={(ageDays) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    if (activeBatch) {
                      deleteMortalityRecord(activeBatch.id, ageDays);
                      loadAllData(true);
                    }
                  }}
                  onDeleteDayCompletely={(ageDays) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    if (activeBatch) {
                      deleteDailyRecordCompletely(activeBatch.id, ageDays);
                      loadAllData(true);
                    }
                  }}
                  onSaveConsumption={(c) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveConsumptionRecord(c);
                    loadAllData(true);
                  }}
                  onDeleteConsumption={(id) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    deleteConsumptionRecord(id);
                    loadAllData(true);
                  }}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'diagnostics' && (
                <DiagnosticsView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  healthEvents={healthEvents}
                  onSaveHealthEvent={handleSaveHealthEvent}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'expenses' && (
                <ExpensesView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  settings={settings}
                  onSaveExpense={handleSaveExpense}
                  onDeleteExpense={handleDeleteExpense}
                  batches={batches}
                />
              )}

              {activeTab === 'sales' && (
                <SalesEconomicsView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  settings={settings}
                  saleInvoices={saleInvoices}
                  manureSales={manureSales}
                  isRecordsLocked={isActiveBatchLocked}
                  onToggleRecordsLock={(locked) => handleToggleRecordsLock(activeBatch.id, locked)}
                  onSaveSale={(s) => {
                    if (isActiveBatchLocked && activeBatch.status === 'completed') {
                      notifyBatchLocked();
                      return;
                    }
                    saveSale(s);
                    loadAllData(true);
                  }}
                  onSaveSaleInvoice={(inv) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveSaleInvoice(inv);
                    loadAllData(true);
                  }}
                  onDeleteSaleInvoice={(id) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    deleteSaleInvoice(id);
                    loadAllData(true);
                  }}
                  onSaveManureSale={handleSaveManureSale}
                  onDeleteManureSale={handleDeleteManureSale}
                  onCompleteBatch={handleCompleteBatch}
                  onOpenNewBatchModal={() => setIsNewBatchModalOpen(true)}
                  onShowWhyModal={handleShowWhy}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'charts' && (
                <ChartsView key={activeBatch.id} batch={activeBatch} records={records} />
              )}

              {activeTab === 'performance' && (
                <PerformanceKPIsView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'timeline' && (
                <TimelineView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  healthEvents={healthEvents}
                  decisions={decisions}
                  onAddDecision={(d) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveDecision(d);
                    loadAllData(true);
                  }}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'chat' && (
                <ChatAssistantView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  healthEvents={healthEvents}
                  vaccines={vaccines}
                  healthLogs={healthLogs}
                  chatMessages={chatMessages}
                  batches={batches}
                  isRecordsLocked={isActiveBatchLocked}
                  isChatControlLocked={Boolean(activeBatch.isChatControlLocked)}
                  onToggleChatControlLock={(locked) => handleToggleChatControlLock(activeBatch.id, locked)}
                  onNavigateTab={setActiveTab}
                  onSelectBatch={handleSelectBatch}
                  onSendMessage={(msg) => {
                    saveChatMessage(msg, activeBatch.id);
                    setChatMessages((prev) => {
                      const stored = getChatMessages(activeBatch.id);
                      if (stored.some((m) => m.id === msg.id)) return stored;
                      return [...prev, msg];
                    });
                  }}
                  onApplyAction={handleApplyChatAction}
                  onUpdateMessageAction={(msgId, status) => {
                    updateChatMessageAction(msgId, status);
                    setChatMessages(getChatMessages(activeBatch.id));
                  }}
                  onClearChat={() => {
                    clearChatMessages(activeBatch.id);
                    setChatMessages([]);
                  }}
                />
              )}

              {activeTab === 'academy' && (
                <AcademyView onShowWhyModal={handleShowWhy} />
              )}

              {activeTab === 'compare' && (
                <BatchComparisonView
                  key={activeBatch.id}
                  batches={batches}
                  records={records}
                  expenses={expenses}
                />
              )}

              {activeTab === 'environment' && (
                <EnvironmentView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'lighting' && (
                <LightingProgramView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                />
              )}

              {(activeTab === 'feed_water' || activeTab === 'feed' || activeTab === 'water') && (
                <FeedWaterView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  onShowWhyModal={handleShowWhy}
                  onNavigateTab={setActiveTab}
                  onSaveFeedEvents={(events) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveBatchFeedEvents(activeBatch.id, events);
                    loadAllData(true);
                  }}
                  onSaveWaterEvents={(events) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveBatchWaterEvents(activeBatch.id, events);
                    loadAllData(true);
                  }}
                />
              )}

              {(activeTab === 'health_program' || activeTab === 'vaccines' || activeTab === 'medications') && (
                <HealthProgramView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  vaccines={vaccines}
                  healthLogs={healthLogs}
                  healthProducts={healthProducts}
                  diseaseMemory={diseaseMemory}
                  expenses={expenses}
                  chatMessages={chatMessages}
                  onSaveVaccine={(v) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveVaccine(v);
                    loadAllData(true);
                  }}
                  onDeleteVaccine={(id) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    deleteVaccine(id);
                    loadAllData(true);
                  }}
                  onSaveHealthLog={(log) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveHealthAdministrationLog(log);
                    loadAllData(true);
                  }}
                  onDeleteHealthLog={(id) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    const logToDelete = healthLogs.find((l) => l.id === id);
                    if (logToDelete && activeBatch) {
                      removeTreatmentFromDay(activeBatch.id, logToDelete.ageDays, logToDelete.productName);
                    }
                    deleteHealthAdministrationLog(id);
                    loadAllData(true);
                  }}
                  onUpdateDayMedication={(ageDays, newMeds) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    if (activeBatch) {
                      updateDailyRecordMedications(activeBatch.id, ageDays, newMeds);
                      loadAllData(true);
                    }
                  }}
                  onSaveHealthProduct={(prod) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveHealthProduct(prod);
                    loadAllData(true);
                  }}
                  onSaveDiseaseMemory={(rec) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveDiseaseMemory(rec);
                    loadAllData(true);
                  }}
                  onAddExpense={handleSaveExpense}
                  onShowWhyModal={handleShowWhy}
                />
              )}

              {activeTab === 'weights' && (
                <WeightsAnalyticsView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  weights={weights}
                  onSaveWeight={(w) => {
                    if (isActiveBatchLocked) {
                      notifyBatchLocked();
                      return;
                    }
                    saveWeightRecord(w);
                    loadAllData(true);
                  }}
                  onShowWhyModal={handleShowWhy}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'report' && (
                <FinalReportView
                  key={activeBatch.id}
                  batch={activeBatch}
                  records={records}
                  expenses={expenses}
                  healthEvents={healthEvents}
                  settings={settings}
                  onShowWhyModal={handleShowWhy}
                />
              )}
            </>
          ) : (
            <div className="p-12 text-center text-slate-300 bg-slate-900 border border-slate-800 rounded-3xl space-y-4 max-w-lg mx-auto my-12 shadow-2xl">
              <span className="text-4xl block">🐔</span>
              <h3 className="text-lg font-bold text-white">لا توجد وجبة نشطة حالياً</h3>
              <p className="text-xs text-slate-400">
                يمكنك إضافة وجبة جديدة بحقل نظيف من الصفر ومتابعتها يومياً بالكامل من استقبال الصيصان حتى التسويق.
              </p>
              <button
                onClick={() => setIsNewBatchModalOpen(true)}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/40 transition active:scale-95"
              >
                ➕ إضافة وجبة جديدة الآن
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Global Modals */}
      {activeBatch && (
        <>
          <QuickLogModal
            isOpen={isQuickLogOpen}
            onClose={() => setIsQuickLogOpen(false)}
            batch={activeBatch}
            lastRecord={lastRecord}
            onSaveQuickRecord={handleSaveRecord}
          />

          <MorningReportModal
            isOpen={isMorningReportOpen}
            onClose={() => setIsMorningReportOpen(false)}
            batch={activeBatch}
            lastRecord={lastRecord}
            tasks={tasks}
            onToggleTask={handleToggleTask}
          />

          <EveningCloseModal
            isOpen={isEveningCloseOpen}
            onClose={() => setIsEveningCloseOpen(false)}
            batch={activeBatch}
            lastRecord={lastRecord}
          />
        </>
      )}

      <NewBatchModal
        isOpen={isNewBatchModalOpen}
        onClose={() => setIsNewBatchModalOpen(false)}
        existingBatches={batches}
        onSaveBatch={(newBatch, startFreshClean) => {
          if (startFreshClean) {
            resetWithFreshBatch(newBatch);
          } else {
            activateNewBatch(newBatch);
          }
          loadAllData(true);
          setActiveTab('dashboard');
        }}
      />

      <WhyModal
        isOpen={whyModalData.isOpen}
        onClose={() => setWhyModalData({ isOpen: false, title: '', reason: '' })}
        title={whyModalData.title}
        reason={whyModalData.reason}
      />

      <InstallAppModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />

      <GoogleAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onManualSync={handleManualSync}
        syncStatus={syncStatus}
        lastSyncTime={lastSyncTime}
        batchesCount={batches.length}
        isAuthVerified={Boolean(realFirebaseUid)}
        onReauthSafe={async () => {
          const ok = await handleReauthForSharing();
          if (!ok) {
            throw new Error('تعذر إتمام تسجيل الدخول بجوجل. تأكد من السماح بالنوافذ المنبثقة وحاول مرة أخرى.');
          }
        }}
      />
    </div>
  );
}
