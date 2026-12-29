import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: 'select_account',
});

/**
 * Waits for Firebase Auth to finish restoring persisted session state
 * before returning auth.currentUser (safe timeout fallback for offline use).
 */
export async function getReadyAuthUser(timeoutMs: number = 2500): Promise<User | null> {
  if (auth.currentUser) return auth.currentUser;
  try {
    await Promise.race([
      auth.authStateReady(),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // ignore timeout / offline state
  }
  return auth.currentUser;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection test as required by SKILL.md
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client appears offline.');
    }
  }
}

export function isPopupCancelError(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    msg.includes('auth/popup-closed-by-user') ||
    msg.includes('auth/cancelled-popup-request')
  );
}

// Auth Actions
export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;

    // Save or update user profile
    const userRef = doc(db, 'users', user.uid);
    const nowIso = new Date().toISOString();
    await setDoc(
      userRef,
      {
        userId: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'مربي الدواجن',
        photoURL: user.photoURL || '',
        updatedAt: nowIso,
        createdAt: nowIso,
      },
      { merge: true }
    );

    return user;
  } catch (error) {
    if (isPopupCancelError(error)) {
      console.info('Google Sign-In popup closed before completion.');
    } else {
      console.error('Google Sign-In failed:', error);
    }
    throw error;
  }
}

export async function logOut(): Promise<void> {
  await signOut(auth);
}

// Cloud Farm Sync
export interface CloudSyncData {
  payloadJson: string;
  batchesCount: number;
  activeBatchId: string;
  updatedAt: string;
  clientTimestamp: number;
}

export async function syncGranularFarmCollectionsToFirestore(
  userId: string,
  farmData: {
    farmSettings?: any;
    batches?: any[];
    dailyRecords?: any[];
    expenses?: any[];
    healthEvents?: any[];
    healthLogs?: any[];
    vaccines?: any[];
    tasks?: any[];
    weights?: any[];
    products?: any[];
  }
): Promise<void> {
  try {
    const farmId = `farm_${userId.substring(0, 16)}`;
    const nowIso = new Date().toISOString();

    // 1. Farm document
    await setDoc(
      doc(db, 'farms', farmId),
      {
        id: farmId,
        userId,
        name: farmData.farmSettings?.farmName || 'حقل دواجن الخير',
        ownerName: farmData.farmSettings?.ownerName || 'المربي',
        phone: farmData.farmSettings?.phone || '',
        address: farmData.farmSettings?.address || '',
        currency: farmData.farmSettings?.currency || 'IQD',
        updatedAt: nowIso,
      },
      { merge: true }
    );

    // 2. Flocks
    if (farmData.batches && farmData.batches.length > 0) {
      for (const batch of farmData.batches) {
        await setDoc(
          doc(db, 'flocks', batch.id),
          {
            id: batch.id,
            farmId,
            userId,
            name: batch.name,
            breed: batch.breed,
            entryDate: batch.startDate,
            initialChicksCount: batch.initialChicksCount,
            status: batch.status || 'active',
            houseId: batch.houseId || '1',
            houseAreaM2: batch.houseAreaM2 || 350,
            feedBrand: batch.feedBrand || '',
            notes: batch.notes || '',
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }
    }

    // 3. Daily records, mortality, feed, water, environment
    if (farmData.dailyRecords && farmData.dailyRecords.length > 0) {
      for (const rec of farmData.dailyRecords) {
        const recId = `${rec.batchId}_day_${rec.ageDays}`;
        await setDoc(
          doc(db, 'daily_records', recId),
          {
            id: recId,
            farmId,
            flockId: rec.batchId,
            userId,
            ageDays: rec.ageDays,
            date: rec.date,
            mortality: rec.mortalityCount || 0,
            feedIntakeKg: rec.feedIntakeKg || 0,
            waterIntakeLiters: rec.waterIntakeLiters || 0,
            avgWeightGrams: rec.averageWeightGrams || 0,
            tempMin: rec.tempMin || 0,
            tempMax: rec.tempMax || 0,
            humidity: rec.humidity || 0,
            ventilation: rec.ventilationRate || 0,
            notes: rec.notes || '',
            updatedAt: nowIso,
          },
          { merge: true }
        );

        // Separate mortality collection
        if (rec.mortalityCount && rec.mortalityCount > 0) {
          const mortId = `mort_${rec.batchId}_${rec.ageDays}`;
          await setDoc(
            doc(db, 'mortality', mortId),
            {
              id: mortId,
              farmId,
              flockId: rec.batchId,
              userId,
              ageDays: rec.ageDays,
              date: rec.date,
              count: rec.mortalityCount,
              cause: rec.notes || 'نفوق معتاد',
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }

        // Separate feed records collection
        if (rec.feedIntakeKg && rec.feedIntakeKg > 0) {
          const feedId = `feed_${rec.batchId}_${rec.ageDays}`;
          await setDoc(
            doc(db, 'feed_records', feedId),
            {
              id: feedId,
              farmId,
              flockId: rec.batchId,
              userId,
              ageDays: rec.ageDays,
              date: rec.date,
              amountKg: rec.feedIntakeKg,
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }

        // Separate water records collection
        if (rec.waterIntakeLiters && rec.waterIntakeLiters > 0) {
          const waterId = `water_${rec.batchId}_${rec.ageDays}`;
          await setDoc(
            doc(db, 'water_records', waterId),
            {
              id: waterId,
              farmId,
              flockId: rec.batchId,
              userId,
              ageDays: rec.ageDays,
              date: rec.date,
              amountLiters: rec.waterIntakeLiters,
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }

        // Separate environment collection
        const envId = `env_${rec.batchId}_${rec.ageDays}`;
        await setDoc(
          doc(db, 'environment_records', envId),
          {
            id: envId,
            farmId,
            flockId: rec.batchId,
            userId,
            ageDays: rec.ageDays,
            date: rec.date,
            tempMin: rec.tempMin || 0,
            tempMax: rec.tempMax || 0,
            humidityPercent: rec.humidity || 0,
            ventilationLevel: rec.ventilationRate || 0,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }
    }

    // 4. Treatments (with strict ACTUAL vs RECOMMENDED segregation)
    if (farmData.healthLogs && farmData.healthLogs.length > 0) {
      for (const log of farmData.healthLogs) {
        const treatId = `treat_${log.id}`;
        await setDoc(
          doc(db, 'treatments', treatId),
          {
            id: treatId,
            farmId,
            flockId: log.batchId,
            userId,
            date: log.date,
            ageDays: log.ageDays,
            productName: log.productName,
            dosage: log.dosage || '',
            durationDays: log.durationDays || 3,
            reason: log.reason || '',
            type: log.type === 'RECOMMENDED' ? 'RECOMMENDED' : 'ACTUAL',
            withdrawalDays: log.withdrawalDays || 0,
            notes: log.notes || '',
            updatedAt: nowIso,
          },
          { merge: true }
        );

        // Supplements if product is vitamin/tonic/flusher
        const pLower = (log.productName || '').toLowerCase();
        if (pLower.includes('فيتامين') || pLower.includes('منشط') || pLower.includes('غسيل') || pLower.includes('أملاح')) {
          const suppId = `supp_${log.id}`;
          await setDoc(
            doc(db, 'supplements', suppId),
            {
              id: suppId,
              farmId,
              flockId: log.batchId,
              userId,
              date: log.date,
              ageDays: log.ageDays,
              productName: log.productName,
              dosage: log.dosage || '',
              type: log.type === 'RECOMMENDED' ? 'RECOMMENDED' : 'ACTUAL',
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }
      }
    }

    // 5. Vaccinations
    if (farmData.vaccines && farmData.vaccines.length > 0) {
      for (const vac of farmData.vaccines) {
        const vacId = `vac_${vac.id}`;
        await setDoc(
          doc(db, 'vaccinations', vacId),
          {
            id: vacId,
            farmId,
            flockId: vac.batchId || 'general',
            userId,
            ageDays: vac.targetAgeDays,
            vaccineName: vac.vaccineName,
            diseaseTarget: vac.diseaseTarget,
            method: vac.administrationMethod,
            status: vac.isCompleted ? 'ACTUAL' : 'RECOMMENDED',
            notes: vac.notes || '',
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }
    }

    // 6. Disease Cases and Observations
    if (farmData.healthEvents && farmData.healthEvents.length > 0) {
      for (const evt of farmData.healthEvents) {
        const caseId = `case_${evt.id}`;
        await setDoc(
          doc(db, 'cases', caseId),
          {
            id: caseId,
            farmId,
            flockId: evt.batchId,
            userId,
            ageDays: evt.ageDays,
            title: evt.title,
            symptoms: evt.symptoms || '',
            probableDiagnosis: evt.probableDiagnosis || evt.title,
            differentialDiagnosis: evt.differentialDiagnosis || '',
            treatmentPlan: evt.treatmentPlan || '',
            outcome: evt.outcome || 'pending',
            updatedAt: nowIso,
          },
          { merge: true }
        );

        // Observation record
        const obsId = `obs_${evt.id}`;
        await setDoc(
          doc(db, 'observations', obsId),
          {
            id: obsId,
            farmId,
            flockId: evt.batchId,
            userId,
            ageDays: evt.ageDays,
            category: 'health',
            note: `${evt.title}: ${evt.symptoms || ''}`,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }
    }

    // 7. Weights
    if (farmData.weights && farmData.weights.length > 0) {
      for (const w of farmData.weights) {
        const wId = `weight_${w.id}`;
        await setDoc(
          doc(db, 'weights', wId),
          {
            id: wId,
            farmId,
            flockId: w.batchId,
            userId,
            ageDays: w.ageDays,
            date: w.date,
            weightGrams: w.averageWeightGrams,
            sampleSize: w.sampleCount || 0,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }
    }
  } catch (err) {
    console.warn('Granular collections sync notice:', err);
  }
}

export async function uploadFarmDataToCloud(
  userId: string,
  payloadJson: string,
  activeBatchId: string = ''
): Promise<void> {
  const path = `users/${userId}/sync/current`;
  try {
    let parsedCount = 0;
    try {
      const parsed = JSON.parse(payloadJson);
      parsedCount = parsed.batches?.length || 0;
    } catch {
      // ignore
    }

    const syncDoc = doc(db, 'users', userId, 'sync', 'current');
    const now = new Date();
    await setDoc(syncDoc, {
      id: 'current',
      userId,
      payloadJson,
      batchesCount: parsedCount,
      activeBatchId,
      updatedAt: now.toISOString(),
      clientTimestamp: now.getTime(),
    });

    // Update user profile last sync
    const userRef = doc(db, 'users', userId);
    await setDoc(
      userRef,
      {
        userId,
        updatedAt: now.toISOString(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchFarmDataFromCloud(userId: string): Promise<CloudSyncData | null> {
  const path = `users/${userId}/sync/current`;
  try {
    const syncDoc = doc(db, 'users', userId, 'sync', 'current');
    const snap = await getDoc(syncDoc);
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    return {
      payloadJson: data.payloadJson || '',
      batchesCount: data.batchesCount || 0,
      activeBatchId: data.activeBatchId || '',
      updatedAt: data.updatedAt || '',
      clientTimestamp: data.clientTimestamp || 0,
    };
  } catch (error: any) {
    // If offline or network unavailable, do not crash callers: return null gracefully
    console.warn('Cloud sync fetch note (offline or connection issue):', error?.message || error);
    return null;
  }
}
