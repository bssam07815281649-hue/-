import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, getReadyAuthUser, handleFirestoreError, OperationType } from './firebase';
import { Batch, BatchFullPackage } from '../types/poultry';
import {
  getBatchFullPackage,
  setBatchLiveSharedState,
  applyRemoteSharedBatchPackage,
  mergeSharedBatchPackages,
  markSharedBatchPendingSync,
  clearSharedBatchPendingSync,
  isSharedBatchPendingSync,
  getPendingSharedBatches,
} from './storage';

export interface SharedBatchMember {
  userId: string;
  email: string;
  displayName: string;
  role: 'owner' | 'collaborator';
  joinedAt?: unknown;
}

export interface SharedBatchSnapshot {
  shareCode: string;
  ownerId: string;
  batchId: string;
  batchName: string;
  revision: number;
  updatedByUid: string;
  updatedByEmail: string;
  pkg: BatchFullPackage;
}

const SHARE_CODE_REGEX = /^[A-Z0-9_-]{4,64}$/;

export function normalizeShareCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Removes undefined values recursively so Firestore writes never fail.
 */
function sanitizeForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Strips heavy inline base64 data URIs from the cloud snapshot copy only
 * (localStorage keeps full local media) so Firestore's 1MB doc limit never
 * blocks live batch sharing.
 */
function stripHeavyBase64ForCloud<T>(value: T): T {
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.length > 512) {
      return '' as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => stripHeavyBase64ForCloud(item))
      .filter((item) => !(typeof item === 'string' && item === '')) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (k === 'mediaUrls' && Array.isArray(v)) {
        out[k] = v.filter((u) => !(typeof u === 'string' && u.startsWith('data:') && u.length > 512));
      } else if ((k === 'packageImageUrl' || k === 'mediaUrl') && typeof v === 'string' && v.startsWith('data:') && v.length > 512) {
        out[k] = '';
      } else {
        out[k] = stripHeavyBase64ForCloud(v);
      }
    }
    return out as T;
  }
  return value;
}

function formatCloudErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('permission') || lower.includes('permission-denied')) {
    return 'لا توجد صلاحية لحفظ الوجبة على السحابة. تأكد من تسجيل الدخول بحساب جوجل الصحيح.';
  }
  if (lower.includes('exceeds') || lower.includes('maximum allowed size') || lower.includes('too large')) {
    return 'حجم بيانات الوجبة كبير جداً للمزامنة المباشرة (تأكد من عدم إرفاق صور كبيرة).';
  }
  if (lower.includes('quota')) {
    return 'تم الوصول للحد اليومي لقاعدة البيانات. حاول مرة أخرى لاحقاً.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'لا يوجد اتصال بالإنترنت حالياً. تأكد من الشبكة وأعد المحاولة.';
  }
  return 'تعذر تفعيل المزامنة السحابية الآن. تأكد من اتصال الإنترنت وحاول مرة أخرى.';
}

/**
 * Generates a deterministic, stable alphanumeric share code from the batch ID
 * so every render, copy click, and share modal open shows the exact same code.
 */
export function generateBatchShareCode(batch: Batch): string {
  if (batch.shareCode && SHARE_CODE_REGEX.test(batch.shareCode.trim().toUpperCase())) {
    return batch.shareCode.trim().toUpperCase();
  }
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const seed = `${batch.id || 'BATCH'}|${batch.createdAt || ''}`;
  let h1 = 2166136261;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 2246822507) >>> 0;
  }
  let code = '';
  let combined = h1;
  for (let i = 0; i < 6; i++) {
    if (i === 3) combined = h2;
    code += chars.charAt(combined % chars.length);
    combined = Math.floor(combined / chars.length) ^ ((i + 1) * 31);
    if (combined < 0) combined = -combined;
  }
  return `BATCH-${code}`;
}

function generateFreshShareCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `BATCH-${rand}`;
}

function buildPortableCode(pkg: BatchFullPackage, fallbackCode: string): string {
  try {
    const jsonStr = JSON.stringify(pkg);
    return `POULTRY_PKG:${btoa(unescape(encodeURIComponent(jsonStr)))}`;
  } catch {
    return fallbackCode;
  }
}

/**
 * Publishes a batch to Firestore under 'shared_batches/{shareCode}' and activates
 * real-time two-way sharing for the owner.
 */
export async function publishBatchToCloud(
  batchId: string,
  preferredCode?: string,
  attempt: number = 0
): Promise<{
  shareCode: string;
  pkg: BatchFullPackage;
  portableCode: string;
  isLiveEnabled: boolean;
  revision: number;
  codeRotated?: boolean;
  needsSignIn?: boolean;
  cloudError?: string;
}> {
  const rawPkg = getBatchFullPackage(batchId);
  if (!rawPkg) {
    throw new Error('لم يتم العثور على بيانات الوجبة المحددة للمشاركة');
  }

  let shareCode = normalizeShareCode(preferredCode || rawPkg.shareCode || generateBatchShareCode(rawPkg.batch));
  if (!SHARE_CODE_REGEX.test(shareCode)) {
    shareCode = generateBatchShareCode(rawPkg.batch);
  }

  const user = await getReadyAuthUser();
  const nowIso = new Date().toISOString();

  rawPkg.shareCode = shareCode;
  rawPkg.creatorEmail = user?.email || undefined;
  rawPkg.exportedAt = nowIso;
  rawPkg.batch = {
    ...rawPkg.batch,
    shareCode,
    isLiveShared: Boolean(user),
  };

  const portableCode = buildPortableCode(stripHeavyBase64ForCloud(rawPkg), shareCode);

  if (!user) {
    setBatchLiveSharedState(batchId, shareCode, false);
    return {
      shareCode,
      pkg: rawPkg,
      portableCode,
      isLiveEnabled: false,
      needsSignIn: true,
      revision: rawPkg.batch.lastSyncedRevision || 0,
      cloudError: 'انتهت جلسة جوجل في هذا المتصفح. اضغط الزر أدناه لتأكيد الدخول وتفعيل المشاركة المباشرة (بدون حذف أي بيانات).',
    };
  }

  const docPath = `shared_batches/${shareCode}`;
  let revision = rawPkg.batch.lastSyncedRevision || 1;

  try {
    const docRef = doc(db, 'shared_batches', shareCode);
    const memberRef = doc(db, 'shared_batches', shareCode, 'members', user.uid);
    const existingSnap = await getDoc(docRef);

    if (!existingSnap.exists()) {
      const sanitizedPkg = stripHeavyBase64ForCloud(
        sanitizeForFirestore({
          ...rawPkg,
          batch: { ...rawPkg.batch, shareCode, isLiveShared: true, lastSyncedRevision: 1 },
        })
      );

      const byteSize = new Blob([JSON.stringify(sanitizedPkg)]).size;
      if (byteSize > 900_000) {
        throw new Error('Document exceeds maximum allowed size');
      }

      const batchWrite = writeBatch(db);
      batchWrite.set(docRef, {
        shareCode,
        batchId: rawPkg.batch.id,
        batchName: rawPkg.batch.name.slice(0, 150),
        ownerId: user.uid,
        createdByEmail: (user.email || '').slice(0, 254),
        updatedByUid: user.uid,
        updatedByEmail: (user.email || '').slice(0, 254),
        revision: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        package: sanitizedPkg,
      });
      batchWrite.set(memberRef, {
        userId: user.uid,
        email: (user.email || '').slice(0, 254),
        displayName: (user.displayName || 'مالك الوجبة').slice(0, 120),
        role: 'owner',
        joinedAt: serverTimestamp(),
      });
      await batchWrite.commit();
      revision = 1;
    } else {
      const data = existingSnap.data();
      const ownerId = typeof data?.ownerId === 'string' ? data.ownerId : '';
      const currentRev = typeof data?.revision === 'number' ? data.revision : 0;
      const hasValidTimestamp = Boolean(data?.createdAt && typeof data.createdAt === 'object');

      if ((!ownerId || !hasValidTimestamp || currentRev < 1) && attempt < 2) {
        // Legacy document created before live ownership rules; rotate to a fresh valid code and notify caller.
        const freshCode = generateFreshShareCode();
        const rotated = await publishBatchToCloud(batchId, freshCode, attempt + 1);
        return { ...rotated, codeRotated: true };
      }

      if (ownerId && ownerId !== user.uid) {
        const myMemberSnap = await getDoc(memberRef);
        if (!myMemberSnap.exists()) {
          if (attempt < 2) {
            const freshCode = generateFreshShareCode();
            const rotated = await publishBatchToCloud(batchId, freshCode, attempt + 1);
            return { ...rotated, codeRotated: true };
          }
          throw new Error('هذا المعرف مستخدم لوجبة أخرى. يرجى إنشاء معرف جديد.');
        }
      }

      const nextRev = currentRev + 1;
      const sanitizedPkg = stripHeavyBase64ForCloud(
        sanitizeForFirestore({
          ...rawPkg,
          batch: { ...rawPkg.batch, shareCode, isLiveShared: true, lastSyncedRevision: nextRev },
        })
      );

      const byteSize = new Blob([JSON.stringify(sanitizedPkg)]).size;
      if (byteSize > 900_000) {
        throw new Error('Document exceeds maximum allowed size');
      }

      await updateDoc(docRef, {
        batchName: rawPkg.batch.name.slice(0, 150),
        updatedByUid: user.uid,
        updatedByEmail: (user.email || '').slice(0, 254),
        revision: increment(1),
        updatedAt: serverTimestamp(),
        package: sanitizedPkg,
      });

      const ownerMemberSnap = await getDoc(memberRef);
      if (!ownerMemberSnap.exists()) {
        await setDoc(memberRef, {
          userId: user.uid,
          email: (user.email || '').slice(0, 254),
          displayName: (user.displayName || (ownerId === user.uid ? 'مالك الوجبة' : 'شريك')).slice(0, 120),
          role: ownerId === user.uid ? 'owner' : 'collaborator',
          joinedAt: serverTimestamp(),
        });
      }
      revision = nextRev;
    }

    setBatchLiveSharedState(batchId, shareCode, true, revision);
    rawPkg.batch.isLiveShared = true;
    rawPkg.batch.lastSyncedRevision = revision;

    return {
      shareCode,
      pkg: rawPkg,
      portableCode,
      isLiveEnabled: true,
      revision,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn('publishBatchToCloud warning:', message);
    if (message.includes('مستخدم لوجبة أخرى')) {
      throw err;
    }
    try {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    } catch {
      // Fall back gracefully with offline portable code
    }
    setBatchLiveSharedState(batchId, shareCode, false);
    return {
      shareCode,
      pkg: rawPkg,
      portableCode,
      isLiveEnabled: false,
      revision: rawPkg.batch.lastSyncedRevision || 0,
      cloudError: formatCloudErrorMessage(err),
    };
  }
}

/**
 * Fetches a shared batch package by code from Firestore or decodes an offline portable code.
 */
export async function fetchBatchByShareCode(
  inputCode: string
): Promise<{
  pkg: BatchFullPackage;
  source: 'cloud' | 'offline_code';
  shareCode: string;
  revision: number;
  ownerId?: string;
  updatedByEmail?: string;
}> {
  const raw = inputCode.trim();
  if (!raw) {
    throw new Error('يرجى إدخال معرف الوجبة');
  }

  // 1. Offline portable encoded string
  if (raw.startsWith('POULTRY_PKG:')) {
    try {
      const base64Data = raw.replace('POULTRY_PKG:', '');
      const jsonStr = decodeURIComponent(escape(atob(base64Data)));
      const parsed = JSON.parse(jsonStr) as BatchFullPackage;
      if (parsed && parsed.batch) {
        return {
          pkg: parsed,
          source: 'offline_code',
          shareCode: normalizeShareCode(parsed.shareCode || parsed.batch.shareCode || ''),
          revision: 0,
        };
      }
    } catch {
      throw new Error('الكود المشفر غير صالح أو تالف');
    }
  }

  // 2. Cloud live shared batch lookup (requires Google sign-in)
  const readyUser = await getReadyAuthUser();
  if (!readyUser) {
    throw new Error('انتهت جلسة جوجل في هذا المتصفح. اضغط تسجيل الدخول بجوجل أولاً ثم أعد البحث عن المعرف.');
  }

  const cleanCode = normalizeShareCode(raw);
  if (!SHARE_CODE_REGEX.test(cleanCode)) {
    throw new Error('صيغة معرف الوجبة غير صحيحة. مثال: BATCH-8K42M');
  }

  const docPath = `shared_batches/${cleanCode}`;
  try {
    const docRef = doc(db, 'shared_batches', cleanCode);
    const snap = await getDoc(docRef);

    if (snap.exists()) {
      const data = snap.data();
      if (data && data.package && data.package.batch) {
        const pkg = data.package as BatchFullPackage;
        return {
          pkg: {
            ...pkg,
            shareCode: cleanCode,
          },
          source: 'cloud',
          shareCode: cleanCode,
          revision: typeof data.revision === 'number' ? data.revision : 1,
          ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
          updatedByEmail: typeof data.updatedByEmail === 'string' ? data.updatedByEmail : undefined,
        };
      }
    }
  } catch (err: unknown) {
    console.error('Error fetching shared batch from Firestore:', err);
    try {
      handleFirestoreError(err, OperationType.GET, docPath);
    } catch {
      // Throw clean Arabic message to UI
    }
    throw new Error('تعذر جلب الوجبة من السحابة. تأكد من اتصال الإنترنت وصلاحية المعرف.');
  }

  throw new Error(`لم يتم العثور على وجبة مشتركة بهذا المعرف (${cleanCode}). تأكد من أن صاحب الوجبة فعّل المشاركة المباشرة أولاً.`);
}

/**
 * Registers the currently signed-in user as a live collaborator on the shared batch.
 */
export async function joinSharedBatch(shareCode: string, ownerId?: string): Promise<void> {
  const user = await getReadyAuthUser();
  if (!user) {
    throw new Error('يجب تسجيل الدخول بحساب جوجل للانضمام إلى الوجبة المشتركة.');
  }

  const cleanCode = normalizeShareCode(shareCode);
  const memberPath = `shared_batches/${cleanCode}/members/${user.uid}`;
  try {
    const memberRef = doc(db, 'shared_batches', cleanCode, 'members', user.uid);
    const existing = await getDoc(memberRef);
    if (existing.exists()) {
      return;
    }

    await setDoc(memberRef, {
      userId: user.uid,
      email: (user.email || '').slice(0, 254),
      displayName: (user.displayName || user.email?.split('@')[0] || 'شريك').slice(0, 120),
      role: ownerId === user.uid ? 'owner' : 'collaborator',
      joinedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, memberPath);
  }
}

export interface SharedBatchSyncResult {
  status: 'synced' | 'pulled' | 'pending_offline' | 'needs_signin' | 'error';
  revision: number | null;
  merged?: boolean;
  updatedByEmail?: string;
  message?: string;
}

/**
 * Ensures the signed-in collaborator has a membership record before updating a shared batch.
 */
async function ensureSharedBatchMembership(
  shareCode: string,
  user: { uid: string; email: string | null; displayName: string | null },
  ownerId: string
): Promise<void> {
  if (!ownerId || ownerId === user.uid) return;
  const memberRef = doc(db, 'shared_batches', shareCode, 'members', user.uid);
  const memberSnap = await getDoc(memberRef);
  if (!memberSnap.exists()) {
    await setDoc(memberRef, {
      userId: user.uid,
      email: (user.email || '').slice(0, 254),
      displayName: (user.displayName || user.email?.split('@')[0] || 'شريك').slice(0, 120),
      role: 'collaborator',
      joinedAt: serverTimestamp(),
    });
  }
}

/**
 * Atomically syncs a live-shared batch with Firestore:
 * - Saves pending flag if offline or unauthenticated so edits are NEVER lost.
 * - If the remote document is newer and local edits exist, merges both sides cleanly.
 * - If remote is newer and no local edits exist, pulls remote changes locally.
 * - Uses a Firestore transaction so concurrent writes from both partners stay conflict-free.
 */
export async function syncSharedBatchNow(
  batchId: string,
  shareCode: string,
  options?: { forcePushLocal?: boolean }
): Promise<SharedBatchSyncResult> {
  const cleanCode = normalizeShareCode(shareCode);
  if (!SHARE_CODE_REGEX.test(cleanCode)) {
    return { status: 'error', revision: null, message: 'معرف الوجبة غير صالح.' };
  }

  const localPkg = getBatchFullPackage(batchId);
  if (!localPkg) {
    return { status: 'error', revision: null, message: 'لم يتم العثور على الوجبة محلياً.' };
  }

  const hasLocalPending = Boolean(options?.forcePushLocal) || isSharedBatchPendingSync(cleanCode);

  if (!navigator.onLine) {
    if (hasLocalPending) {
      markSharedBatchPendingSync(batchId, cleanCode);
    }
    return {
      status: 'pending_offline',
      revision: localPkg.batch.lastSyncedRevision || null,
      message: 'لا يوجد إنترنت حالياً — تم حفظ التعديلات على الجهاز وستتم مزامنتها تلقائياً عند عودة الشبكة.',
    };
  }

  const user = await getReadyAuthUser();
  if (!user) {
    if (hasLocalPending) {
      markSharedBatchPendingSync(batchId, cleanCode);
    }
    return {
      status: 'needs_signin',
      revision: localPkg.batch.lastSyncedRevision || null,
      message: 'يرجى تأكيد تسجيل الدخول بحساب جوجل لرفع التعديلات إلى السحابة.',
    };
  }

  const docPath = `shared_batches/${cleanCode}`;
  const docRef = doc(db, 'shared_batches', cleanCode);

  try {
    // Check remote state first to ensure membership exists before entering transaction
    const preSnap = await getDoc(docRef);
    if (!preSnap.exists()) {
      // Owner/member lost cloud doc -> publish fresh via publishBatchToCloud
      const pub = await publishBatchToCloud(batchId, cleanCode);
      if (pub.isLiveEnabled) {
        clearSharedBatchPendingSync(cleanCode);
        return { status: 'synced', revision: pub.revision, message: 'تم رفع الوجبة وتفعيل المشاركة المباشرة.' };
      }
      if (hasLocalPending) markSharedBatchPendingSync(batchId, cleanCode);
      return {
        status: pub.needsSignIn ? 'needs_signin' : 'error',
        revision: null,
        message: pub.cloudError || 'تعذر العثور على الوجبة المشتركة على السحابة.',
      };
    }

    const preData = preSnap.data();
    const ownerId = typeof preData?.ownerId === 'string' ? preData.ownerId : '';
    await ensureSharedBatchMembership(cleanCode, user, ownerId);

    const localKnownRev = localPkg.batch.lastSyncedRevision || 0;
    const preRemoteRev = typeof preData?.revision === 'number' ? preData.revision : 1;

    // Pull-only path when there are NO pending local edits and remote is newer
    if (!hasLocalPending) {
      if (preRemoteRev > localKnownRev && preData?.package?.batch) {
        applyRemoteSharedBatchPackage(preData.package as BatchFullPackage, cleanCode, preRemoteRev);
        return {
          status: 'pulled',
          revision: preRemoteRev,
          updatedByEmail: typeof preData.updatedByEmail === 'string' ? preData.updatedByEmail : '',
          message: 'تم جلب أحدث التعديلات من السحابة.',
        };
      }
      return {
        status: 'synced',
        revision: preRemoteRev,
        message: 'الوجبة محدثة ومتزامنة بالفعل.',
      };
    }

    // Transaction: read latest remote revision, merge if needed, write atomically
    let finalRev = localKnownRev;
    let finalMergedPkg: BatchFullPackage | null = null;
    let didMerge = false;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists()) {
        throw new Error('SHARED_DOC_MISSING');
      }
      const data = snap.data();
      const remoteRev = typeof data?.revision === 'number' ? data.revision : 1;
      const remotePkg = data?.package as BatchFullPackage | undefined;

      const latestLocalPkg = getBatchFullPackage(batchId) || localPkg;
      let pkgToPush = latestLocalPkg;

      if (remoteRev > localKnownRev && remotePkg?.batch) {
        pkgToPush = mergeSharedBatchPackages(latestLocalPkg, remotePkg, batchId, cleanCode);
        didMerge = true;
      }

      const nextRev = remoteRev + 1;
      const sanitizedPkg = stripHeavyBase64ForCloud(
        sanitizeForFirestore({
          ...pkgToPush,
          shareCode: cleanCode,
          exportedAt: new Date().toISOString(),
          batch: {
            ...pkgToPush.batch,
            shareCode: cleanCode,
            isLiveShared: true,
            lastSyncedRevision: nextRev,
          },
        })
      );

      const byteSize = new Blob([JSON.stringify(sanitizedPkg)]).size;
      if (byteSize > 900_000) {
        throw new Error('Document exceeds maximum allowed size');
      }

      tx.update(docRef, {
        batchName: pkgToPush.batch.name.slice(0, 150),
        updatedByUid: user.uid,
        updatedByEmail: (user.email || '').slice(0, 254),
        revision: nextRev,
        updatedAt: serverTimestamp(),
        package: sanitizedPkg,
      });

      finalRev = nextRev;
      finalMergedPkg = sanitizedPkg;
    });

    if (finalMergedPkg && didMerge) {
      applyRemoteSharedBatchPackage(finalMergedPkg, cleanCode, finalRev);
    } else {
      setBatchLiveSharedState(batchId, cleanCode, true, finalRev);
    }
    clearSharedBatchPendingSync(cleanCode);

    return {
      status: 'synced',
      revision: finalRev,
      merged: didMerge,
      message: didMerge
        ? 'تم دمج تعديلاتك مع تعديلات شريكك ورفعها بنجاح.'
        : 'تم رفع ومزامنة تعديلاتك على السحابة بنجاح.',
    };
  } catch (err: unknown) {
    if (hasLocalPending) {
      markSharedBatchPendingSync(batchId, cleanCode);
    }
    console.warn('syncSharedBatchNow warning:', err);
    try {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    } catch {
      // keep offline resilience
    }
    return {
      status: navigator.onLine ? 'error' : 'pending_offline',
      revision: null,
      message: formatCloudErrorMessage(err),
    };
  }
}

/**
 * Legacy-compatible wrapper for pushing local edits to a live-shared batch.
 */
export async function pushSharedBatchUpdate(
  batchId: string,
  shareCode: string,
  _expectedNextRevision?: number
): Promise<number | null> {
  markSharedBatchPendingSync(batchId, shareCode);
  const res = await syncSharedBatchNow(batchId, shareCode, { forcePushLocal: true });
  return res.status === 'synced' ? res.revision : null;
}

/**
 * Flushes all shared batches that were edited while offline.
 */
export async function flushAllPendingSharedBatches(): Promise<{
  syncedCount: number;
  failedCount: number;
  mergedCount: number;
}> {
  const pending = Object.values(getPendingSharedBatches());
  let syncedCount = 0;
  let failedCount = 0;
  let mergedCount = 0;

  for (const item of pending) {
    const res = await syncSharedBatchNow(item.batchId, item.shareCode, { forcePushLocal: true });
    if (res.status === 'synced') {
      syncedCount += 1;
      if (res.merged) mergedCount += 1;
    } else {
      failedCount += 1;
    }
  }

  return { syncedCount, failedCount, mergedCount };
}

/**
 * Subscribes to live updates for the currently active shared batch.
 */
export function subscribeToSharedBatch(
  shareCode: string,
  onRemoteUpdate: (snapshot: SharedBatchSnapshot) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const cleanCode = normalizeShareCode(shareCode);
  const docPath = `shared_batches/${cleanCode}`;
  const docRef = doc(db, 'shared_batches', cleanCode);

  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const data = snap.data();
      if (!data || !data.package || !data.package.batch) return;

      onRemoteUpdate({
        shareCode: cleanCode,
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
        batchId: typeof data.batchId === 'string' ? data.batchId : '',
        batchName: typeof data.batchName === 'string' ? data.batchName : data.package.batch.name,
        revision: typeof data.revision === 'number' ? data.revision : 1,
        updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : '',
        updatedByEmail: typeof data.updatedByEmail === 'string' ? data.updatedByEmail : '',
        pkg: data.package as BatchFullPackage,
      });
    },
    (error) => {
      console.error('subscribeToSharedBatch error:', error);
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, docPath);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

/**
 * Fetches collaborators registered on a shared batch (bounded query).
 */
export async function fetchSharedBatchMembers(shareCode: string): Promise<SharedBatchMember[]> {
  const user = await getReadyAuthUser();
  if (!user) return [];
  const cleanCode = normalizeShareCode(shareCode);
  if (!SHARE_CODE_REGEX.test(cleanCode)) return [];

  const path = `shared_batches/${cleanCode}/members`;
  try {
    const q = query(collection(db, 'shared_batches', cleanCode, 'members'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: typeof data.userId === 'string' ? data.userId : d.id,
        email: typeof data.email === 'string' ? data.email : '',
        displayName: typeof data.displayName === 'string' ? data.displayName : 'مشارك',
        role: data.role === 'owner' ? 'owner' : 'collaborator',
        joinedAt: data.joinedAt,
      };
    });
  } catch (err) {
    console.warn('fetchSharedBatchMembers warning:', err);
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch {
      // ignore non-fatal list failure in share modal
    }
    return [];
  }
}

export function disableBatchLiveSharing(batchId: string, shareCode: string): void {
  setBatchLiveSharedState(batchId, shareCode, false);
}
