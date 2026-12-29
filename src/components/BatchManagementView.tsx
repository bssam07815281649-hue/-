import React, { useState } from 'react';
import { Batch, BreedType, BatchFullPackage } from '../types/poultry';
import { NumberInput } from './NumberInput';
import {
  Layers,
  Plus,
  Calendar,
  CheckCircle2,
  Building,
  Scale,
  Activity,
  ArrowRight,
  Trash2,
  AlertTriangle,
  RotateCcw,
  Edit3,
  Key,
  Share2,
  Copy,
  Download,
  Check,
  Sparkles,
  RefreshCw,
  FileText,
  X,
  ExternalLink,
  QrCode,
  CheckCircle,
  ChevronDown,
  CloudUpload,
} from 'lucide-react';
import {
  generateBatchShareCode,
  publishBatchToCloud,
  fetchBatchByShareCode,
  joinSharedBatch,
  fetchSharedBatchMembers,
  disableBatchLiveSharing,
  syncSharedBatchNow,
  SharedBatchMember,
} from '../lib/batchShareService';
import {
  importBatchFullPackage,
  generateUniqueBatchId,
  isSharedBatchPendingSync,
} from '../lib/storage';

interface BatchManagementViewProps {
  batches: Batch[];
  activeBatch: Batch | null;
  onSelectBatch: (id: string) => void;
  onSaveBatch: (batch: Batch) => void;
  onUpdateBatchName?: (id: string, newName: string) => void;
  onDeleteBatch?: (id: string) => void;
  onResetCleanBatch?: (batch: Batch) => void;
  onImportBatch?: (batch: Batch) => void;
  onRefreshBatches?: () => void;
  isSignedIn?: boolean;
  onRequestSignIn?: () => Promise<boolean> | void;
}

export const BatchManagementView: React.FC<BatchManagementViewProps> = ({
  batches,
  activeBatch,
  onSelectBatch,
  onSaveBatch,
  onUpdateBatchName,
  onDeleteBatch,
  onResetCleanBatch,
  onImportBatch,
  onRefreshBatches,
  isSignedIn = false,
  onRequestSignIn,
}) => {
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [cleanResetMode, setCleanResetMode] = useState<boolean>(false);
  const [isPreviousBatchesOpen, setIsPreviousBatchesOpen] = useState<boolean>(false);

  // Batch Renaming State
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');

  // 3-Step Delete Confirmation State
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    batchId: string;
    batchName: string;
    step: 1 | 2 | 3;
    typedConfirmText: string;
  } | null>(null);

  // Batch Share & Cloud Transfer State
  const [copiedBatchId, setCopiedBatchId] = useState<string | null>(null);
  const [sharingBatch, setSharingBatch] = useState<Batch | null>(null);
  const [sharingResult, setSharingResult] = useState<{
    shareCode: string;
    portableCode: string;
    isLiveEnabled?: boolean;
    needsSignIn?: boolean;
    cloudError?: string;
  } | null>(null);
  const [sharingMembers, setSharingMembers] = useState<SharedBatchMember[]>([]);
  const [isPublishingCloud, setIsPublishingCloud] = useState<boolean>(false);
  const [copiedModalCode, setCopiedModalCode] = useState<boolean>(false);
  const [copiedPortableCode, setCopiedPortableCode] = useState<boolean>(false);

  // Batch Import / Join Shared Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [importCodeInput, setImportCodeInput] = useState<string>('');
  const [isFetchingImport, setIsFetchingImport] = useState<boolean>(false);
  const [isJoiningShared, setIsJoiningShared] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [fetchedPackage, setFetchedPackage] = useState<BatchFullPackage | null>(null);
  const [fetchedMeta, setFetchedMeta] = useState<{
    source: 'cloud' | 'offline_code';
    shareCode: string;
    revision: number;
    ownerId?: string;
    updatedByEmail?: string;
  } | null>(null);
  const [importOverrideName, setImportOverrideName] = useState<string>('');
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  const [copyFeedback, setCopyFeedback] = useState<{
    batchId: string;
    type: 'success' | 'error' | 'publishing';
    needsSignIn?: boolean;
    message: string;
  } | null>(null);

  // Quick 1-click copy code on the card (publishes FIRST so the copied code is guaranteed active)
  const handleCopyBatchCode = async (b: Batch) => {
    const initialCode = b.shareCode || generateBatchShareCode(b);
    setCopyFeedback({ batchId: b.id, type: 'publishing', message: 'جاري تفعيل المشاركة المباشرة ونسخ المعرف...' });
    try {
      const res = await publishBatchToCloud(b.id, initialCode);
      const finalCode = res.shareCode;

      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(finalCode).catch(() => {});
      }
      if (onRefreshBatches) onRefreshBatches();

      if (res.isLiveEnabled) {
        setCopiedBatchId(b.id);
        setTimeout(() => setCopiedBatchId(null), 2500);
        setCopyFeedback({
          batchId: b.id,
          type: 'success',
          message: res.codeRotated
            ? `تم تحديث المعرف وتفعيل المشاركة المباشرة ونسخ (${finalCode})`
            : `تم تفعيل المشاركة المباشرة ونسخ المعرف (${finalCode}) بنجاح`,
        });
      } else {
        setCopyFeedback({
          batchId: b.id,
          type: 'error',
          needsSignIn: res.needsSignIn,
          message: res.cloudError || 'تعذر تفعيل المشاركة المباشرة على السحابة.',
        });
      }
    } catch (err: any) {
      setCopyFeedback({
        batchId: b.id,
        type: 'error',
        message: err?.message || 'تعذر تفعيل المشاركة المباشرة للوجبة.',
      });
    }
  };

  // Explicit 1-tap upload & pull sync for a live-shared batch
  const handleSyncSharedBatch = async (b: Batch) => {
    const code = b.shareCode || generateBatchShareCode(b);
    setCopyFeedback({
      batchId: b.id,
      type: 'publishing',
      message: 'جاري رفع ومزامنة التعديلات مع السحابة...',
    });
    const res = await syncSharedBatchNow(b.id, code);
    if (onRefreshBatches) onRefreshBatches();

    if (res.status === 'synced' || res.status === 'pulled') {
      setCopyFeedback({
        batchId: b.id,
        type: 'success',
        message: res.message || 'تمت مزامنة الوجبة بنجاح.',
      });
    } else {
      setCopyFeedback({
        batchId: b.id,
        type: 'error',
        needsSignIn: res.status === 'needs_signin',
        message: res.message || 'تعذرت المزامنة الآن. التعديلات محفوظة على جهازك.',
      });
    }
  };

  // Open Full Share Dialog
  const handleOpenShareModal = async (b: Batch) => {
    setSharingBatch(b);
    setCopiedModalCode(false);
    setCopiedPortableCode(false);
    setIsPublishingCloud(true);
    setSharingResult(null);
    setSharingMembers([]);

    const initialCode = b.shareCode || generateBatchShareCode(b);
    try {
      const res = await publishBatchToCloud(b.id, initialCode);
      setSharingResult({
        shareCode: res.shareCode,
        portableCode: res.portableCode,
        isLiveEnabled: res.isLiveEnabled,
        needsSignIn: res.needsSignIn,
        cloudError: res.cloudError,
      });
      if (onRefreshBatches) onRefreshBatches();
      if (res.isLiveEnabled) {
        const members = await fetchSharedBatchMembers(res.shareCode);
        setSharingMembers(members);
      }
    } catch (err: any) {
      setSharingResult({
        shareCode: initialCode,
        portableCode: '',
        isLiveEnabled: false,
        cloudError: err?.message || 'تعذر تفعيل المشاركة المباشرة للوجبة.',
      });
    } finally {
      setIsPublishingCloud(false);
    }
  };

  // Search & Fetch batch by code
  const handleSearchAndVerifyCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!importCodeInput.trim()) {
      setImportError('يرجى إدخال أو لصق معرف الوجبة أولاً');
      return;
    }
    setIsFetchingImport(true);
    setImportError(null);
    setFetchedPackage(null);
    setFetchedMeta(null);
    setImportSuccessMsg(null);

    try {
      const res = await fetchBatchByShareCode(importCodeInput);
      setFetchedPackage(res.pkg);
      setFetchedMeta({
        source: res.source,
        shareCode: res.shareCode,
        revision: res.revision,
        ownerId: res.ownerId,
        updatedByEmail: res.updatedByEmail,
      });
      setImportOverrideName(res.pkg.batch.name);
    } catch (err: any) {
      setImportError(err.message || 'تعذر العثور على الوجبة بهذا المعرف');
    } finally {
      setIsFetchingImport(false);
    }
  };

  // Confirm Join (Live Shared) or Offline Import
  const handleConfirmImport = async () => {
    if (!fetchedPackage) return;
    setIsJoiningShared(true);
    setImportError(null);
    try {
      const isCloudLive = fetchedMeta?.source === 'cloud' && Boolean(fetchedMeta.shareCode);
      if (isCloudLive && fetchedMeta) {
        await joinSharedBatch(fetchedMeta.shareCode, fetchedMeta.ownerId);
      }

      const result = importBatchFullPackage(fetchedPackage, importOverrideName, {
        shareCode: fetchedMeta?.shareCode,
        isLiveShared: isCloudLive,
        revision: fetchedMeta?.revision,
        linkExistingByShareCode: isCloudLive,
      });

      setImportSuccessMsg(
        isCloudLive
          ? `🔗 تم الانضمام إلى الوجبة المشتركة (${result.batch.name}) بنجاح! أي تعديل منك أو من صاحب الوجبة سيظهر للطرفين فوراً.`
          : `✅ تم استيراد الوجبة (${result.batch.name}) بنجاح مع ${result.stats.dailyRecordsCount} يوم و${result.stats.invoicesCount} وصل بيع!`
      );
      setTimeout(() => {
        setIsImportModalOpen(false);
        setFetchedPackage(null);
        setFetchedMeta(null);
        setImportCodeInput('');
        setImportSuccessMsg(null);
        if (onImportBatch) {
          onImportBatch(result.batch);
        } else {
          onSelectBatch(result.batch.id);
        }
      }, 1500);
    } catch (err: any) {
      setImportError('حدث خطأ أثناء ربط الوجبة المشتركة: ' + (err?.message || ''));
    } finally {
      setIsJoiningShared(false);
    }
  };

  // New batch form state
  const autoBatchId = generateUniqueBatchId(batches);

  const [name, setName] = useState<string>(`وجبة ${new Date().toLocaleDateString('ar-IQ', { month: 'long', year: 'numeric' })}`);
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [initialChicks, setInitialChicks] = useState<number>(3300);
  const [breed, setBreed] = useState<BreedType>('Ross 308');
  const [hatcherySource, setHatcherySource] = useState<string>('مفقس دجلة المركزي');
  const [arrivalAge, setArrivalAge] = useState<number>(1);
  const [initialWeight, setInitialWeight] = useState<number>(42);
  const [houseId, setHouseId] = useState<string>('قاعة رقم 1 (نظام مغلق)');
  const [houseArea, setHouseArea] = useState<number>(850);
  const [rearingType, setRearingType] = useState<'floor' | 'cages'>('floor');
  const [beddingType, setBeddingType] = useState<string>('نشارة خشب بيضاء ناعمة');
  const [feedBrand, setFeedBrand] = useState<string>('شركة الواحة للأعلاف');
  const [waterSource, setWaterSource] = useState<string>('بئر ارتدوازي مع محطة RO');
  const [lightingProgram, setLightingProgram] = useState<string>('24 ساعة أول 3 أيام، ثم 20 ساعة إضاءة و4 عتمة');
  const [ventilationSystem, setVentilationSystem] = useState<string>('تهوية انتقالية مع مراوح 140 سم');
  const [notes, setNotes] = useState<string>('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const newBatch: Batch = {
      id: autoBatchId,
      name,
      startDate,
      initialChicksCount: initialChicks,
      breed,
      hatcherySource,
      arrivalAgeDays: arrivalAge,
      initialWeightGrams: initialWeight,
      houseId,
      houseAreaM2: houseArea,
      rearingType,
      beddingType,
      feedBrand,
      waterSource,
      lightingProgram,
      ventilationSystem,
      notes,
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    if (cleanResetMode && onResetCleanBatch) {
      if (window.confirm('هل أنت متأكد من بدء حقل نظيف من الصفر ومسح بيانات الوجبات السابقة؟ سيتم حفظ إعدادات المزرعة.')) {
        onResetCleanBatch(newBatch);
        setIsCreatingNew(false);
      }
    } else {
      onSaveBatch(newBatch);
      onSelectBatch(newBatch.id);
      setIsCreatingNew(false);
    }
    setNotes('');
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>🐔 إدارة الوجبات والمشاريع المستقلة</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              Batch Projects
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            كل وجبة تُعامل كمشروع مستقل له تاريخه وهلاكاته ومصروفاته دون أي خلط في البيانات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Import Batch via Code Button */}
          <button
            type="button"
            onClick={() => {
              setIsImportModalOpen(true);
              setImportError(null);
              setFetchedPackage(null);
              setImportCodeInput('');
              setImportSuccessMsg(null);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-cyan-950/40 transition active:scale-95 cursor-pointer"
            title="استيراد ونقل وجبة من حساب جيميل آخر بواسطة الكود"
          >
            <Download className="w-4 h-4" />
            <span>📥 استيراد وجبة بواسطة الكود</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCleanResetMode(false);
              setIsCreatingNew(!isCreatingNew);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-900/30 transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>➕ إنشاء وجبة جديدة (حفظ القديم)</span>
          </button>

          {onResetCleanBatch && (
            <button
              onClick={() => {
                setCleanResetMode(true);
                setIsCreatingNew(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-950/80 hover:bg-amber-900 border border-amber-700/80 text-amber-200 font-bold text-xs transition"
              title="مسح البيانات التجريبية وبدء حقل نظيف"
            >
              <RotateCcw className="w-4 h-4 text-amber-400" />
              <span>بدء من الصفر بحقل نظيف</span>
            </button>
          )}
        </div>
      </div>

      {/* Clean Reset Notice Banner */}
      {cleanResetMode && isCreatingNew && (
        <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/60 text-amber-200 text-xs flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <strong className="block font-bold">تنبيه: وضع البدء النظيف من الصفر (Clean Reset)</strong>
            <span>سيتم إنشاء هذه الوجبة كوجبة أساسية وحيدة وحذف بيانات الوجبة التجريبية السابقة لتبدأ حقل حقيقي تماماً.</span>
          </div>
        </div>
      )}

      {/* Create New Batch Form */}
      {isCreatingNew && (
        <form onSubmit={handleCreate} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-5 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-base text-emerald-400 flex items-center gap-2">
              <span>➕ بطاقة تعريف الوجبة الجديدة</span>
            </h3>
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-950 text-slate-300 border border-slate-800">
              Farm Batch ID: <strong className="text-emerald-400">{autoBatchId}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">اسم الوجبة</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">تاريخ إدخال الصيصان</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">عدد الصيصان عند الاستقبال</label>
              <NumberInput
                required
                min="100"
                value={initialChicks}
                onChange={(e) => setInitialChicks(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">سلالة الدجاج (Breed)</label>
              <select
                value={breed}
                onChange={(e) => setBreed(e.target.value as BreedType)}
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
              <label className="text-[11px] text-slate-400 block mb-1">مصدر الصيصان / المفقس</label>
              <input
                type="text"
                value={hatcherySource}
                onChange={(e) => setHatcherySource(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">متوسط وزن الاستلام (غرام)</label>
              <NumberInput
                value={initialWeight}
                onChange={(e) => setInitialWeight(parseInt(e.target.value) || 40)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">القاعة / الحظيرة</label>
              <input
                type="text"
                value={houseId}
                onChange={(e) => setHouseId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">مساحة الحظيرة (م²)</label>
              <NumberInput
                value={houseArea}
                onChange={(e) => setHouseArea(parseInt(e.target.value) || 500)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">شركة ونوع العلف</label>
              <input
                type="text"
                value={feedBrand}
                onChange={(e) => setFeedBrand(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">نوع الفرشة</label>
              <input
                type="text"
                value={beddingType}
                onChange={(e) => setBeddingType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">مصدر مياه الشرب</label>
              <input
                type="text"
                value={waterSource}
                onChange={(e) => setWaterSource(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ملاحظات أولية ومواصفات الاستلام</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="نشاط الصيصان، تجانس الأوزان، حرارة صندوق النقل..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsCreatingNew(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg"
            >
              حفظ وتفعيل الوجبة
            </button>
          </div>
        </form>
      )}

      {/* Active Batch Card + Compact Collapsible Dropdown for Saved Old Batches */}
      {(() => {
        const currentActiveBatch = activeBatch || batches[0] || null;
        const previousBatches = currentActiveBatch
          ? batches.filter((b) => b.id !== currentActiveBatch.id)
          : batches;

        return (
          <div className="space-y-4">
            {/* Active Batch Prominent Card */}
            {currentActiveBatch && (
              <div className="p-4 sm:p-5 rounded-2xl border bg-slate-900 border-emerald-500/80 shadow-lg shadow-emerald-950/40 ring-1 ring-emerald-500/40 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-400 border border-slate-700">
                      {currentActiveBatch.id}
                    </span>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-950 text-emerald-300 border border-emerald-700/80 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>الوجبة النشطة الحالية</span>
                    </span>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono border ${
                      currentActiveBatch.status === 'active'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {currentActiveBatch.status === 'active' ? 'قيد التربية' : 'مكتملة (تم البيع)'}
                  </span>
                </div>

                <div>
                  {editingBatchId === currentActiveBatch.id ? (
                    <div className="space-y-2 p-2.5 rounded-xl bg-slate-950 border border-emerald-500/60">
                      <label className="text-[11px] font-bold text-slate-300 block">
                        تعديل اسم الوجبة:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-bold focus:border-emerald-500 focus:outline-none"
                          autoFocus
                        />
                        <button
                          onClick={() => {
                            if (editingName.trim() && onUpdateBatchName) {
                              onUpdateBatchName(currentActiveBatch.id, editingName.trim());
                            }
                            setEditingBatchId(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow transition active:scale-95"
                        >
                          حفظ
                        </button>
                        <button
                          onClick={() => setEditingBatchId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs transition"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base text-white">{currentActiveBatch.name}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {currentActiveBatch.houseId} — السلالة: {currentActiveBatch.breed} — {currentActiveBatch.initialChicksCount.toLocaleString()} صوص
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setEditingBatchId(currentActiveBatch.id);
                          setEditingName(currentActiveBatch.name);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-emerald-300 border border-slate-700 text-xs font-medium transition flex items-center gap-1 shrink-0"
                        title="تعديل اسم الوجبة"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل الاسم</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
                  <div>تاريخ الاستقبال: <span className="font-mono text-white">{currentActiveBatch.startDate}</span></div>
                  <div>العلف: <span className="text-white">{currentActiveBatch.feedBrand}</span></div>
                </div>

                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 shrink-0">
                      <Key className="w-3.5 h-3.5 text-cyan-400" />
                      <span>معرف الوجبة:</span>
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono font-bold text-xs sm:text-sm text-cyan-300 tracking-wider bg-slate-900 px-2.5 py-1 rounded-lg border border-cyan-500/40 select-all whitespace-nowrap"
                    >
                      {currentActiveBatch.shareCode || generateBatchShareCode(currentActiveBatch)}
                    </span>
                    {currentActiveBatch.isLiveShared && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 border ${
                          isSharedBatchPendingSync(currentActiveBatch.shareCode)
                            ? 'text-amber-300 bg-amber-950/70 border-amber-500/50'
                            : 'text-emerald-300 bg-emerald-950/70 border-emerald-600/50'
                        }`}
                      >
                        {isSharedBatchPendingSync(currentActiveBatch.shareCode)
                          ? 'تعديلات بانتظار الرفع'
                          : 'مشاركة مباشرة'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center flex-wrap justify-end gap-1.5 shrink-0">
                    {currentActiveBatch.isLiveShared && (
                      <button
                        type="button"
                        onClick={() => handleSyncSharedBatch(currentActiveBatch)}
                        disabled={copyFeedback?.batchId === currentActiveBatch.id && copyFeedback.type === 'publishing'}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 disabled:opacity-60 text-emerald-200 border border-emerald-500/40 text-xs font-bold transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
                        title="رفع تعديلاتك وجلب تعديلات شريكك الآن"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        <span>مزامنة الآن</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyBatchCode(currentActiveBatch)}
                      disabled={copyFeedback?.batchId === currentActiveBatch.id && copyFeedback.type === 'publishing'}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 disabled:opacity-60 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition flex items-center gap-1.5 active:scale-95 cursor-pointer"
                    >
                      {copyFeedback?.batchId === currentActiveBatch.id && copyFeedback.type === 'publishing' ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>مزامنة...</span>
                        </>
                      ) : copiedBatchId === currentActiveBatch.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400 font-bold">تم النسخ!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الكود</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenShareModal(currentActiveBatch)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                      title="مشاركة الكود وخيارات النقل"
                    >
                      <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                    </button>
                    {onDeleteBatch && (
                      <button
                        onClick={() => {
                          setDeleteModal({
                            isOpen: true,
                            batchId: currentActiveBatch.id,
                            batchName: currentActiveBatch.name,
                            step: 1,
                            typedConfirmText: '',
                          });
                        }}
                        className="p-2 rounded-lg text-red-400 hover:text-white bg-red-950/30 hover:bg-red-900/60 border border-red-900/40 transition"
                        title="مسح هذه الوجبة نهائياً"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {copyFeedback && copyFeedback.batchId === currentActiveBatch.id && (
                  <div
                    className={`text-[11px] font-bold px-3 py-2.5 rounded-xl border space-y-2 ${
                      copyFeedback.type === 'success'
                        ? 'bg-emerald-950/50 border-emerald-600/50 text-emerald-300'
                        : copyFeedback.type === 'error'
                        ? 'bg-rose-950/50 border-rose-600/50 text-rose-200'
                        : 'bg-cyan-950/40 border-cyan-700/50 text-cyan-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {copyFeedback.type === 'error' ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                      ) : copyFeedback.type === 'success' ? (
                        <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                      )}
                      <span>{copyFeedback.message}</span>
                    </div>
                    {copyFeedback.needsSignIn && onRequestSignIn && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await onRequestSignIn();
                          if (ok !== false) {
                            await handleCopyBatchCode(currentActiveBatch);
                          }
                        }}
                        className="w-full py-2 px-3 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer active:scale-95 transition"
                      >
                        <span>تأكيد الدخول بحساب جوجل وتفعيل المشاركة الآن</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Collapsible Compact Dropdown for Previous / Saved Batches */}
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
                      سجل الوجبات السابقة المحفوظة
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
                  <div className="border-t border-slate-800 p-2.5 space-y-1.5 bg-slate-950/50 max-h-96 overflow-y-auto">
                    {previousBatches.map((b) => (
                      <div
                        key={b.id}
                        className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition"
                      >
                        {editingBatchId === b.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              className="flex-1 bg-slate-950 border border-emerald-500/60 rounded-lg px-2.5 py-1 text-xs text-white font-bold focus:outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => {
                                if (editingName.trim() && onUpdateBatchName) {
                                  onUpdateBatchName(b.id, editingName.trim());
                                }
                                setEditingBatchId(null);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"
                            >
                              حفظ
                            </button>
                            <button
                              onClick={() => setEditingBatchId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-800 text-slate-400 text-[11px]"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-bold text-xs text-white truncate max-w-[210px] sm:max-w-xs">
                                  {b.name}
                                </h4>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700/80">
                                  {b.id}
                                </span>
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded font-bold border ${
                                    b.status === 'active'
                                      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/70'
                                      : 'bg-slate-800 text-slate-400 border-slate-700'
                                  }`}
                                >
                                  {b.status === 'active' ? 'نشطة' : 'مكتملة'}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap font-mono">
                                <span>📅 {b.startDate}</span>
                                <span>•</span>
                                <span>🐔 {b.initialChicksCount.toLocaleString()} صوص</span>
                                <span>•</span>
                                <span className="font-sans">{b.breed}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onSelectBatch(b.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/45 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold transition cursor-pointer"
                              >
                                تفعيل
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBatchId(b.id);
                                  setEditingName(b.name);
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-emerald-300 transition"
                                title="تعديل الاسم"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyBatchCode(b)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 transition"
                                title="نسخ كود الوجبة"
                              >
                                {copiedBatchId === b.id ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenShareModal(b)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 transition"
                                title="مشاركة الكود"
                              >
                                <Share2 className="w-3 h-3" />
                              </button>
                              {onDeleteBatch && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteModal({
                                      isOpen: true,
                                      batchId: b.id,
                                      batchName: b.name,
                                      step: 1,
                                      typedConfirmText: '',
                                    });
                                  }}
                                  className="p-1.5 rounded-lg text-red-400 hover:text-white bg-red-950/30 hover:bg-red-900/60 border border-red-900/40 transition"
                                  title="مسح الوجبة"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* 3-Step Delete Confirmation Modal */}
      {deleteModal && deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-500/60 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-in">
            {/* Header with progress */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-red-400">
                <AlertTriangle className="w-5 h-5 animate-pulse" />
                <h4 className="font-black text-sm text-white">
                  مسح الوجبة: {deleteModal.batchName}
                </h4>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-800">
                تأكيد {deleteModal.step} من 3
              </span>
            </div>

            {/* Step 1: Initial Confirmation */}
            {deleteModal.step === 1 && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                  <p className="font-bold text-white text-sm mb-1.5">
                    هل تريد تأكيد مسح الوجبة؟
                  </p>
                  <p>
                    أنت على وشك حذف الوجبة <strong className="text-amber-300 font-mono">"{deleteModal.batchName}"</strong>.
                    هل أنت متأكد من رغبتك بالاستمرار والانتقال للخطوة التالية؟
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setDeleteModal(null)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                  >
                    إلغاء وتراجع
                  </button>
                  <button
                    onClick={() => setDeleteModal({ ...deleteModal, step: 2 })}
                    className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-xs transition shadow-lg flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>نعم، تابع للخطوة 2</span>
                    <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Severe Data Loss Warning */}
            {deleteModal.step === 2 && (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 leading-relaxed space-y-2">
                  <p className="font-black text-red-400 text-sm flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>تحذير شديد الأهمية (تأكيد ثانٍ):</span>
                  </p>
                  <p className="font-bold text-white">
                    هل تريد تأكيد مسح الوجبة وسجلاتها للمرة الثانية؟
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px] pr-1">
                    <li>سيتم مسح كافة السجلات اليومية للأوزان والعلف نهائياً.</li>
                    <li>سيتم حذف جميع سجلات الهلاكات والمصروفات والأدوية.</li>
                    <li>سيتم مسح محادثات واستشارات الخبير البيطري الخاصة بهذه الوجبة.</li>
                    <li>لا يمكن التراجع أو استعادة البيانات بعد الإتمام.</li>
                  </ul>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setDeleteModal(null)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                  >
                    تراجع وإلغاء
                  </button>
                  <button
                    onClick={() => setDeleteModal({ ...deleteModal, step: 3 })}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs transition shadow-lg shadow-red-900/50 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>أنا أعي ذلك، تابع للتأكيد النهائي (3/3)</span>
                    <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Final Critical Confirmation with Name Typing */}
            {deleteModal.step === 3 && (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-red-950 border border-red-600 text-xs text-slate-200 leading-relaxed space-y-2">
                  <p className="font-black text-white text-sm">
                    التأكيد النهائي الحاسم (المرحلة 3):
                  </p>
                  <p className="text-slate-300">
                    هل تريد تأكيد مسح الوجبة نهائياً؟ للتأكيد الأكيد، يرجى كتابة اسم الوجبة:
                  </p>
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-center font-mono font-bold text-amber-300 text-xs select-all">
                    {deleteModal.batchName}
                  </div>
                  <input
                    type="text"
                    placeholder="اكتب اسم الوجبة هنا للتأكيد..."
                    value={deleteModal.typedConfirmText}
                    onChange={(e) => setDeleteModal({ ...deleteModal, typedConfirmText: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 focus:border-red-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 text-center font-bold focus:outline-none"
                    autoFocus
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setDeleteModal(null)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                  >
                    إلغاء
                  </button>
                  <button
                    disabled={deleteModal.typedConfirmText.trim() !== deleteModal.batchName.trim()}
                    onClick={() => {
                      if (onDeleteBatch) {
                        onDeleteBatch(deleteModal.batchId);
                      }
                      setDeleteModal(null);
                    }}
                    className={`flex-1 py-2.5 rounded-xl font-black text-xs transition shadow-lg flex items-center justify-center gap-1.5 ${
                      deleteModal.typedConfirmText.trim() === deleteModal.batchName.trim()
                        ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-900/60 active:scale-95 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>🔥 مسح الوجبة نهائياً الآن</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 📋 MODAL: SHARE / TRANSFER BATCH CODE */}
      {/* ============================================================ */}
      {sharingBatch && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-cyan-500/70 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xl">
                  🔗
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    المشاركة المباشرة للوجبة ({sharingBatch.name})
                  </h3>
                  <p className="text-xs text-slate-400">
                    أرسل المعرف لشريكك أو أخيك ليسجّل بحسابه وتعملا معاً على نفس الوجبة لحظة بلحظة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSharingBatch(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isSignedIn && (
              <div className="p-3 rounded-2xl bg-amber-950/50 border border-amber-500/60 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>جلسة جوجل تحتاج تأكيد سريع لتفعيل المزامنة الحية (لن تُحذف أي بيانات).</span>
                {onRequestSignIn && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await onRequestSignIn();
                      if (ok !== false && sharingBatch) {
                        await handleOpenShareModal(sharingBatch);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    تأكيد الدخول
                  </button>
                )}
              </div>
            )}

            {/* Big Code Card */}
            <div className="bg-gradient-to-b from-slate-950 to-slate-900 border-2 border-cyan-500/40 rounded-2xl p-4 text-center space-y-3">
              <span className="text-xs text-slate-400 block font-bold">
                معرف المشاركة المباشرة للوجبة
              </span>

              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-black text-cyan-300 tracking-widest bg-slate-900 px-4 py-2 rounded-xl border border-cyan-500/50 shadow-inner select-all">
                  {sharingResult?.shareCode || sharingBatch.shareCode || generateBatchShareCode(sharingBatch)}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const code = sharingResult?.shareCode || sharingBatch.shareCode || generateBatchShareCode(sharingBatch);
                    if (navigator?.clipboard?.writeText) {
                      await navigator.clipboard.writeText(code);
                    }
                    setCopiedModalCode(true);
                    setTimeout(() => setCopiedModalCode(false), 2500);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-950/40 active:scale-95 transition cursor-pointer"
                >
                  {copiedModalCode ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-300 font-bold">تم نسخ المعرف بنجاح!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ معرف الوجبة</span>
                    </>
                  )}
                </button>

                {navigator.share && (
                  <button
                    type="button"
                    onClick={() => {
                      const code = sharingResult?.shareCode || sharingBatch.shareCode || generateBatchShareCode(sharingBatch);
                      navigator.share({
                        title: `معرف الوجبة المشتركة: ${sharingBatch.name}`,
                        text: `معرف المشاركة المباشرة لوجبة (${sharingBatch.name}): ${code}\nافتح خانة الوجبات واضغط استيراد/انضمام بواسطة المعرف لتعديل الوجبة معاً مباشرة.`,
                      }).catch(() => {});
                    }}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                    title="مشاركة المعرف عبر التطبيقات"
                  >
                    <Share2 className="w-4 h-4 text-cyan-400" />
                  </button>
                )}
              </div>

              {isPublishingCloud ? (
                <div className="text-[11px] text-cyan-300 flex items-center justify-center gap-1.5 animate-pulse pt-1">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري تفعيل المزامنة المباشرة على السحابة...</span>
                </div>
              ) : sharingResult?.isLiveEnabled ? (
                <div className="text-[11px] text-emerald-400 font-bold flex items-center justify-center gap-1 pt-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>المزامنة المباشرة مفعّلة — أي تعديل يظهر فوراً لدى جميع المشاركين</span>
                </div>
              ) : sharingResult?.cloudError ? (
                <div className="text-[11px] text-amber-300 font-bold flex items-center justify-center gap-1 pt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{sharingResult.cloudError}</span>
                </div>
              ) : null}
            </div>

            {/* Collaborators List */}
            {sharingMembers.length > 0 && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 space-y-2">
                <strong className="text-white block font-bold text-xs">
                  👥 الحسابات المرتبطة بهذه الوجبة ({sharingMembers.length})
                </strong>
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {sharingMembers.map((m) => (
                    <div
                      key={m.userId}
                      className="flex items-center justify-between text-[11px] bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <span className="text-slate-200 font-bold block truncate">{m.displayName}</span>
                        <span className="text-slate-400 font-mono text-[10px] block truncate">{m.email}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        m.role === 'owner'
                          ? 'bg-cyan-950 text-cyan-300 border border-cyan-700/50'
                          : 'bg-emerald-950 text-emerald-300 border border-emerald-700/50'
                      }`}>
                        {m.role === 'owner' ? 'المالك' : 'مشارك'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step-by-Step Instructions */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300 space-y-2">
              <strong className="text-white block font-bold text-sm">
                📌 كيف يعمل التعديل المشترك المباشر؟
              </strong>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-300 text-[11px] leading-relaxed pr-1">
                <li>
                  اضغط <span className="text-cyan-400 font-bold">"نسخ معرف الوجبة"</span> وأرسله لأخيك أو شريكك.
                </li>
                <li>
                  يفتح البرنامج ويسجّل دخوله <span className="text-emerald-400 font-bold">بحساب جوجل الخاص به</span>.
                </li>
                <li>
                  يذهب إلى خانة <span className="text-emerald-400 font-bold">"الوجبات"</span> ويضغط زر <span className="text-cyan-400 font-bold">"استيراد / انضمام بواسطة الكود"</span>.
                </li>
                <li>
                  يلصق المعرف ويؤكد الانضمام — بعدها <span className="text-amber-300 font-bold">أي تعديل منك أو منه يظهر مباشرة عند الطرف الآخر</span>!
                </li>
              </ol>
              {sharingBatch.isLiveShared && (
                <button
                  type="button"
                  onClick={() => {
                    const code = sharingResult?.shareCode || sharingBatch.shareCode;
                    if (code) {
                      disableBatchLiveSharing(sharingBatch.id, code);
                      if (onRefreshBatches) onRefreshBatches();
                      setSharingBatch(null);
                    }
                  }}
                  className="mt-2 text-[11px] text-rose-300 hover:text-rose-200 underline cursor-pointer"
                >
                  إيقاف المزامنة المباشرة على هذا الجهاز
                </button>
              )}
            </div>

            {/* Offline Portable Code Fallback */}
            {sharingResult?.portableCode && sharingResult.portableCode.startsWith('POULTRY_PKG:') && (
              <details className="text-[11px] text-slate-400 border border-slate-800/80 rounded-xl p-2.5">
                <summary className="cursor-pointer font-bold hover:text-slate-300">
                  📁 الكود المشفر اليدوي (للاستيراد المباشر بدون اتصال إنترنت)
                </summary>
                <div className="mt-2 space-y-2">
                  <p className="text-[10px] text-slate-400">
                    يمكنك نسخ هذا الكود المشفر الكامل ولصقه مباشرة في خانة الاستيراد دون الحاجة للاتصال بالسحابة:
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      if (navigator?.clipboard?.writeText) {
                        await navigator.clipboard.writeText(sharingResult.portableCode);
                      }
                      setCopiedPortableCode(true);
                      setTimeout(() => setCopiedPortableCode(false), 2500);
                    }}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-[10px] flex items-center justify-center gap-1"
                  >
                    {copiedPortableCode ? (
                      <span className="text-emerald-400 font-bold">تم نسخ الكود المشفر!</span>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>نسخ الكود المشفر الكامل</span>
                      </>
                    )}
                  </button>
                </div>
              </details>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setSharingBatch(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 📥 MODAL: IMPORT BATCH VIA CODE */}
      {/* ============================================================ */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-cyan-500/70 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xl">
                  🔗
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    الانضمام لوجبة مشتركة أو استيرادها
                  </h3>
                  <p className="text-xs text-slate-400">
                    أدخل معرف الوجبة للعمل عليها بشكل مشترك ومباشر مع صاحبها من حسابك
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsImportModalOpen(false);
                  setFetchedPackage(null);
                  setFetchedMeta(null);
                  setImportError(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isSignedIn && (
              <div className="p-3 rounded-2xl bg-amber-950/50 border border-amber-500/60 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>للانضمام إلى وجبة مشتركة وتبادل التعديلات مباشرة، سجّل دخولك بحساب جوجل.</span>
                {onRequestSignIn && (
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] shrink-0"
                  >
                    تسجيل الدخول
                  </button>
                )}
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={handleSearchAndVerifyCode} className="space-y-3">
              <div>
                <label className="text-slate-300 font-bold block mb-1 text-xs">
                  أدخل أو ألصق كود الوجبة:
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Key className="w-4 h-4 text-cyan-400 absolute right-3 top-3" />
                    <input
                      type="text"
                      required
                      value={importCodeInput}
                      onChange={(e) => {
                        setImportCodeInput(e.target.value);
                        setImportError(null);
                      }}
                      placeholder="مثال: BATCH-8K42M أو الصق الكود المشفر"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-xl pr-9 pl-3 py-2.5 text-xs text-white font-mono uppercase tracking-wider focus:outline-none"
                    />
                  </div>

                  {navigator.clipboard && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          if (text) {
                            setImportCodeInput(text.trim());
                            setImportError(null);
                          }
                        } catch {
                          // clipboard read might be blocked by permission, ignore
                        }
                      }}
                      className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold shrink-0 transition"
                      title="لصق من الحافظة"
                    >
                      لصق
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={isFetchingImport || !importCodeInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-md transition cursor-pointer"
                  >
                    {isFetchingImport ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري الفحص...</span>
                      </>
                    ) : (
                      <>
                        <span>فحص واستخراج</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>

            {/* Error Message */}
            {importError && (
              <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/60 text-xs text-rose-200 flex items-center gap-2 animate-fade-in">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {/* Success Message */}
            {importSuccessMsg && (
              <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/60 text-xs text-emerald-200 flex items-center gap-2 animate-fade-in">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold">{importSuccessMsg}</span>
              </div>
            )}

            {/* Fetched Package Preview */}
            {fetchedPackage && (
              <div className="bg-slate-950/90 border border-emerald-500/50 rounded-2xl p-4 space-y-3 animate-fade-in">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-400 text-base">✅</span>
                    <strong className="text-white text-sm font-bold">
                      تم العثور على الوجبة بنجاح
                    </strong>
                  </div>
                  <span className="text-[11px] font-mono text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800">
                    {fetchedPackage.shareCode || importCodeInput.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">اسم الوجبة الأصلية:</span>
                    <strong className="text-white text-xs">{fetchedPackage.batch.name}</strong>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">السلالة والعدد:</span>
                    <strong className="text-white text-xs font-mono">
                      {fetchedPackage.batch.breed} — {fetchedPackage.batch.initialChicksCount.toLocaleString()} صوص
                    </strong>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">تاريخ البدء:</span>
                    <strong className="text-white text-xs font-mono">{fetchedPackage.batch.startDate}</strong>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">حالة الوجبة:</span>
                    <strong className="text-emerald-400 text-xs">
                      {fetchedPackage.batch.status === 'active' ? 'وجبة نشطة' : 'مكتملة ومسوقة'}
                    </strong>
                  </div>
                </div>

                {/* Package Components Counters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-xs">
                  <div className="p-2 rounded-xl bg-slate-900 text-center border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 font-sans block">سجلات يومية:</span>
                    <strong className="text-cyan-300 font-bold">{fetchedPackage.dailyRecords?.length || 0} يوم</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 text-center border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 font-sans block">مصروفات:</span>
                    <strong className="text-amber-300 font-bold">{fetchedPackage.expenses?.length || 0}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 text-center border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 font-sans block">وصولات بيع:</span>
                    <strong className="text-emerald-300 font-bold">{fetchedPackage.saleInvoices?.length || 0} وصل</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 text-center border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 font-sans block">مبيعات روث:</span>
                    <strong className="text-teal-300 font-bold">{fetchedPackage.manureSales?.length || 0}</strong>
                  </div>
                </div>

                {/* Optional Custom Batch Name in this account */}
                <div className="pt-1">
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    اسم الوجبة في حسابك الحالي (يمكنك تعديله):
                  </label>
                  <input
                    type="text"
                    value={importOverrideName}
                    onChange={(e) => setImportOverrideName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFetchedPackage(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isJoiningShared}
                    onClick={handleConfirmImport}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-60 text-white font-bold text-xs shadow-lg shadow-emerald-950/50 flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    {isJoiningShared ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جاري الربط...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>
                          {fetchedMeta?.source === 'cloud'
                            ? 'انضمام ومزامنة الوجبة مباشرة'
                            : 'تأكيد استيراد الوجبة'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsImportModalOpen(false);
                  setFetchedPackage(null);
                  setImportError(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
