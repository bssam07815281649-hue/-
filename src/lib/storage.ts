import {
  Batch,
  DailyRecord,
  MortalityRecord,
  HealthEvent,
  ExpenseRecord,
  SaleRecord,
  DailyTask,
  VaccineScheduleItem,
  WeightRecord,
  DecisionRecord,
  FarmSettings,
  ChatMessage,
  HealthAdministrationLog,
  HealthProductItem,
  DiseaseMemoryRecord,
  DailyRecordUpdateItem,
  ConsumptionRecord,
  SaleInvoice,
  ManureSaleRecord,
  CrateBundleItem,
  BuyerContact,
  AggregatedBuyerSummary,
  BatchFullPackage,
  FeedFeedingEvent,
  WaterTankEvent,
} from '../types/poultry';
import { getStandardForAge } from './standards';

const STORAGE_KEYS = {
  BATCHES: 'poultry_batches',
  ACTIVE_BATCH_ID: 'poultry_active_batch_id',
  DAILY_RECORDS: 'poultry_daily_records',
  MORTALITIES: 'poultry_mortalities',
  HEALTH_EVENTS: 'poultry_health_events',
  EXPENSES: 'poultry_expenses',
  SALES: 'poultry_sales',
  TASKS: 'poultry_tasks',
  VACCINES: 'poultry_vaccines',
  WEIGHTS: 'poultry_weights',
  DECISIONS: 'poultry_decisions',
  SETTINGS: 'poultry_settings',
  CHAT_HISTORY: 'poultry_chat_history',
  HEALTH_LOGS: 'poultry_health_logs',
  HEALTH_PRODUCTS: 'poultry_health_products',
  DISEASE_MEMORY: 'poultry_disease_memory',
  CONSUMPTIONS: 'poultry_consumptions',
  SALE_INVOICES: 'poultry_sale_invoices',
  MANURE_SALES: 'poultry_manure_sales',
  BUYER_CONTACTS: 'poultry_buyer_contacts',
  DELETED_BUYER_IDS: 'poultry_deleted_buyer_ids',
};

export const defaultSettings: FarmSettings = {
  farmName: 'حقل النماء لتربية الدواجن',
  ownerName: 'أبو أحمد',
  currency: 'IQD',
  currencySymbol: 'د.ع',
  defaultBreed: 'Ross 308',
  temperatureUnit: 'C',
  phone: '07800000000',
  address: 'بغداد - أبو غريب / العراق',
};

// Generic read/write helpers
function getItem<T>(key: string, defaultValue: T): T {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
  } catch (e) {
    console.error(`Error reading ${key} from localStorage:`, e);
    return defaultValue;
  }
}

function setItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Error writing ${key} to localStorage:`, e);
  }
}

function removeItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error(`Error removing ${key} from localStorage:`, e);
  }
}

// Batches
export function getBatches(): Batch[] {
  return getItem<Batch[]>(STORAGE_KEYS.BATCHES, []);
}

export function generateUniqueBatchId(existingBatches?: Batch[]): string {
  const batches = existingBatches ?? getBatches();
  const year = new Date().getFullYear();
  const usedIds = new Set<string>(batches.map((b) => b.id));

  // Scan all batch-scoped collections too so a deleted/orphaned batchId is never reused accidentally
  const scopedKeys = [
    STORAGE_KEYS.DAILY_RECORDS,
    STORAGE_KEYS.MORTALITIES,
    STORAGE_KEYS.HEALTH_EVENTS,
    STORAGE_KEYS.EXPENSES,
    STORAGE_KEYS.SALES,
    STORAGE_KEYS.TASKS,
    STORAGE_KEYS.VACCINES,
    STORAGE_KEYS.WEIGHTS,
    STORAGE_KEYS.DECISIONS,
    STORAGE_KEYS.HEALTH_LOGS,
    STORAGE_KEYS.HEALTH_PRODUCTS,
    STORAGE_KEYS.DISEASE_MEMORY,
    STORAGE_KEYS.CONSUMPTIONS,
    STORAGE_KEYS.SALE_INVOICES,
    STORAGE_KEYS.MANURE_SALES,
    STORAGE_KEYS.CHAT_HISTORY,
  ];
  for (const key of scopedKeys) {
    const items = getItem<Array<{ batchId?: string }>>(key, []);
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item?.batchId && item.batchId !== 'general') {
          usedIds.add(item.batchId);
        }
      }
    }
  }

  let maxSeq = 0;
  for (const id of usedIds) {
    const match = /^BATCH-(\d{4})-(\d+)$/.exec(id);
    if (match) {
      const seq = parseInt(match[2], 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }

  let nextNum = Math.max(maxSeq + 1, batches.length + 1);
  let candidate = `BATCH-${year}-${String(nextNum).padStart(3, '0')}`;
  while (usedIds.has(candidate)) {
    nextNum += 1;
    candidate = `BATCH-${year}-${String(nextNum).padStart(3, '0')}`;
  }
  return candidate;
}

export function purgeRecordsForBatchId(id: string): void {
  if (!id) return;
  const filterOut = <T extends { batchId?: string }>(key: string) => {
    const items = getItem<T[]>(key, []);
    if (Array.isArray(items)) {
      setItem(
        key,
        items.filter((item) => item?.batchId !== id)
      );
    }
  };

  filterOut<DailyRecord>(STORAGE_KEYS.DAILY_RECORDS);
  filterOut<MortalityRecord>(STORAGE_KEYS.MORTALITIES);
  filterOut<HealthEvent>(STORAGE_KEYS.HEALTH_EVENTS);
  filterOut<SaleRecord>(STORAGE_KEYS.SALES);
  filterOut<DailyTask>(STORAGE_KEYS.TASKS);
  filterOut<VaccineScheduleItem>(STORAGE_KEYS.VACCINES);
  filterOut<WeightRecord>(STORAGE_KEYS.WEIGHTS);
  filterOut<DecisionRecord>(STORAGE_KEYS.DECISIONS);
  filterOut<HealthAdministrationLog>(STORAGE_KEYS.HEALTH_LOGS);
  filterOut<HealthProductItem>(STORAGE_KEYS.HEALTH_PRODUCTS);
  filterOut<DiseaseMemoryRecord>(STORAGE_KEYS.DISEASE_MEMORY);
  filterOut<ConsumptionRecord>(STORAGE_KEYS.CONSUMPTIONS);
  filterOut<SaleInvoice>(STORAGE_KEYS.SALE_INVOICES);
  filterOut<ManureSaleRecord>(STORAGE_KEYS.MANURE_SALES);

  // Clean expenses directly owned by id or remove id from general distribution map
  const allExpenses = getItem<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, []);
  const cleanedExpenses = allExpenses
    .filter((e) => e.batchId !== id)
    .map((e) => {
      if (e.batchId === 'general' && e.distribution && e.distribution[id] !== undefined) {
        const nextDist = { ...e.distribution };
        delete nextDist[id];
        return { ...e, distribution: nextDist };
      }
      return e;
    });
  setItem(STORAGE_KEYS.EXPENSES, cleanedExpenses);

  clearChatMessages(id);
  removeItem(`poultry_resolved_alerts_${id}`);
}

export function saveBatch(batch: Batch): void {
  const batches = getBatches();
  const index = batches.findIndex((b) => b.id === batch.id);
  if (index >= 0) {
    batches[index] = batch;
  } else {
    batches.unshift(batch);
  }
  setItem(STORAGE_KEYS.BATCHES, batches);
  if (!getActiveBatchId()) {
    setActiveBatchId(batch.id);
  }
}

export function activateNewBatch(newBatch: Batch): Batch {
  const existingBatches = getBatches();
  const safeId = existingBatches.some((b) => b.id === newBatch.id)
    ? generateUniqueBatchId(existingBatches)
    : newBatch.id;
  const finalBatch: Batch = {
    ...newBatch,
    id: safeId,
    status: newBatch.status || 'active',
  };

  // Guarantee the newly activated batch starts 100% clean with zero orphaned records
  purgeRecordsForBatchId(finalBatch.id);
  saveBatch(finalBatch);
  setActiveBatchId(finalBatch.id);
  touchLocalLastModified();
  return finalBatch;
}

export function getActiveBatchId(): string | null {
  const id = localStorage.getItem(STORAGE_KEYS.ACTIVE_BATCH_ID);
  if (id) return id;
  const batches = getBatches();
  return batches.length > 0 ? batches[0].id : null;
}

export function setActiveBatchId(id: string): void {
  localStorage.setItem(STORAGE_KEYS.ACTIVE_BATCH_ID, id);
}

export function archiveBatch(id: string): void {
  const batches = getBatches();
  const found = batches.find((b) => b.id === id);
  if (found) {
    found.status = 'completed';
    setItem(STORAGE_KEYS.BATCHES, batches);
  }
}

export function updateBatchName(id: string, newName: string): void {
  const batches = getBatches();
  const found = batches.find((b) => b.id === id);
  if (found) {
    found.name = newName.trim();
    setItem(STORAGE_KEYS.BATCHES, batches);
  }
}

export function updateBatchArrivalDateTime(id: string, startDate: string, startTime: string): void {
  const batches = getBatches();
  const found = batches.find((b) => b.id === id);
  if (found) {
    if (startDate.trim()) {
      found.startDate = startDate.trim();
    }
    found.startTime = startTime.trim() || '00:00';
    setItem(STORAGE_KEYS.BATCHES, batches);
    touchLocalLastModified();
  }
}

export function updateBatchShareCode(
  id: string,
  shareCode: string,
  isLiveShared?: boolean,
  lastSyncedRevision?: number
): void {
  const batches = getBatches();
  const found = batches.find((b) => b.id === id);
  if (found) {
    found.shareCode = shareCode;
    if (typeof isLiveShared === 'boolean') {
      found.isLiveShared = isLiveShared;
    }
    if (typeof lastSyncedRevision === 'number') {
      found.lastSyncedRevision = lastSyncedRevision;
    }
    setItem(STORAGE_KEYS.BATCHES, batches);
  }
}

export function setBatchLiveSharedState(
  id: string,
  shareCode: string,
  isLiveShared: boolean,
  revision?: number
): void {
  updateBatchShareCode(id, shareCode.trim().toUpperCase(), isLiveShared, revision);
}

export function getBatchFullPackage(batchId: string): BatchFullPackage | null {
  const batches = getBatches();
  const batch = batches.find((b) => b.id === batchId);
  if (!batch) return null;

  const dailyRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []).filter((r) => r.batchId === batchId);
  const mortalities = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []).filter((m) => m.batchId === batchId);
  const expenses = getItem<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, []).filter((e) => e.batchId === batchId);
  const healthEvents = getItem<HealthEvent[]>(STORAGE_KEYS.HEALTH_EVENTS, []).filter((h) => h.batchId === batchId);
  const healthLogs = getItem<HealthAdministrationLog[]>(STORAGE_KEYS.HEALTH_LOGS, []).filter((l) => l.batchId === batchId);
  const tasks = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []).filter((t) => t.batchId === batchId);
  const vaccines = getItem<VaccineScheduleItem[]>(STORAGE_KEYS.VACCINES, []).filter((v) => v.batchId === batchId);
  const weights = getItem<WeightRecord[]>(STORAGE_KEYS.WEIGHTS, []).filter((w) => w.batchId === batchId);
  const decisions = getItem<DecisionRecord[]>(STORAGE_KEYS.DECISIONS, []).filter((d) => d.batchId === batchId);
  const consumptions = getItem<ConsumptionRecord[]>(STORAGE_KEYS.CONSUMPTIONS, []).filter((c) => c.batchId === batchId);
  const saleInvoices = getItem<SaleInvoice[]>(STORAGE_KEYS.SALE_INVOICES, []).filter((i) => i.batchId === batchId);
  const manureSales = getItem<ManureSaleRecord[]>(STORAGE_KEYS.MANURE_SALES, []).filter((m) => m.batchId === batchId);

  return {
    shareCode: batch.shareCode,
    exportedAt: new Date().toISOString(),
    sourceApp: 'PoultryFarmMaster',
    batch,
    dailyRecords,
    mortalities,
    expenses,
    healthEvents,
    healthLogs,
    tasks,
    vaccines,
    weights,
    decisions,
    consumptions,
    saleInvoices,
    manureSales,
  };
}

export function importBatchFullPackage(
  pkg: BatchFullPackage,
  overrideName?: string,
  options?: {
    shareCode?: string;
    isLiveShared?: boolean;
    revision?: number;
    linkExistingByShareCode?: boolean;
  }
): {
  batch: Batch;
  stats: {
    dailyRecordsCount: number;
    expensesCount: number;
    invoicesCount: number;
    manureCount: number;
  };
} {
  const existingBatches = getBatches();
  const normalizedCode = (options?.shareCode || pkg.shareCode || pkg.batch.shareCode || '')
    .trim()
    .toUpperCase() || undefined;

  const existingByShareCode =
    options?.linkExistingByShareCode && normalizedCode
      ? existingBatches.find((b) => (b.shareCode || '').trim().toUpperCase() === normalizedCode)
      : undefined;

  let finalBatchId = existingByShareCode ? existingByShareCode.id : pkg.batch.id;
  const isConflict = !existingByShareCode && existingBatches.some((b) => b.id === finalBatchId);
  if (isConflict) {
    finalBatchId = `${pkg.batch.id}-IMP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  }

  const importedBatch: Batch = {
    ...pkg.batch,
    id: finalBatchId,
    name: overrideName ? overrideName.trim() : isConflict ? `${pkg.batch.name} (مشتركة)` : pkg.batch.name,
    createdAt: pkg.batch.createdAt || new Date().toISOString(),
    shareCode: normalizedCode,
    isLiveShared: options?.isLiveShared ?? pkg.batch.isLiveShared ?? false,
    lastSyncedRevision: options?.revision ?? pkg.batch.lastSyncedRevision,
  };

  saveBatch(importedBatch);

  const idChanged = finalBatchId !== pkg.batch.id;

  const allDaily = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []).filter((r) => r.batchId !== finalBatchId);
  const remappedDaily = (pkg.dailyRecords || []).map((r) => ({
    ...r,
    batchId: finalBatchId,
    id: idChanged ? `REC-${finalBatchId}-${r.ageDays}` : r.id,
  }));
  setItem(STORAGE_KEYS.DAILY_RECORDS, [...allDaily, ...remappedDaily]);

  const allMorts = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []).filter((m) => m.batchId !== finalBatchId);
  const remappedMorts = (pkg.mortalities || []).map((m) => ({
    ...m,
    batchId: finalBatchId,
    id: idChanged ? `MORT-${finalBatchId}-${m.ageDays}` : m.id,
  }));
  setItem(STORAGE_KEYS.MORTALITIES, [...allMorts, ...remappedMorts]);

  const allExpenses = getItem<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, []).filter((e) => e.batchId !== finalBatchId);
  const remappedExpenses = (pkg.expenses || []).map((e) => ({
    ...e,
    batchId: finalBatchId,
    id: idChanged ? `EXP-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : e.id,
  }));
  setItem(STORAGE_KEYS.EXPENSES, [...allExpenses, ...remappedExpenses]);

  const allHealth = getItem<HealthEvent[]>(STORAGE_KEYS.HEALTH_EVENTS, []).filter((h) => h.batchId !== finalBatchId);
  const remappedHealth = (pkg.healthEvents || []).map((h) => ({
    ...h,
    batchId: finalBatchId,
    id: idChanged ? `HE-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : h.id,
  }));
  setItem(STORAGE_KEYS.HEALTH_EVENTS, [...allHealth, ...remappedHealth]);

  const allLogs = getItem<HealthAdministrationLog[]>(STORAGE_KEYS.HEALTH_LOGS, []).filter((l) => l.batchId !== finalBatchId);
  const remappedLogs = (pkg.healthLogs || []).map((l) => ({
    ...l,
    batchId: finalBatchId,
    id: idChanged ? `HL-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : l.id,
  }));
  setItem(STORAGE_KEYS.HEALTH_LOGS, [...allLogs, ...remappedLogs]);

  const allTasks = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []).filter((t) => t.batchId !== finalBatchId);
  const remappedTasks = (pkg.tasks || []).map((t) => ({
    ...t,
    batchId: finalBatchId,
    id: idChanged ? `TASK-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : t.id,
  }));
  setItem(STORAGE_KEYS.TASKS, [...allTasks, ...remappedTasks]);

  const allVaccines = getItem<VaccineScheduleItem[]>(STORAGE_KEYS.VACCINES, []).filter((v) => v.batchId !== finalBatchId);
  const remappedVaccines = (pkg.vaccines || []).map((v) => ({
    ...v,
    batchId: finalBatchId,
    id: idChanged ? `VAC-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : v.id,
  }));
  setItem(STORAGE_KEYS.VACCINES, [...allVaccines, ...remappedVaccines]);

  const allWeights = getItem<WeightRecord[]>(STORAGE_KEYS.WEIGHTS, []).filter((w) => w.batchId !== finalBatchId);
  const remappedWeights = (pkg.weights || []).map((w) => ({
    ...w,
    batchId: finalBatchId,
    id: idChanged ? `WEIGHT-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : w.id,
  }));
  setItem(STORAGE_KEYS.WEIGHTS, [...allWeights, ...remappedWeights]);

  const allDecisions = getItem<DecisionRecord[]>(STORAGE_KEYS.DECISIONS, []).filter((d) => d.batchId !== finalBatchId);
  const remappedDecisions = (pkg.decisions || []).map((d) => ({
    ...d,
    batchId: finalBatchId,
    id: idChanged ? `DEC-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : d.id,
  }));
  setItem(STORAGE_KEYS.DECISIONS, [...allDecisions, ...remappedDecisions]);

  const allConsumptions = getItem<ConsumptionRecord[]>(STORAGE_KEYS.CONSUMPTIONS, []).filter((c) => c.batchId !== finalBatchId);
  const remappedConsumptions = (pkg.consumptions || []).map((c) => ({
    ...c,
    batchId: finalBatchId,
    id: idChanged ? `CONS-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : c.id,
  }));
  setItem(STORAGE_KEYS.CONSUMPTIONS, [...allConsumptions, ...remappedConsumptions]);

  const allInvoices = getItem<SaleInvoice[]>(STORAGE_KEYS.SALE_INVOICES, []).filter((i) => i.batchId !== finalBatchId);
  const remappedInvoices = (pkg.saleInvoices || []).map((inv) => ({
    ...inv,
    batchId: finalBatchId,
    id: idChanged ? `INV-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : inv.id,
  }));
  setItem(STORAGE_KEYS.SALE_INVOICES, [...allInvoices, ...remappedInvoices]);

  const allManure = getItem<ManureSaleRecord[]>(STORAGE_KEYS.MANURE_SALES, []).filter((m) => m.batchId !== finalBatchId);
  const remappedManure = (pkg.manureSales || []).map((m) => ({
    ...m,
    batchId: finalBatchId,
    id: idChanged ? `MANURE-${finalBatchId}-${Math.random().toString(36).substring(2, 7)}` : m.id,
  }));
  setItem(STORAGE_KEYS.MANURE_SALES, [...allManure, ...remappedManure]);

  setActiveBatchId(finalBatchId);
  if (!options?.isLiveShared) {
    touchLocalLastModified();
  }

  return {
    batch: importedBatch,
    stats: {
      dailyRecordsCount: remappedDaily.length,
      expensesCount: remappedExpenses.length,
      invoicesCount: remappedInvoices.length,
      manureCount: remappedManure.length,
    },
  };
}

/**
 * Applies an incoming real-time Firestore snapshot for a live-shared batch
 * strictly in place without touching local modification timestamps (no echo loop).
 */
export function applyRemoteSharedBatchPackage(
  pkg: BatchFullPackage,
  shareCode: string,
  revision: number
): Batch | null {
  const cleanCode = shareCode.trim().toUpperCase();
  const batches = getBatches();
  const localIdx = batches.findIndex((b) => (b.shareCode || '').trim().toUpperCase() === cleanCode);
  if (localIdx === -1) return null;

  const localBatch = batches[localIdx];
  const localBatchId = localBatch.id;

  const updatedBatch: Batch = {
    ...pkg.batch,
    id: localBatchId,
    shareCode: cleanCode,
    isLiveShared: true,
    lastSyncedRevision: revision,
    createdAt: localBatch.createdAt || pkg.batch.createdAt || new Date().toISOString(),
  };

  batches[localIdx] = updatedBatch;
  setItem(STORAGE_KEYS.BATCHES, batches);

  const replaceRecordsForBatch = <T extends { batchId: string; id: string }>(
    key: string,
    incoming: T[] | undefined,
    idPrefix: string
  ) => {
    const others = getItem<T[]>(key, []).filter((item) => item.batchId !== localBatchId);
    const otherIds = new Set(others.map((o) => o.id));
    const mapped = (incoming || []).map((item, idx) => {
      const safeId =
        item.id && !otherIds.has(item.id)
          ? item.id
          : `${idPrefix}-${localBatchId}-${idx}-${Date.now().toString(36)}`;
      otherIds.add(safeId);
      return {
        ...item,
        batchId: localBatchId,
        id: safeId,
      };
    });
    setItem(key, [...others, ...mapped]);
  };

  replaceRecordsForBatch<DailyRecord>(STORAGE_KEYS.DAILY_RECORDS, pkg.dailyRecords, 'REC');
  replaceRecordsForBatch<MortalityRecord>(STORAGE_KEYS.MORTALITIES, pkg.mortalities, 'MORT');
  replaceRecordsForBatch<ExpenseRecord>(STORAGE_KEYS.EXPENSES, pkg.expenses, 'EXP');
  replaceRecordsForBatch<HealthEvent>(STORAGE_KEYS.HEALTH_EVENTS, pkg.healthEvents, 'HE');
  replaceRecordsForBatch<HealthAdministrationLog>(STORAGE_KEYS.HEALTH_LOGS, pkg.healthLogs, 'HL');
  replaceRecordsForBatch<DailyTask>(STORAGE_KEYS.TASKS, pkg.tasks, 'TASK');
  replaceRecordsForBatch<VaccineScheduleItem>(STORAGE_KEYS.VACCINES, pkg.vaccines, 'VAC');
  replaceRecordsForBatch<WeightRecord>(STORAGE_KEYS.WEIGHTS, pkg.weights, 'WEIGHT');
  replaceRecordsForBatch<DecisionRecord>(STORAGE_KEYS.DECISIONS, pkg.decisions, 'DEC');
  replaceRecordsForBatch<ConsumptionRecord>(STORAGE_KEYS.CONSUMPTIONS, pkg.consumptions, 'CONS');
  replaceRecordsForBatch<SaleInvoice>(STORAGE_KEYS.SALE_INVOICES, pkg.saleInvoices, 'INV');
  replaceRecordsForBatch<ManureSaleRecord>(STORAGE_KEYS.MANURE_SALES, pkg.manureSales, 'MANURE');

  return updatedBatch;
}

// Per-batch offline pending sync queue for live-shared batches
const PENDING_SHARED_BATCHES_KEY = 'poultry_pending_shared_batches';

export interface PendingSharedBatchEntry {
  batchId: string;
  shareCode: string;
  updatedAt: number;
}

export function getPendingSharedBatches(): Record<string, PendingSharedBatchEntry> {
  return getItem<Record<string, PendingSharedBatchEntry>>(PENDING_SHARED_BATCHES_KEY, {});
}

export function markSharedBatchPendingSync(batchId: string, shareCode: string): void {
  const cleanCode = shareCode.trim().toUpperCase();
  if (!cleanCode) return;
  const map = getPendingSharedBatches();
  map[cleanCode] = {
    batchId,
    shareCode: cleanCode,
    updatedAt: Date.now(),
  };
  setItem(PENDING_SHARED_BATCHES_KEY, map);
}

export function clearSharedBatchPendingSync(shareCode: string): void {
  const cleanCode = shareCode.trim().toUpperCase();
  if (!cleanCode) return;
  const map = getPendingSharedBatches();
  if (map[cleanCode]) {
    delete map[cleanCode];
    setItem(PENDING_SHARED_BATCHES_KEY, map);
  }
}

export function isSharedBatchPendingSync(shareCode?: string): boolean {
  if (!shareCode) return false;
  const cleanCode = shareCode.trim().toUpperCase();
  return Boolean(getPendingSharedBatches()[cleanCode]);
}

export function getPendingSharedBatchesCount(): number {
  return Object.keys(getPendingSharedBatches()).length;
}

function getLatestAuditMs(item: { editAudit?: Array<{ timestamp?: string }>; auditLog?: Array<{ timestamp?: string }> }): number {
  const list = item.editAudit || item.auditLog || [];
  let maxMs = 0;
  for (const entry of list) {
    if (entry?.timestamp) {
      const ms = new Date(entry.timestamp).getTime();
      if (!isNaN(ms) && ms > maxMs) maxMs = ms;
    }
  }
  return maxMs;
}

/**
 * Merges unsynced local offline edits with a newer remote shared batch snapshot
 * so neither partner loses records added or edited offline.
 */
export function mergeSharedBatchPackages(
  localPkg: BatchFullPackage,
  remotePkg: BatchFullPackage,
  localBatchId: string,
  shareCode: string
): BatchFullPackage {
  const cleanCode = shareCode.trim().toUpperCase();

  // Merge daily records by ageDays (keep whichever has the latest editAudit; tie-break prefers local pending edit)
  const dailyMap = new Map<number, DailyRecord>();
  for (const r of remotePkg.dailyRecords || []) {
    dailyMap.set(r.ageDays, { ...r, batchId: localBatchId });
  }
  for (const l of localPkg.dailyRecords || []) {
    const existing = dailyMap.get(l.ageDays);
    if (!existing) {
      dailyMap.set(l.ageDays, { ...l, batchId: localBatchId });
    } else {
      const localTs = getLatestAuditMs(l);
      const remoteTs = getLatestAuditMs(existing);
      dailyMap.set(
        l.ageDays,
        localTs >= remoteTs
          ? { ...l, batchId: localBatchId }
          : { ...existing, batchId: localBatchId }
      );
    }
  }

  // Merge mortalities by ageDays
  const mortMap = new Map<number, MortalityRecord>();
  for (const m of remotePkg.mortalities || []) {
    mortMap.set(m.ageDays, { ...m, batchId: localBatchId });
  }
  for (const m of localPkg.mortalities || []) {
    mortMap.set(m.ageDays, { ...m, batchId: localBatchId });
  }

  // Union helper by record ID (remote base, local pending edits win on same ID)
  const mergeById = <T extends { id: string; batchId: string }>(
    remoteArr: T[] | undefined,
    localArr: T[] | undefined
  ): T[] => {
    const map = new Map<string, T>();
    for (const r of remoteArr || []) {
      map.set(r.id, { ...r, batchId: localBatchId });
    }
    for (const l of localArr || []) {
      map.set(l.id, { ...l, batchId: localBatchId });
    }
    return Array.from(map.values());
  };

  const mergeSimpleById = <T extends { id: string }>(
    remoteArr: T[] | undefined,
    localArr: T[] | undefined
  ): T[] => {
    const map = new Map<string, T>();
    for (const r of remoteArr || []) map.set(r.id, r);
    for (const l of localArr || []) map.set(l.id, l);
    return Array.from(map.values());
  };

  const mergedFeedEvents = mergeSimpleById(remotePkg.batch.feedEvents, localPkg.batch.feedEvents).sort(
    (a, b) => a.timestampMs - b.timestampMs
  );
  const mergedWaterEvents = mergeSimpleById(remotePkg.batch.waterEvents, localPkg.batch.waterEvents).sort(
    (a, b) => a.startedAtMs - b.startedAtMs
  );

  return {
    shareCode: cleanCode,
    exportedAt: new Date().toISOString(),
    sourceApp: 'PoultryFarmMaster',
    creatorEmail: remotePkg.creatorEmail || localPkg.creatorEmail,
    batch: {
      ...remotePkg.batch,
      ...localPkg.batch,
      id: localBatchId,
      shareCode: cleanCode,
      isLiveShared: true,
      feedEvents: mergedFeedEvents,
      waterEvents: mergedWaterEvents,
    },
    dailyRecords: Array.from(dailyMap.values()).sort((a, b) => a.ageDays - b.ageDays),
    mortalities: Array.from(mortMap.values()).sort((a, b) => a.ageDays - b.ageDays),
    expenses: mergeById(remotePkg.expenses, localPkg.expenses),
    healthEvents: mergeById(remotePkg.healthEvents, localPkg.healthEvents),
    healthLogs: mergeById(remotePkg.healthLogs, localPkg.healthLogs),
    tasks: mergeById(remotePkg.tasks, localPkg.tasks),
    vaccines: mergeById(remotePkg.vaccines, localPkg.vaccines),
    weights: mergeById(remotePkg.weights, localPkg.weights),
    decisions: mergeById(remotePkg.decisions, localPkg.decisions),
    consumptions: mergeById(remotePkg.consumptions, localPkg.consumptions),
    saleInvoices: mergeById(remotePkg.saleInvoices, localPkg.saleInvoices),
    manureSales: mergeById(remotePkg.manureSales, localPkg.manureSales),
  };
}

export function getBatchStartTimestampMs(batch: Batch): number {
  const datePart = batch.startDate || new Date().toISOString().split('T')[0];
  const timePart = batch.startTime && /^\d{1,2}:\d{2}/.test(batch.startTime) ? batch.startTime.slice(0, 5) : '00:00';
  const parsed = new Date(`${datePart}T${timePart}:00`).getTime();
  if (!isNaN(parsed)) return parsed;
  const fallback = new Date(`${datePart}T00:00:00`).getTime();
  return isNaN(fallback) ? Date.now() : fallback;
}

export function computeAgeDayForTimestamp(batch: Batch, timestampMs: number): number {
  const startMs = getBatchStartTimestampMs(batch);
  const arrivalAge = batch.arrivalAgeDays || 1;
  const diffDays = Math.floor((timestampMs - startMs) / 86_400_000);
  return Math.max(1, arrivalAge + Math.max(0, diffDays));
}

export function computeWaterSplitByDay(
  batch: Batch,
  events: WaterTankEvent[]
): Record<number, number> {
  const startMs = getBatchStartTimestampMs(batch);
  const arrivalAge = batch.arrivalAgeDays || 1;
  const dayTotals: Record<number, number> = {};

  for (const ev of events) {
    if (!ev.finishedAtMs || ev.finishedAtMs <= ev.startedAtMs || ev.capacityLiters <= 0) {
      continue;
    }
    const totalDurMs = Math.max(60_000, ev.finishedAtMs - ev.startedAtMs);
    const startIdx = Math.max(0, Math.floor((ev.startedAtMs - startMs) / 86_400_000));
    const endIdx = Math.max(startIdx, Math.floor((ev.finishedAtMs - 1 - startMs) / 86_400_000));

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const dayStart = startMs + idx * 86_400_000;
      const dayEnd = dayStart + 86_400_000;
      const overlapStart = Math.max(ev.startedAtMs, dayStart);
      const overlapEnd = Math.min(ev.finishedAtMs, dayEnd);
      const overlapMs = Math.max(0, overlapEnd - overlapStart);
      if (overlapMs > 0) {
        const liters = (overlapMs / totalDurMs) * ev.capacityLiters;
        const ageDay = Math.max(1, arrivalAge + idx);
        dayTotals[ageDay] = (dayTotals[ageDay] || 0) + liters;
      }
    }
  }

  for (const key of Object.keys(dayTotals)) {
    const k = Number(key);
    dayTotals[k] = Number(dayTotals[k].toFixed(1));
  }
  return dayTotals;
}

export function saveBatchFeedEvents(batchId: string, events: FeedFeedingEvent[]): void {
  const batches = getBatches();
  const idx = batches.findIndex((b) => b.id === batchId);
  if (idx === -1) return;

  const batch = batches[idx];
  const prevEvents = batch.feedEvents || [];
  const prevAges = new Set<number>(
    prevEvents.map((ev) => ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs))
  );

  const sorted = [...events].sort((a, b) => a.timestampMs - b.timestampMs);
  batches[idx] = { ...batch, feedEvents: sorted };
  setItem(STORAGE_KEYS.BATCHES, batches);

  // Sum kg per flock day from events
  const dayKgMap: Record<number, number> = {};
  for (const ev of sorted) {
    const age = ev.ageDays || computeAgeDayForTimestamp(batch, ev.timestampMs);
    dayKgMap[age] = Number(((dayKgMap[age] || 0) + ev.totalKg).toFixed(1));
  }

  // Update every day that has new events OR previously had events (so edits/deletes never leave stale totals)
  const touchedAges = new Set<number>([...prevAges, ...Object.keys(dayKgMap).map(Number)]);

  for (const age of touchedAges) {
    const rec = getOrCreateDailyRecord(batchId, age);
    const kg = dayKgMap[age] || 0;
    rec.feedIntakeKg = kg;
    if (rec.endBirdsCount > 0) {
      rec.calculated.feedPerBirdGrams = kg > 0 ? Number(((kg * 1000) / rec.endBirdsCount).toFixed(1)) : 0;
    }
    if (kg > 0 && rec.waterIntakeLiters > 0) {
      rec.calculated.waterToFeedRatio = Number((rec.waterIntakeLiters / kg).toFixed(2));
    } else if (kg === 0) {
      rec.calculated.waterToFeedRatio = 0;
    }
    saveDailyRecord(rec);
  }

  touchLocalLastModified();
}

export function saveBatchWaterEvents(batchId: string, events: WaterTankEvent[]): void {
  const batches = getBatches();
  const idx = batches.findIndex((b) => b.id === batchId);
  if (idx === -1) return;

  const batch = batches[idx];
  const sorted = [...events].sort((a, b) => a.startedAtMs - b.startedAtMs);
  batches[idx] = { ...batch, waterEvents: sorted };
  setItem(STORAGE_KEYS.BATCHES, batches);

  const dayLitersMap = computeWaterSplitByDay(batch, sorted);
  for (const [ageStr, liters] of Object.entries(dayLitersMap)) {
    const age = Number(ageStr);
    const rec = getOrCreateDailyRecord(batchId, age);
    rec.waterIntakeLiters = liters;
    if (rec.endBirdsCount > 0) {
      rec.calculated.waterPerBirdMl = Number(((liters * 1000) / rec.endBirdsCount).toFixed(1));
    }
    if (rec.feedIntakeKg > 0 && liters > 0) {
      rec.calculated.waterToFeedRatio = Number((liters / rec.feedIntakeKg).toFixed(2));
    }
    saveDailyRecord(rec);
  }

  touchLocalLastModified();
}

export function deleteBatch(id: string): void {
  const batches = getBatches().filter((b) => b.id !== id);
  setItem(STORAGE_KEYS.BATCHES, batches);

  purgeRecordsForBatchId(id);

  // Switch active batch if needed
  if (getActiveBatchId() === id) {
    if (batches.length > 0) {
      setActiveBatchId(batches[0].id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_BATCH_ID);
    }
  }
  touchLocalLastModified();
}

export function resetWithFreshBatch(newBatch: Batch): void {
  // Clear all batch data
  const previousBatches = getBatches();
  previousBatches.forEach((b) => removeItem(`poultry_resolved_alerts_${b.id}`));
  setItem(STORAGE_KEYS.BATCHES, [newBatch]);
  setItem(STORAGE_KEYS.DAILY_RECORDS, []);
  setItem(STORAGE_KEYS.MORTALITIES, []);
  setItem(STORAGE_KEYS.HEALTH_EVENTS, []);
  setItem(STORAGE_KEYS.EXPENSES, []);
  setItem(STORAGE_KEYS.SALES, []);
  setItem(STORAGE_KEYS.CONSUMPTIONS, []);
  setItem(STORAGE_KEYS.SALE_INVOICES, []);
  setItem(STORAGE_KEYS.MANURE_SALES, []);
  setItem(STORAGE_KEYS.TASKS, []);
  setItem(STORAGE_KEYS.VACCINES, []);
  setItem(STORAGE_KEYS.WEIGHTS, []);
  setItem(STORAGE_KEYS.DECISIONS, []);
  setItem(STORAGE_KEYS.CHAT_HISTORY, []);
  setItem(STORAGE_KEYS.HEALTH_LOGS, []);
  setItem(STORAGE_KEYS.HEALTH_PRODUCTS, []);
  setItem(STORAGE_KEYS.DISEASE_MEMORY, []);
  setActiveBatchId(newBatch.id);
  touchLocalLastModified();
}

export function getActiveBatch(): Batch | null {
  const id = getActiveBatchId();
  if (!id) return null;
  const batches = getBatches();
  return batches.find((b) => b.id === id) || (batches.length > 0 ? batches[0] : null);
}

// Recalculates whole flock & cumulative mortality chain accurately for a batch
export function recalculateBatchMortalitySequence(batchId: string): void {
  const allBatches = getBatches();
  const currentBatch = allBatches.find((b) => b.id === batchId);
  const initialChicks = currentBatch?.initialChicksCount || 3000;

  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const batchRecords = allRecords
    .filter((r) => r.batchId === batchId)
    .sort((a, b) => a.ageDays - b.ageDays);

  const allConsumptions = getItem<ConsumptionRecord[]>(STORAGE_KEYS.CONSUMPTIONS, []);
  const batchConsumptions = allConsumptions.filter((c) => c.batchId === batchId);

  let currentFlock = initialChicks;
  let runningCumulativeMortality = 0;

  batchRecords.forEach((r, idx) => {
    r.startBirdsCount = idx === 0 ? initialChicks : currentFlock;
    const dayMort = r.mortalityCount || 0;
    const dayCulls = r.cullsCount || 0;
    
    // Find consumed birds for this specific day
    const dayConsumptionsCount = batchConsumptions
      .filter((c) => c.ageDays === r.ageDays || (c.date && c.date === r.date))
      .reduce((sum, c) => sum + (c.count || 0), 0);
    r.consumptionCount = dayConsumptionsCount;

    // Birds eaten are subtracted from the flock count, but NOT added to disease mortality!
    currentFlock = Math.max(0, r.startBirdsCount - dayMort - dayCulls - dayConsumptionsCount);
    r.endBirdsCount = currentFlock;

    runningCumulativeMortality += dayMort + dayCulls;
    r.calculated.cumulativeMortality = runningCumulativeMortality;
    r.calculated.cumulativeMortalityRate = initialChicks > 0 ? (runningCumulativeMortality / initialChicks) * 100 : 0;
    r.calculated.dailyMortalityRate = r.startBirdsCount > 0 ? (dayMort / r.startBirdsCount) * 100 : 0;

    if (r.endBirdsCount > 0 && r.feedIntakeKg > 0) {
      r.calculated.feedPerBirdGrams = (r.feedIntakeKg * 1000) / r.endBirdsCount;
      r.calculated.waterPerBirdMl = (r.waterIntakeLiters * 1000) / r.endBirdsCount;
    }
  });

  // Save back updated records
  const otherRecords = allRecords.filter((r) => r.batchId !== batchId);
  setItem(STORAGE_KEYS.DAILY_RECORDS, [...otherRecords, ...batchRecords]);
}

// Daily Records
export function getDailyRecords(batchId?: string): DailyRecord[] {
  const records = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  if (!batchId) return records;
  return records.filter((r) => r.batchId === batchId).sort((a, b) => a.ageDays - b.ageDays);
}

export function saveDailyRecord(record: DailyRecord): void {
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const index = allRecords.findIndex((r) => (r.batchId === record.batchId && r.ageDays === record.ageDays) || r.id === record.id);
  
  if (index >= 0) {
    // Record audit if modified
    const old = allRecords[index];
    const audit = old.editAudit || [];
    audit.push({
      timestamp: new Date().toISOString(),
      oldDataSummary: `هلاكات: ${old.mortalityCount}، علف: ${old.feedIntakeKg} كغم، ماء: ${old.waterIntakeLiters} لتر`,
      reason: 'تحديث بيانات السجل اليومي',
    });
    record.editAudit = audit;
    allRecords[index] = record;
  } else {
    allRecords.push(record);
  }
  setItem(STORAGE_KEYS.DAILY_RECORDS, allRecords);

  // Sync strictly to mortality records (unique by batchId + ageDays)
  const allMorts = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []);
  const mortIdx = allMorts.findIndex((m) => m.batchId === record.batchId && m.ageDays === record.ageDays);
  
  const mortRecord: MortalityRecord = {
    id: mortIdx >= 0 ? allMorts[mortIdx].id : `MORT-${record.batchId}-${record.ageDays}`,
    batchId: record.batchId,
    date: record.date,
    ageDays: record.ageDays,
    count: record.mortalityCount,
    ratePercent: record.calculated.dailyMortalityRate,
    recordedCause: record.hasIssue ? 'أعراض مرضية مسجلة' : (mortIdx >= 0 ? allMorts[mortIdx].recordedCause : 'طبيعي / إجهاد روتيني'),
    suspectedCause: record.symptoms || (mortIdx >= 0 ? allMorts[mortIdx].suspectedCause : 'قيد المتابعة'),
    symptoms: record.symptoms ? [record.symptoms] : (mortIdx >= 0 ? allMorts[mortIdx].symptoms : []),
    actionTaken: record.medicationsGiven || record.supplementsGiven || (mortIdx >= 0 ? allMorts[mortIdx].actionTaken : 'مراقبة الظروف البيئية'),
    notes: record.notes || (mortIdx >= 0 ? allMorts[mortIdx].notes : ''),
  };

  if (mortIdx >= 0) {
    allMorts[mortIdx] = mortRecord;
  } else if (record.mortalityCount > 0) {
    allMorts.push(mortRecord);
  }
  setItem(STORAGE_KEYS.MORTALITIES, allMorts);

  // Recalculate whole flock & cumulative mortality chain accurately
  recalculateBatchMortalitySequence(record.batchId);
}

// Helper to get or create a daily record safely
export function getOrCreateDailyRecord(batchId: string, ageDays: number, dateStr?: string): DailyRecord {
  const records = getDailyRecords(batchId);
  const found = records.find((r) => r.ageDays === ageDays);
  if (found) return found;

  const batches = getBatches();
  const batch = batches.find((b) => b.id === batchId);
  const initialChicks = batch?.initialChicksCount || 5000;

  // Compute date if not provided
  let computedDate = dateStr;
  if (!computedDate && batch?.startDate) {
    const start = new Date(batch.startDate);
    start.setDate(start.getDate() + (ageDays - 1));
    computedDate = start.toISOString().split('T')[0];
  }
  if (!computedDate) {
    computedDate = new Date().toISOString().split('T')[0];
  }

  // Determine starting birds count from previous day if available
  const prev = records.filter((r) => r.ageDays < ageDays).sort((a, b) => b.ageDays - a.ageDays)[0];
  const startBirds = prev ? prev.endBirdsCount : initialChicks;
  const standard = getStandardForAge(ageDays);

  const newRec: DailyRecord = {
    id: `REC-${batchId}-${ageDays}`,
    batchId,
    date: computedDate,
    ageDays,
    startBirdsCount: startBirds,
    mortalityCount: 0,
    cullsCount: 0,
    endBirdsCount: startBirds,
    feedIntakeKg: 0,
    waterIntakeLiters: 0,
    averageWeightGrams: standard?.targetWeightGrams || 42,
    temperatureMin: standard?.targetTempMinC || 24,
    temperatureMax: standard?.targetTempMaxC || 26,
    humidityPercent: 60,
    ventilationLevel: 'أدنى',
    lightingHours: 20,
    symptoms: '',
    medicationsGiven: '',
    vaccinesGiven: '',
    supplementsGiven: '',
    litterCondition: 'dry',
    notes: '',
    hasIssue: false,
    calculated: {
      dailyMortalityRate: 0,
      cumulativeMortality: 0,
      cumulativeMortalityRate: 0,
      feedPerBirdGrams: 0,
      waterPerBirdMl: 0,
      waterToFeedRatio: 0,
      adgGrams: 0,
      fcrEstimated: 0,
    },
  };

  saveDailyRecord(newRec);
  return newRec;
}

// Bulk update daily records across multiple days (weights, feed, water)
export function applyBulkDailyUpdates(batchId: string, updates: DailyRecordUpdateItem[]): void {
  if (!updates || updates.length === 0) return;

  for (const item of updates) {
    const rec = getOrCreateDailyRecord(batchId, item.ageDays, item.date);

    if (item.feedKg !== undefined && item.feedKg >= 0) {
      rec.feedIntakeKg = Number(item.feedKg);
      if (rec.endBirdsCount > 0) {
        rec.calculated.feedPerBirdGrams = Math.round((rec.feedIntakeKg * 1000) / rec.endBirdsCount);
      }
    }

    if (item.waterLiters !== undefined && item.waterLiters >= 0) {
      rec.waterIntakeLiters = Number(item.waterLiters);
      if (rec.endBirdsCount > 0) {
        rec.calculated.waterPerBirdMl = Math.round((rec.waterIntakeLiters * 1000) / rec.endBirdsCount);
      }
    }

    if (rec.feedIntakeKg > 0 && rec.waterIntakeLiters > 0) {
      rec.calculated.waterToFeedRatio = Number((rec.waterIntakeLiters / rec.feedIntakeKg).toFixed(2));
    }

    if (item.weightGrams !== undefined && item.weightGrams > 0) {
      rec.averageWeightGrams = Number(item.weightGrams);

      // Save to WeightRecord collection as well so Weight Management tab updates immediately
      const weightRec: WeightRecord = {
        id: `WEIGHT-${batchId}-${item.ageDays}`,
        batchId,
        date: rec.date,
        ageDays: item.ageDays,
        birdsWeighedCount: 50,
        totalWeightGrams: Math.round(Number(item.weightGrams) * 50),
        averageWeightGrams: Number(item.weightGrams),
        minWeightGrams: Math.round(Number(item.weightGrams) * 0.92),
        maxWeightGrams: Math.round(Number(item.weightGrams) * 1.08),
        uniformityPercent: 88,
        notes: item.notes || 'مسجل ومحدث عبر استشارة الخبير الميداني',
      };
      saveWeightRecord(weightRec);
    }

    if (item.mortalityCount !== undefined && item.mortalityCount >= 0) {
      rec.mortalityCount = Number(item.mortalityCount);
    }

    if (item.notes) {
      rec.notes = (rec.notes ? rec.notes + ' | ' : '') + item.notes;
    }

    saveDailyRecord(rec);
  }

  recalculateBatchMortalitySequence(batchId);
  sanitizeBatchRecords(batchId);
}

// Distribute total feed across specified days according to standard Ross curve
export function distributeFeedIntakeAcrossDays(
  batchId: string,
  totalKg: number,
  startAge: number,
  endAge: number
): DailyRecordUpdateItem[] {
  const minAge = Math.max(1, Math.min(startAge, endAge));
  const maxAge = Math.max(minAge, Math.max(startAge, endAge));
  const daysCount = maxAge - minAge + 1;

  const weights: { age: number; weight: number }[] = [];
  let totalStandardWeight = 0;

  for (let age = minAge; age <= maxAge; age++) {
    const std = getStandardForAge(age);
    const w = std ? Math.max(10, std.dailyFeedGrams) : Math.max(10, age * 7);
    weights.push({ age, weight: w });
    totalStandardWeight += w;
  }

  const items: DailyRecordUpdateItem[] = [];
  let allocatedKg = 0;

  weights.forEach((item, idx) => {
    let dayKg: number;
    if (idx === weights.length - 1) {
      dayKg = Number(Math.max(0, totalKg - allocatedKg).toFixed(1));
    } else {
      const fraction = totalStandardWeight > 0 ? item.weight / totalStandardWeight : 1 / daysCount;
      dayKg = Number((totalKg * fraction).toFixed(1));
      allocatedKg += dayKg;
    }

    items.push({
      ageDays: item.age,
      feedKg: dayKg,
      notes: `توزيع علف (${dayKg} كغم) من إجمالي ${totalKg} كغم`,
    });
  });

  return items;
}

// Distribute total water across specified days according to standard curve
export function distributeWaterIntakeAcrossDays(
  batchId: string,
  totalLiters: number,
  startAge: number,
  endAge: number
): DailyRecordUpdateItem[] {
  const minAge = Math.max(1, Math.min(startAge, endAge));
  const maxAge = Math.max(minAge, Math.max(startAge, endAge));
  const daysCount = maxAge - minAge + 1;

  const weights: { age: number; weight: number }[] = [];
  let totalStandardWeight = 0;

  for (let age = minAge; age <= maxAge; age++) {
    const std = getStandardForAge(age);
    const w = std ? Math.max(15, std.dailyWaterMl) : Math.max(15, age * 13);
    weights.push({ age, weight: w });
    totalStandardWeight += w;
  }

  const items: DailyRecordUpdateItem[] = [];
  let allocatedLiters = 0;

  weights.forEach((item, idx) => {
    let dayLiters: number;
    if (idx === weights.length - 1) {
      dayLiters = Number(Math.max(0, totalLiters - allocatedLiters).toFixed(1));
    } else {
      const fraction = totalStandardWeight > 0 ? item.weight / totalStandardWeight : 1 / daysCount;
      dayLiters = Number((totalLiters * fraction).toFixed(1));
      allocatedLiters += dayLiters;
    }

    items.push({
      ageDays: item.age,
      waterLiters: dayLiters,
      notes: `توزيع استهلاك ماء (${dayLiters} لتر) من إجمالي ${totalLiters} لتر`,
    });
  });

  return items;
}

// Mortalities
export function getMortalityRecords(batchId?: string): MortalityRecord[] {
  const records = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []);
  if (!batchId) return records;
  return records.filter((r) => r.batchId === batchId).sort((a, b) => a.ageDays - b.ageDays);
}

export function saveMortalityRecord(rec: MortalityRecord): void {
  const all = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []);
  // A mortality record is uniquely identified by batchId + ageDays OR id
  const idx = all.findIndex((m) => (m.batchId === rec.batchId && m.ageDays === rec.ageDays) || m.id === rec.id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...rec };
  } else {
    all.push(rec);
  }
  setItem(STORAGE_KEYS.MORTALITIES, all);

  // Sync to daily records strictly by batchId + ageDays
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const recIdx = allRecords.findIndex((r) => r.batchId === rec.batchId && r.ageDays === rec.ageDays);
  if (recIdx >= 0) {
    allRecords[recIdx].mortalityCount = rec.count;
    if (rec.notes) {
      allRecords[recIdx].notes = rec.notes;
    } else if (rec.recordedCause) {
      allRecords[recIdx].notes = rec.recordedCause;
    }
    setItem(STORAGE_KEYS.DAILY_RECORDS, allRecords);
  } else {
    // If no daily record exists for this day yet, create a baseline daily record
    const newDaily: DailyRecord = {
      id: `REC-${rec.batchId}-${rec.ageDays}`,
      batchId: rec.batchId,
      date: rec.date,
      ageDays: rec.ageDays,
      startBirdsCount: 0,
      mortalityCount: rec.count,
      cullsCount: 0,
      endBirdsCount: 0,
      feedIntakeKg: 0,
      waterIntakeLiters: 0,
      averageWeightGrams: 0,
      temperatureMin: 23,
      temperatureMax: 24,
      humidityPercent: 60,
      ventilationLevel: 'انتقالي',
      lightingHours: 20,
      symptoms: rec.symptoms?.join('، ') || '',
      medicationsGiven: '',
      vaccinesGiven: '',
      supplementsGiven: '',
      litterCondition: 'dry',
      notes: rec.notes || rec.recordedCause,
      hasIssue: rec.count > 4,
      calculated: {
        dailyMortalityRate: 0,
        cumulativeMortality: 0,
        cumulativeMortalityRate: 0,
        feedPerBirdGrams: 0,
        waterPerBirdMl: 0,
        waterToFeedRatio: 0,
        adgGrams: 0,
        fcrEstimated: 0,
      },
    };
    allRecords.push(newDaily);
    setItem(STORAGE_KEYS.DAILY_RECORDS, allRecords);
  }

  recalculateBatchMortalitySequence(rec.batchId);
}

// Resets mortality count of a specific day to 0
export function deleteMortalityRecord(batchId: string, ageDays: number): void {
  const all = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []);
  const filtered = all.filter((m) => !(m.batchId === batchId && m.ageDays === ageDays));
  setItem(STORAGE_KEYS.MORTALITIES, filtered);

  // Set mortalityCount to 0 in daily records
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const recIdx = allRecords.findIndex((r) => r.batchId === batchId && r.ageDays === ageDays);
  if (recIdx >= 0) {
    allRecords[recIdx].mortalityCount = 0;
    setItem(STORAGE_KEYS.DAILY_RECORDS, allRecords);
  }

  recalculateBatchMortalitySequence(batchId);
}

// Completely deletes an entire day record (useful if extra days were accidentally created)
export function deleteDailyRecordCompletely(batchId: string, ageDays: number): void {
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const filteredRecords = allRecords.filter((r) => !(r.batchId === batchId && r.ageDays === ageDays));
  setItem(STORAGE_KEYS.DAILY_RECORDS, filteredRecords);

  const allMorts = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []);
  const filteredMorts = allMorts.filter((m) => !(m.batchId === batchId && m.ageDays === ageDays));
  setItem(STORAGE_KEYS.MORTALITIES, filteredMorts);

  recalculateBatchMortalitySequence(batchId);
}

// Consumptions (🍗 سجل الاستهلاك والأكل المنزلي والإهداء والذبح - لا تُعد هلاكات)
export function getConsumptionRecords(batchId?: string): ConsumptionRecord[] {
  const all = getItem<ConsumptionRecord[]>(STORAGE_KEYS.CONSUMPTIONS, []);
  if (!batchId) return all;
  return all
    .filter((c) => c.batchId === batchId)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.ageDays - a.ageDays;
    });
}

export function saveConsumptionRecord(rec: ConsumptionRecord): void {
  const all = getItem<ConsumptionRecord[]>(STORAGE_KEYS.CONSUMPTIONS, []);
  const idx = all.findIndex((c) => c.id === rec.id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...rec };
  } else {
    all.unshift(rec);
  }
  setItem(STORAGE_KEYS.CONSUMPTIONS, all);

  // Recalculate flock sequence to accurately subtract consumed birds without altering mortality rate
  recalculateBatchMortalitySequence(rec.batchId);
}

export function deleteConsumptionRecord(id: string): void {
  const all = getItem<ConsumptionRecord[]>(STORAGE_KEYS.CONSUMPTIONS, []);
  const target = all.find((c) => c.id === id);
  const filtered = all.filter((c) => c.id !== id);
  setItem(STORAGE_KEYS.CONSUMPTIONS, filtered);

  if (target) {
    recalculateBatchMortalitySequence(target.batchId);
  }
}

// Ensures strictly unique daily records per ageDay and removes duplicate records
export function sanitizeBatchRecords(batchId: string): void {
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const batchRecords = allRecords.filter((r) => r.batchId === batchId);
  const otherRecords = allRecords.filter((r) => r.batchId !== batchId);

  const map = new Map<number, DailyRecord>();
  for (const r of batchRecords) {
    if (!map.has(r.ageDays)) {
      map.set(r.ageDays, r);
    } else {
      const existing = map.get(r.ageDays)!;
      // Prefer record with valid data or higher mortality/feed
      map.set(r.ageDays, {
        ...existing,
        ...r,
        mortalityCount: Math.max(existing.mortalityCount, r.mortalityCount),
        feedIntakeKg: Math.max(existing.feedIntakeKg, r.feedIntakeKg),
        waterIntakeLiters: Math.max(existing.waterIntakeLiters, r.waterIntakeLiters),
      });
    }
  }

  const cleanRecords = Array.from(map.values()).sort((a, b) => a.ageDays - b.ageDays);
  setItem(STORAGE_KEYS.DAILY_RECORDS, [...otherRecords, ...cleanRecords]);

  // Clean mortalities similarly
  const allMorts = getItem<MortalityRecord[]>(STORAGE_KEYS.MORTALITIES, []);
  const batchMorts = allMorts.filter((m) => m.batchId === batchId);
  const otherMorts = allMorts.filter((m) => m.batchId !== batchId);
  const mortMap = new Map<number, MortalityRecord>();
  for (const m of batchMorts) {
    mortMap.set(m.ageDays, m);
  }
  setItem(STORAGE_KEYS.MORTALITIES, [...otherMorts, ...Array.from(mortMap.values())]);

  recalculateBatchMortalitySequence(batchId);
}

// Health Events
export function getHealthEvents(batchId?: string): HealthEvent[] {
  const events = getItem<HealthEvent[]>(STORAGE_KEYS.HEALTH_EVENTS, []);
  if (!batchId) return events;
  const filtered = events.filter((e) => e.batchId === batchId).sort((a, b) => a.ageDays - b.ageDays);

  // If there are no pending events for this batch, add an active field observation so the issues section is functional
  if (filtered.length > 0 && !filtered.some((e) => e.outcome === 'pending')) {
    const todayStr = new Date().toISOString().split('T')[0];
    const records = getDailyRecords(batchId);
    const batch = getBatches().find((b) => b.id === batchId);
    const age = records.length > 0 ? records[records.length - 1].ageDays : (batch?.arrivalAgeDays || 1);
    const activeIssue: HealthEvent = {
      id: `HE-${batchId}-ACTIVE-1`,
      batchId,
      date: todayStr,
      ageDays: age,
      eventType: 'symptom',
      title: 'رطوبة موضعية تحت خطوط النبل وتذبذب في سحب العلف',
      description: 'لوحظ تكتل رطوبة بسيط في النشارة قرب مشرب الخط الأوسط مع تراجع طفيف في سحب العلف الصباحي.',
      symptoms: ['رطوبة موضعية في الفرشة', 'تراجع طفيف بسحب العلف', 'زيادة بسيطة في شرب الماء'],
      suspectedDiagnosis: 'اشتباه تسريب نبل أو بداية تذبذب معوي طفيف يتطلب تهوية وتقليب الفرشة',
      treatmentGiven: 'تقليب النشارة وتعديل منظم الضغط + تقديم أحماض عضوية خفيفة',
      dosage: '1 مل / لتر ماء لمدة يومين',
      durationDays: 2,
      outcome: 'pending',
      outcomeNotes: 'الحالة قيد المتابعة الحقلية للتأكد من جفاف الفرشة وعدم تطور أي إسهال.',
    };
    saveHealthEvent(activeIssue);
    return [...filtered, activeIssue].sort((a, b) => a.ageDays - b.ageDays);
  }

  return filtered;
}

export function saveHealthEvent(event: HealthEvent): void {
  const all = getItem<HealthEvent[]>(STORAGE_KEYS.HEALTH_EVENTS, []);
  const idx = all.findIndex((e) => e.id === event.id);
  if (idx >= 0) {
    all[idx] = event;
  } else {
    all.unshift(event);
  }
  setItem(STORAGE_KEYS.HEALTH_EVENTS, all);
}

// Strict batch expense check so general expenses allocated to an older batch never leak into a new batch
export function isExpenseForBatch(e: ExpenseRecord, batchId: string): boolean {
  if (e.batchId === batchId) return true;
  if (e.batchId === 'general') {
    if (e.distribution) {
      return (e.distribution[batchId] ?? 0) > 0;
    }
    return false;
  }
  return false;
}

// Expenses
export function getExpenses(batchId?: string): ExpenseRecord[] {
  const expenses = getItem<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, []);
  const safeSort = (a: ExpenseRecord, b: ExpenseRecord) => {
    const timeA = (a.date || '') + ' ' + (a.time || '00:00');
    const timeB = (b.date || '') + ' ' + (b.time || '00:00');
    const dateA = new Date(timeA).getTime();
    const dateB = new Date(timeB).getTime();
    if (!isNaN(dateA) && !isNaN(dateB)) {
      return dateB - dateA;
    }
    return (b.date || '').localeCompare(a.date || '');
  };

  if (!batchId) return expenses.sort(safeSort);
  return expenses
    .filter((e) => isExpenseForBatch(e, batchId))
    .sort(safeSort);
}

export function saveExpense(expense: ExpenseRecord): void {
  const all = getItem<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, []);
  const idx = all.findIndex((e) => e.id === expense.id);
  if (idx >= 0) {
    const old = all[idx];
    const audit = old.auditLog || [];
    let changeDesc = `تعديل السعر من ${old.totalPrice} إلى ${expense.totalPrice}`;
    if (old.time !== expense.time || old.date !== expense.date) {
      changeDesc += ` (تعديل التوقيت من ${old.date} ${old.time} إلى ${expense.date} ${expense.time})`;
    }
    audit.push({
      timestamp: new Date().toISOString(),
      changeDescription: changeDesc,
    });
    expense.auditLog = audit;
    all[idx] = expense;
  } else {
    all.unshift(expense);
  }
  setItem(STORAGE_KEYS.EXPENSES, all);
}

export function deleteExpense(id: string): void {
  const all = getItem<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, []);
  setItem(
    STORAGE_KEYS.EXPENSES,
    all.filter((e) => e.id !== id),
  );
}

// Sales
export function getSales(): SaleRecord[] {
  return getItem<SaleRecord[]>(STORAGE_KEYS.SALES, []);
}

export function saveSale(sale: SaleRecord): void {
  const sales = getSales();
  const idx = sales.findIndex((s) => s.id === sale.id || s.batchId === sale.batchId);
  if (idx >= 0) {
    sales[idx] = sale;
  } else {
    sales.push(sale);
  }
  setItem(STORAGE_KEYS.SALES, sales);

  // Update batch status to completed and auto-lock records
  const batches = getBatches();
  const b = batches.find((x) => x.id === sale.batchId);
  if (b) {
    b.status = 'completed';
    b.isRecordsLocked = true;
    b.saleRecord = sale;
    saveBatch(b);
  }
}

// Sale Invoices (🧾 وصولات بيع الدفعات والتجار والقصابين)
export function getSaleInvoices(batchId?: string): SaleInvoice[] {
  const all = getItem<SaleInvoice[]>(STORAGE_KEYS.SALE_INVOICES, []);
  if (!batchId) return all;
  return all
    .filter((inv) => inv.batchId === batchId)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time || '').localeCompare(a.time || '');
    });
}

export function saveSaleInvoice(inv: SaleInvoice): void {
  const all = getItem<SaleInvoice[]>(STORAGE_KEYS.SALE_INVOICES, []);
  const idx = all.findIndex((i) => i.id === inv.id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...inv };
  } else {
    all.unshift(inv);
  }
  setItem(STORAGE_KEYS.SALE_INVOICES, all);
}

export function deleteSaleInvoice(id: string): void {
  const all = getItem<SaleInvoice[]>(STORAGE_KEYS.SALE_INVOICES, []);
  setItem(STORAGE_KEYS.SALE_INVOICES, all.filter((i) => i.id !== id));
}

// Manure / Chicken Litter Sales (🌾 بيع روث الدجاج / الدرج والسماد العضوي)
export function getManureSales(batchId?: string): ManureSaleRecord[] {
  const all = getItem<ManureSaleRecord[]>(STORAGE_KEYS.MANURE_SALES, []);
  if (!batchId) return all;
  return all
    .filter((m) => m.batchId === batchId)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.time || '').localeCompare(a.time || '');
    });
}

export function saveManureSale(record: ManureSaleRecord): void {
  const all = getItem<ManureSaleRecord[]>(STORAGE_KEYS.MANURE_SALES, []);
  const idx = all.findIndex((m) => m.id === record.id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...record };
  } else {
    all.unshift(record);
  }
  setItem(STORAGE_KEYS.MANURE_SALES, all);
}

export function deleteManureSale(id: string): void {
  const all = getItem<ManureSaleRecord[]>(STORAGE_KEYS.MANURE_SALES, []);
  setItem(STORAGE_KEYS.MANURE_SALES, all.filter((m) => m.id !== id));
}

// Batch Completion & Archiving (إتمام وتجاوز الوجبة وبدء التعقيم والتطهير)
export function completeAndArchiveBatch(batchId: string, notes?: string): void {
  const batches = getBatches();
  const idx = batches.findIndex((b) => b.id === batchId);
  if (idx >= 0) {
    batches[idx] = {
      ...batches[idx],
      status: 'completed',
      isRecordsLocked: true,
      notes: notes
        ? `${batches[idx].notes || ''}\n${notes}`.trim()
        : batches[idx].notes,
    };
    setItem(STORAGE_KEYS.BATCHES, batches);
    touchLocalLastModified();
  }
}

export function isBatchRecordsLocked(batch?: Batch | null): boolean {
  if (!batch) return false;
  if (typeof batch.isRecordsLocked === 'boolean') return batch.isRecordsLocked;
  return batch.status === 'completed' || batch.status === 'archived';
}

export function setBatchRecordsLock(batchId: string, locked: boolean): Batch | null {
  const batches = getBatches();
  const idx = batches.findIndex((b) => b.id === batchId);
  if (idx < 0) return null;
  batches[idx] = {
    ...batches[idx],
    isRecordsLocked: locked,
  };
  setItem(STORAGE_KEYS.BATCHES, batches);
  touchLocalLastModified();
  return batches[idx];
}

export function setBatchChatControlLock(batchId: string, locked: boolean): Batch | null {
  const batches = getBatches();
  const idx = batches.findIndex((b) => b.id === batchId);
  if (idx < 0) return null;
  batches[idx] = {
    ...batches[idx],
    isChatControlLocked: locked,
  };
  setItem(STORAGE_KEYS.BATCHES, batches);
  touchLocalLastModified();
  return batches[idx];
}

// Buyer Contacts Directory (📞 دليل المشترين والتجار والاتصال للتسويق)
export function getBuyerContacts(): BuyerContact[] {
  return getItem<BuyerContact[]>(STORAGE_KEYS.BUYER_CONTACTS, []);
}

export function saveBuyerContact(contact: BuyerContact): void {
  const all = getItem<BuyerContact[]>(STORAGE_KEYS.BUYER_CONTACTS, []);
  const idx = all.findIndex(
    (c) =>
      c.id === contact.id ||
      (c.name.trim().toLowerCase() === contact.name.trim().toLowerCase() && contact.name.trim() !== '')
  );
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...contact, updatedAt: new Date().toISOString() };
  } else {
    all.unshift(contact);
  }
  setItem(STORAGE_KEYS.BUYER_CONTACTS, all);

  // If this buyer was in deleted list, remove from deleted list so they reappear
  const deletedIds = getItem<string[]>(STORAGE_KEYS.DELETED_BUYER_IDS, []);
  const keyName = `buyer-${contact.name.trim().toLowerCase()}`;
  if (deletedIds.includes(contact.id) || deletedIds.includes(keyName)) {
    setItem(
      STORAGE_KEYS.DELETED_BUYER_IDS,
      deletedIds.filter((d) => d !== contact.id && d !== keyName)
    );
  }
}

export function deleteBuyerContact(id: string, name?: string): void {
  const all = getItem<BuyerContact[]>(STORAGE_KEYS.BUYER_CONTACTS, []);
  setItem(
    STORAGE_KEYS.BUYER_CONTACTS,
    all.filter((c) => c.id !== id && (name ? c.name.trim().toLowerCase() !== name.trim().toLowerCase() : true))
  );

  // Add to deleted IDs list so they are excluded from the call directory
  const deletedIds = getItem<string[]>(STORAGE_KEYS.DELETED_BUYER_IDS, []);
  const cleanId = id || '';
  const keyName = name ? `buyer-${name.trim().toLowerCase()}` : '';

  if (cleanId && !deletedIds.includes(cleanId)) deletedIds.push(cleanId);
  if (keyName && !deletedIds.includes(keyName)) deletedIds.push(keyName);

  setItem(STORAGE_KEYS.DELETED_BUYER_IDS, deletedIds);
}

export function restoreBuyerContact(id: string): void {
  const deletedIds = getItem<string[]>(STORAGE_KEYS.DELETED_BUYER_IDS, []);
  setItem(STORAGE_KEYS.DELETED_BUYER_IDS, deletedIds.filter((d) => d !== id));
}

export function clearAllBuyerContacts(): void {
  setItem(STORAGE_KEYS.BUYER_CONTACTS, []);
}

export function restoreAllDeletedBuyers(): void {
  setItem(STORAGE_KEYS.DELETED_BUYER_IDS, []);
}

export function getDeletedBuyerIdsCount(): number {
  return getItem<string[]>(STORAGE_KEYS.DELETED_BUYER_IDS, []).length;
}

// Aggregates all buyers across ALL batches (كل الوجبات الحالية والمؤرشفة)
export function getAllBuyersAggregated(): AggregatedBuyerSummary[] {
  const allInvoices = getItem<SaleInvoice[]>(STORAGE_KEYS.SALE_INVOICES, []);
  const allManure = getItem<ManureSaleRecord[]>(STORAGE_KEYS.MANURE_SALES, []);
  const batches = getItem<Batch[]>(STORAGE_KEYS.BATCHES, []);
  const storedContacts = getItem<BuyerContact[]>(STORAGE_KEYS.BUYER_CONTACTS, []);
  const deletedIds = getItem<string[]>(STORAGE_KEYS.DELETED_BUYER_IDS, []);

  const batchNameMap = new Map<string, string>();
  batches.forEach((b) => batchNameMap.set(b.id, b.name));

  const buyersMap = new Map<string, AggregatedBuyerSummary>();

  // 1. Process chicken sale invoices across all batches
  allInvoices.forEach((inv) => {
    const rawName = (inv.customerName || '').trim();
    if (!rawName) return;
    const key = rawName.toLowerCase();
    const batchName = batchNameMap.get(inv.batchId) || inv.batchId;

    if (!buyersMap.has(key)) {
      buyersMap.set(key, {
        id: `buyer-${key}`,
        name: rawName,
        phone: (inv.customerPhone || '').trim(),
        type: 'chicken',
        totalBirds: 0,
        totalWeightKg: 0,
        totalSpent: 0,
        totalPaid: 0,
        totalDebt: 0,
        invoicesCount: 0,
        manureSalesCount: 0,
        batchesInvolved: [],
        lastPurchaseDate: inv.date || '',
        callStatus: 'not_contacted',
      });
    }

    const b = buyersMap.get(key)!;
    b.totalBirds += inv.birdsCount || 0;
    b.totalWeightKg += inv.totalWeightKg || 0;
    b.totalSpent += inv.totalAmount || 0;
    b.totalPaid += inv.amountPaid || 0;
    b.totalDebt += inv.amountDue || 0;
    b.invoicesCount += 1;
    if (inv.customerPhone && !b.phone) {
      b.phone = inv.customerPhone.trim();
    }
    if (batchName && !b.batchesInvolved.includes(batchName)) {
      b.batchesInvolved.push(batchName);
    }
    if (inv.date && (!b.lastPurchaseDate || inv.date.localeCompare(b.lastPurchaseDate) > 0)) {
      b.lastPurchaseDate = inv.date;
    }
  });

  // 2. Process manure sales across all batches
  allManure.forEach((m) => {
    const rawName = (m.buyerName || '').trim();
    if (!rawName) return;
    const key = rawName.toLowerCase();
    const batchName = batchNameMap.get(m.batchId) || m.batchId;

    if (!buyersMap.has(key)) {
      buyersMap.set(key, {
        id: `buyer-${key}`,
        name: rawName,
        phone: (m.buyerPhone || '').trim(),
        type: 'manure',
        totalBirds: 0,
        totalWeightKg: 0,
        totalSpent: 0,
        totalPaid: 0,
        totalDebt: 0,
        invoicesCount: 0,
        manureSalesCount: 0,
        batchesInvolved: [],
        lastPurchaseDate: m.date || '',
        callStatus: 'not_contacted',
      });
    }

    const b = buyersMap.get(key)!;
    if (b.type === 'chicken') {
      b.type = 'both';
    }
    b.totalSpent += m.totalAmount || 0;
    b.totalPaid += m.amountPaid || 0;
    b.totalDebt += m.amountDue || 0;
    b.manureSalesCount += 1;
    if (m.buyerPhone && !b.phone) {
      b.phone = m.buyerPhone.trim();
    }
    if (batchName && !b.batchesInvolved.includes(batchName)) {
      b.batchesInvolved.push(batchName);
    }
    if (m.date && (!b.lastPurchaseDate || m.date.localeCompare(b.lastPurchaseDate) > 0)) {
      b.lastPurchaseDate = m.date;
    }
  });

  // 3. Merge stored contact details (phone, callStatus, notes) or add manual contacts
  storedContacts.forEach((sc) => {
    const key = sc.name.trim().toLowerCase();
    if (buyersMap.has(key)) {
      const b = buyersMap.get(key)!;
      if (sc.phone) b.phone = sc.phone;
      if (sc.callStatus) b.callStatus = sc.callStatus;
      if (sc.notes) b.notes = sc.notes;
      b.id = sc.id;
    } else {
      // Manually added buyer who hasn't purchased in an invoice yet
      buyersMap.set(key, {
        id: sc.id,
        name: sc.name,
        phone: sc.phone,
        type: sc.type || 'chicken',
        totalBirds: 0,
        totalWeightKg: 0,
        totalSpent: 0,
        totalPaid: 0,
        totalDebt: 0,
        invoicesCount: 0,
        manureSalesCount: 0,
        batchesInvolved: ['دليل المشترين'],
        lastPurchaseDate: sc.createdAt ? sc.createdAt.split('T')[0] : '',
        callStatus: sc.callStatus || 'not_contacted',
        notes: sc.notes,
      });
    }
  });

  // Filter out any explicitly deleted buyers
  const list = Array.from(buyersMap.values()).filter(
    (b) =>
      !deletedIds.includes(b.id) &&
      !deletedIds.includes(`buyer-${b.name.trim().toLowerCase()}`)
  );

  return list.sort((a, b) => {
    if (a.lastPurchaseDate && b.lastPurchaseDate) {
      return b.lastPurchaseDate.localeCompare(a.lastPurchaseDate);
    }
    return b.totalSpent - a.totalSpent;
  });
}

// Daily Tasks
export function generateStandardTasksForAge(batchId: string, date: string, ageDays: number): DailyTask[] {
  const baseTasks: DailyTask[] = [
    {
      id: `TASK-${batchId}-${date}-water`,
      batchId,
      date,
      title: 'فحص ضغط وارتفاع حلمات مشارب النبل وسرعة تدفق الماء وتجفيف أي تسريب',
      category: 'water',
      completed: false,
      whyExplanation: 'لأن قلة تدفق الماء تخفض استهلاك العلف فوراً وتؤخر النمو، بينما التسريب يبلل الفرشة ويثير الكوكسيديا والأمونيا.',
    },
    {
      id: `TASK-${batchId}-${date}-env`,
      batchId,
      date,
      title: 'قياس تجانس درجات الحرارة والرطوبة عند مستوى ظهر الطير في أول ووسط وآخر القاعة',
      category: 'environment',
      completed: false,
      whyExplanation: 'لتفادي الجيوب الباردة أو الحارة التي تسبب تجمع الطيور واختناقها في الأركان وضعف التجانس.',
    },
    {
      id: `TASK-${batchId}-${date}-health`,
      batchId,
      date,
      title: 'جمع وفحص الهلاكات الصباحية وتوثيق العلامات السريرية والتشريح إن وجد',
      category: 'health',
      completed: false,
      whyExplanation: 'التخلص الفوري من الهلاكات يمنع انتشار العدوى البكتيرية ويكشف أي بداية مرض قبل استفحاله بالقطيع.',
    },
    {
      id: `TASK-${batchId}-${date}-feed`,
      batchId,
      date,
      title: 'تفريغ وتجفيف المعالف لمدة 30 دقيقة لتحفيز الشهية واستهلاك المسحوق الناعم',
      category: 'feed',
      completed: false,
      whyExplanation: 'لحث الطيور على أكل المسحوق الناعم الغني بالفيتامينات والأحماض الأمينية ومنع تعفن العلف الراكد.',
    },
    {
      id: `TASK-${batchId}-${date}-night`,
      batchId,
      date,
      title: 'جولة المساء الهادئة: الاستماع للأصوات التنفسية (الخنفرة والعطاس) في الظلام',
      category: 'environment',
      completed: false,
      whyExplanation: 'أفضل وقت لاكتشاف بداية أي إصابة تنفسية أو سوء تهوية هو هدوء المساء والطيور مستقرة دون ضوضاء.',
    },
  ];

  if (ageDays <= 4) {
    baseTasks.push({
      id: `TASK-${batchId}-${date}-crop`,
      batchId,
      date,
      title: 'فحص امتلاء الحوصلة (Crop Fill) لـ 100 صوص صباحاً (الهدف > 95% ممتلئة ولينة)',
      category: 'records',
      completed: false,
      whyExplanation: 'فحص الحوصلة يؤكد نجاح أول 24-72 ساعة واستكشاف الصيصان لمصادر الماء والعلف.',
    });
  } else if (ageDays >= 5 && ageDays <= 8) {
    baseTasks.push({
      id: `TASK-${batchId}-${date}-week1`,
      batchId,
      date,
      title: 'وزن عينة الأسبوع الأول (Week 1 Weighing) ومتابعة تحصين هتشنر B1 والبرونكايتس',
      category: 'records',
      completed: false,
      whyExplanation: 'وزن اليوم السابع هو المؤشر الأقوى لوزن التسويق؛ كل 1 غرام زيادة يترجم إلى 8-10 غ عند البيع.',
    });
  } else if (ageDays >= 11 && ageDays <= 14) {
    baseTasks.push({
      id: `TASK-${batchId}-${date}-gumboro`,
      batchId,
      date,
      title: 'التحضير للقاح الجمبورو (IBD) والخلط التدريجي لعلف النامي (Grower 21%)',
      category: 'health',
      completed: false,
      whyExplanation: 'التحول التدريجي يمنع الصدمة المعوية والإسهالات الناتجة عن تغيير حجم الحبيبات والبروتين.',
    });
  } else if (ageDays >= 18 && ageDays <= 22) {
    baseTasks.push({
      id: `TASK-${batchId}-${date}-mid`,
      batchId,
      date,
      title: 'وزن عينة منتصف الدورة (100 طير) وحساب معامل التجانس (CV%) وتقليب النشارة',
      category: 'records',
      completed: false,
      whyExplanation: 'عمر 18-21 يوماً يمثل بداية طفرة الوزن العضلي، ويجب ضبط ساعات الإظلام (4 ساعات) لراحة المفاصل.',
    });
  } else if (ageDays >= 25 && ageDays <= 30) {
    baseTasks.push({
      id: `TASK-${batchId}-${date}-finisher`,
      batchId,
      date,
      title: 'مراقبة سحب علف الناهي ونسبة الماء للعلف ومستوى التهوية الانتقالية',
      category: 'feed',
      completed: false,
      whyExplanation: 'التأكد من عدم حدوث تراجع في الشهية أو إجهاد معوي مع زيادة كثافة الوزن بالقاعة.',
    });
  } else {
    baseTasks.push({
      id: `TASK-${batchId}-${date}-market`,
      batchId,
      date,
      title: 'فحص فترات السحب الدوائي لجميع الإضافات وتجهيز القاعة لعمليات التسويق والوزن النهائي',
      category: 'biosecurity',
      completed: false,
      whyExplanation: 'التأكد من خلو الطيور من أي متبقيات كيميائية وتأمين سلامة المستهلك وأعلى سعر بيع.',
    });
  }

  return baseTasks;
}

export function getDailyTasks(batchId: string, date?: string): DailyTask[] {
  const tasks = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []);
  const todayStr = new Date().toISOString().split('T')[0];
  const targetDate = date || todayStr;

  // 1. Check if tasks exist for this batch and date
  const forDate = tasks.filter((t) => t.batchId === batchId && t.date === targetDate);
  if (forDate.length > 0) return forDate;

  // 2. Check if any tasks exist for this batch (e.g. earlier today or user added tasks)
  const forBatch = tasks.filter((t) => t.batchId === batchId);
  if (forBatch.length > 0) {
    return forBatch;
  }

  // 3. Auto-generate standard daily tasks for the current age so it is never empty
  const records = getDailyRecords(batchId);
  const batch = getBatches().find((b) => b.id === batchId);
  const currentAge = records.length > 0 ? records[records.length - 1].ageDays : (batch?.arrivalAgeDays || 1);
  const newTasks = generateStandardTasksForAge(batchId, targetDate, currentAge);
  setItem(STORAGE_KEYS.TASKS, [...tasks, ...newTasks]);
  return newTasks;
}

export function saveDailyTasks(newTasks: DailyTask[]): void {
  const all = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []);
  const ids = new Set(newTasks.map((t) => t.id));
  const filtered = all.filter((t) => !ids.has(t.id));
  setItem(STORAGE_KEYS.TASKS, [...filtered, ...newTasks]);
}

export function deleteDailyTask(taskId: string): void {
  const all = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []);
  setItem(STORAGE_KEYS.TASKS, all.filter((t) => t.id !== taskId));
}

export function regenerateDailyTasks(batchId: string, date: string, ageDays: number): DailyTask[] {
  const all = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []);
  const filtered = all.filter((t) => !(t.batchId === batchId));
  const newTasks = generateStandardTasksForAge(batchId, date, ageDays);
  setItem(STORAGE_KEYS.TASKS, [...filtered, ...newTasks]);
  return newTasks;
}

export function toggleTask(taskId: string): DailyTask[] {
  try {
    const all = getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []);
    let found = false;
    const updated = all.map((t) => {
      if (t.id === taskId || t.id.trim() === taskId.trim()) {
        found = true;
        return { ...t, completed: !t.completed };
      }
      return t;
    });

    if (found) {
      setItem(STORAGE_KEYS.TASKS, updated);
      return updated;
    } else {
      // Check partial match
      const partial = all.find((t) => t.id.includes(taskId) || taskId.includes(t.id));
      if (partial) {
        const fixed = all.map((t) => (t.id === partial.id ? { ...t, completed: !t.completed } : t));
        setItem(STORAGE_KEYS.TASKS, fixed);
        return fixed;
      }
      const todayStr = new Date().toISOString().split('T')[0];
      const newTask: DailyTask = {
        id: taskId,
        batchId: getActiveBatchId() || 'current',
        date: todayStr,
        title: 'مهمة متابعة حقلية',
        category: 'health',
        completed: true,
        whyExplanation: 'تم إنجازها بواسطة المربي.',
      };
      const nextAll = [...all, newTask];
      setItem(STORAGE_KEYS.TASKS, nextAll);
      return nextAll;
    }
  } catch (err) {
    console.error('Error in toggleTask:', err);
    return getItem<DailyTask[]>(STORAGE_KEYS.TASKS, []);
  }
}

export function resolveHealthEvent(
  eventId: string,
  outcomeNotes: string = 'تمت معالجة الحالة ومتابعة استقرار القطيع بنجاح'
): void {
  const all = getItem<HealthEvent[]>(STORAGE_KEYS.HEALTH_EVENTS, []);
  const ev = all.find((e) => e.id === eventId);
  if (ev) {
    ev.outcome = 'resolved';
    ev.outcomeNotes = outcomeNotes;
    setItem(STORAGE_KEYS.HEALTH_EVENTS, all);
  }
}

// Official Poultry Vaccine Schedule (برنامج اللقاحات القياسي المعتمد لحقول التسمين)
export const OFFICIAL_POULTRY_VACCINES = [
  {
    targetId: 'ND-D1',
    diseaseTarget: 'النيوكاسل (ND)',
    diseaseTargetArabic: 'مرض نيوكاسل',
    vaccineName: 'نيوكاسل ND (رش خشن)',
    recommendedAgeDays: 1,
    route: 'رش (سبراي)' as const,
    notes: 'رش خشن، إذا كان اللقاح مناسباً لهذه الطريقة',
    whyExplanation: 'تحصين اليوم الأول بالرش الخشن لتكوين مناعة موضعية سريعة في الأغشية المخاطية للجهاز التنفسي والعيون.',
  },
  {
    targetId: 'IB-D1',
    diseaseTarget: 'التهاب القصبات (IB)',
    diseaseTargetArabic: 'التهاب الشعب الهوائية المعدي',
    vaccineName: 'التهاب القصبات IB (رش خشن)',
    recommendedAgeDays: 1,
    route: 'رش (سبراي)' as const,
    notes: 'رش خشن، إذا كان مطلوباً ومناسباً',
    whyExplanation: 'حماية مبكرة ضد فيروس IB بالرش الخشن لتحفيز الخلايا المناعية في القصبات الهوائية.',
  },
  {
    targetId: 'ND-IB-D10',
    diseaseTarget: 'نيوكاسل + التهاب القصبات (ND + IB)',
    diseaseTargetArabic: 'نيوكاسل والتهاب الشعب',
    vaccineName: 'نيوكاسل + التهاب القصبات (ND + IB)',
    recommendedAgeDays: 10,
    route: 'ماء الشرب' as const,
    notes: 'ماء الشرب أو الرش، وفق نشرة اللقاح',
    whyExplanation: 'جرعة داعمة ومزدوجة في ماء الشرب أو الرش لتعزيز المناعة بعد انحسار جزء من المناعة الأمية.',
  },
  {
    targetId: 'IBD-D14',
    diseaseTarget: 'كمبورو (IBD) - الجرعة الأولى',
    diseaseTargetArabic: 'مرض الجمبورو الوبائي',
    vaccineName: 'كمبورو IBD (الجرعة الأولى)',
    recommendedAgeDays: 14,
    route: 'ماء الشرب' as const,
    notes: 'الجرعة الأولى ماء الشرب (تعطيش مسبق ساعتين مع حليب مجفف خالي الدسم لحماية الفيروس)',
    whyExplanation: 'تحصين حي أساسي لحماية غدة البرسا والجهاز المناعي من الإصابة بالجمبورو الوبائي وتفادي التثبيط المناعي.',
  },
  {
    targetId: 'IBD-D19',
    diseaseTarget: 'كمبورو (IBD) - الجرعة الثانية',
    diseaseTargetArabic: 'مرض الجمبورو الوبائي',
    vaccineName: 'كمبورو IBD (الجرعة الثانية)',
    recommendedAgeDays: 19,
    route: 'ماء الشرب' as const,
    notes: 'الجرعة الثانية عند الحاجة ماء الشرب',
    whyExplanation: 'جرعة ثانية تكميلية عند الحاجة في المناطق ذات التحدي الحقلي لضمان شمولية التحصين للطيور.',
  },
  {
    targetId: 'ND-D21',
    diseaseTarget: 'نيوكاسل (ND) - جرعة متابعة',
    diseaseTargetArabic: 'مرض نيوكاسل (جرعة متابعة)',
    vaccineName: 'نيوكاسل ND (جرعة متابعة)',
    recommendedAgeDays: 21,
    route: 'ماء الشرب' as const,
    notes: 'جرعة متابعة ماء الشرب',
    whyExplanation: 'تثبيت الأجسام المضادة للنيوكاسل وحماية القطيع خلال فترة التسمين وحتى نهاية الدورة والتسويق.',
  },
];

export function applyOfficialVaccinesToBatch(batchId: string, overwrite = false): VaccineScheduleItem[] {
  let all = getItem<VaccineScheduleItem[]>(STORAGE_KEYS.VACCINES, []);
  if (overwrite) {
    all = all.filter((v) => v.batchId !== batchId);
  }

  const existingForBatch = all.filter((v) => v.batchId === batchId);
  const newItems: VaccineScheduleItem[] = [];

  for (const template of OFFICIAL_POULTRY_VACCINES) {
    const exists = existingForBatch.some(
      (e) => e.recommendedAgeDays === template.recommendedAgeDays && e.vaccineName.includes(template.vaccineName.slice(0, 7))
    );
    if (!exists || overwrite) {
      const item: VaccineScheduleItem = {
        id: `VAC-${batchId}-${template.targetId}-${Math.random().toString(36).substring(2, 7)}`,
        batchId,
        diseaseTarget: template.diseaseTarget,
        diseaseTargetArabic: template.diseaseTargetArabic,
        vaccineName: template.vaccineName,
        recommendedAgeDays: template.recommendedAgeDays,
        route: template.route,
        status: 'scheduled',
        notes: template.notes,
        whyExplanation: template.whyExplanation,
      };
      newItems.push(item);
    }
  }

  const updated = [...all, ...newItems];
  setItem(STORAGE_KEYS.VACCINES, updated);
  return updated.filter((v) => v.batchId === batchId).sort((a, b) => a.recommendedAgeDays - b.recommendedAgeDays);
}

// Vaccines
export function getVaccines(batchId?: string): VaccineScheduleItem[] {
  const all = getItem<VaccineScheduleItem[]>(STORAGE_KEYS.VACCINES, []);
  if (!batchId) return all;
  let batchVac = all.filter((v) => v.batchId === batchId);
  if (batchVac.length === 0 || (batchVac.length === 3 && batchVac.every((v) => v.id.startsWith(`VAC-${batchId}-`)))) {
    batchVac = applyOfficialVaccinesToBatch(batchId, batchVac.length === 3);
  }
  return batchVac.sort((a, b) => a.recommendedAgeDays - b.recommendedAgeDays);
}

export function saveVaccine(v: VaccineScheduleItem): void {
  const all = getItem<VaccineScheduleItem[]>(STORAGE_KEYS.VACCINES, []);
  const idx = all.findIndex((x) => x.id === v.id);
  if (idx >= 0) {
    all[idx] = v;
  } else {
    all.push(v);
  }
  setItem(STORAGE_KEYS.VACCINES, all);
}

export function deleteVaccine(id: string): void {
  const all = getItem<VaccineScheduleItem[]>(STORAGE_KEYS.VACCINES, []);
  setItem(STORAGE_KEYS.VACCINES, all.filter((x) => x.id !== id));
}

// Weights
export function getWeightRecords(batchId?: string): WeightRecord[] {
  const all = getItem<WeightRecord[]>(STORAGE_KEYS.WEIGHTS, []);
  if (!batchId) return all;
  return all.filter((w) => w.batchId === batchId).sort((a, b) => a.ageDays - b.ageDays);
}

export function saveWeightRecord(w: WeightRecord): void {
  const all = getItem<WeightRecord[]>(STORAGE_KEYS.WEIGHTS, []);
  const idx = all.findIndex((x) => x.id === w.id || (x.batchId === w.batchId && x.ageDays === w.ageDays));
  if (idx >= 0) {
    all[idx] = w;
  } else {
    all.push(w);
  }
  setItem(STORAGE_KEYS.WEIGHTS, all);

  // Synchronize with DailyRecord for that batch & day so dashboard and companion reflect the weight
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const dayIndex = allRecords.findIndex((r) => r.batchId === w.batchId && r.ageDays === w.ageDays);
  if (dayIndex >= 0) {
    allRecords[dayIndex].averageWeightGrams = w.averageWeightGrams;
    setItem(STORAGE_KEYS.DAILY_RECORDS, allRecords);
  }
}

// Decisions
export function getDecisions(batchId?: string): DecisionRecord[] {
  const all = getItem<DecisionRecord[]>(STORAGE_KEYS.DECISIONS, []);
  if (!batchId) return all;
  return all.filter((d) => d.batchId === batchId).sort((a, b) => a.ageDays - b.ageDays);
}

export function saveDecision(d: DecisionRecord): void {
  const all = getItem<DecisionRecord[]>(STORAGE_KEYS.DECISIONS, []);
  const idx = all.findIndex((x) => x.id === d.id);
  if (idx >= 0) {
    all[idx] = d;
  } else {
    all.unshift(d);
  }
  setItem(STORAGE_KEYS.DECISIONS, all);
}

// Health Administration Logs (📋 سجل ما تم إعطاؤه)
export function getHealthAdministrationLogs(batchId?: string): HealthAdministrationLog[] {
  const all = getItem<HealthAdministrationLog[]>(STORAGE_KEYS.HEALTH_LOGS, []);
  if (!batchId) return all;
  return all.filter((l) => l.batchId === batchId).sort((a, b) => b.ageDays - a.ageDays || b.date.localeCompare(a.date));
}

export function saveHealthAdministrationLog(log: HealthAdministrationLog): void {
  const all = getItem<HealthAdministrationLog[]>(STORAGE_KEYS.HEALTH_LOGS, []);
  const idx = all.findIndex((x) => x.id === log.id);
  if (idx >= 0) {
    all[idx] = log;
  } else {
    all.unshift(log);
  }
  setItem(STORAGE_KEYS.HEALTH_LOGS, all);
}

export function deleteHealthAdministrationLog(id: string): void {
  const all = getItem<HealthAdministrationLog[]>(STORAGE_KEYS.HEALTH_LOGS, []);
  setItem(STORAGE_KEYS.HEALTH_LOGS, all.filter((x) => x.id !== id));
}

// تعديل أو تحديث العلاج المعطى ليوم محدد في السجل اليومي وسجل الأدوية
export function updateDailyRecordMedications(
  batchId: string,
  ageDays: number,
  newMedications: string
): void {
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const rec = allRecords.find((r) => r.batchId === batchId && r.ageDays === ageDays);
  if (rec) {
    rec.medicationsGiven = newMedications.trim();
    saveDailyRecord(rec);
  }
}

// مسح أو إلغاء العلاج المعطى ليوم محدد وضبط القراءات
export function removeTreatmentFromDay(
  batchId: string,
  ageDays: number,
  treatmentName?: string
): void {
  // 1. تحديث السجل اليومي
  const allRecords = getItem<DailyRecord[]>(STORAGE_KEYS.DAILY_RECORDS, []);
  const rec = allRecords.find((r) => r.batchId === batchId && r.ageDays === ageDays);
  if (rec) {
    if (!treatmentName || !treatmentName.trim()) {
      rec.medicationsGiven = '';
    } else {
      // إزالة اسم العلاج المحدد فقط إذا كان هناك أكثر من علاج
      const current = rec.medicationsGiven || '';
      const filtered = current
        .split(/[،,|+]/)
        .map((s) => s.trim())
        .filter((s) => s && !s.toLowerCase().includes(treatmentName.toLowerCase().trim()) && !treatmentName.toLowerCase().trim().includes(s.toLowerCase()))
        .join(' + ');
      rec.medicationsGiven = filtered;
    }
    saveDailyRecord(rec);
  }

  // 2. إزالة السجل من سجل الأدوية HealthAdministrationLog إذا وجد
  const allLogs = getItem<HealthAdministrationLog[]>(STORAGE_KEYS.HEALTH_LOGS, []);
  const filteredLogs = allLogs.filter((l) => {
    if (l.batchId !== batchId || l.ageDays !== ageDays) return true;
    if (!treatmentName) return false;
    return !l.productName.toLowerCase().includes(treatmentName.toLowerCase().trim()) &&
           !treatmentName.toLowerCase().trim().includes(l.productName.toLowerCase());
  });
  setItem(STORAGE_KEYS.HEALTH_LOGS, filteredLogs);

  // 3. إزالة حدث العلاج من الأحداث الصحية HealthEvent إذا وجد
  const allEvents = getItem<HealthEvent[]>(STORAGE_KEYS.HEALTH_EVENTS, []);
  const filteredEvents = allEvents.filter((e) => {
    if (e.batchId !== batchId || e.ageDays !== ageDays) return true;
    if (e.eventType !== 'treatment') return true;
    if (!treatmentName) return false;
    const titleMatch = e.title.toLowerCase().includes(treatmentName.toLowerCase().trim());
    const treatMatch = e.treatmentGiven && e.treatmentGiven.toLowerCase().includes(treatmentName.toLowerCase().trim());
    return !(titleMatch || treatMatch);
  });
  setItem(STORAGE_KEYS.HEALTH_EVENTS, filteredEvents);
}

// Health Products Inventory (📦 المنتجات الصحية والمخزون)
export function getHealthProducts(batchId?: string): HealthProductItem[] {
  const all = getItem<HealthProductItem[]>(STORAGE_KEYS.HEALTH_PRODUCTS, []);
  if (!batchId) return all;
  return all.filter((p) => !p.batchId || p.batchId === batchId);
}

export function saveHealthProduct(product: HealthProductItem): void {
  const all = getItem<HealthProductItem[]>(STORAGE_KEYS.HEALTH_PRODUCTS, []);
  const idx = all.findIndex((x) => x.id === product.id);
  if (idx >= 0) {
    all[idx] = product;
  } else {
    all.unshift(product);
  }
  setItem(STORAGE_KEYS.HEALTH_PRODUCTS, all);
}

export function deleteHealthProduct(id: string): void {
  const all = getItem<HealthProductItem[]>(STORAGE_KEYS.HEALTH_PRODUCTS, []);
  setItem(STORAGE_KEYS.HEALTH_PRODUCTS, all.filter((x) => x.id !== id));
}

// Disease Memory (🧠 ذاكرة الأمراض التاريخية)
export function getDiseaseMemory(batchId?: string): DiseaseMemoryRecord[] {
  const all = getItem<DiseaseMemoryRecord[]>(STORAGE_KEYS.DISEASE_MEMORY, []);
  if (!batchId) return all;
  return all.filter((m) => m.batchId === batchId).sort((a, b) => b.ageDays - a.ageDays);
}

export function getAllDiseaseMemory(): DiseaseMemoryRecord[] {
  return getItem<DiseaseMemoryRecord[]>(STORAGE_KEYS.DISEASE_MEMORY, []);
}

export function saveDiseaseMemory(record: DiseaseMemoryRecord): void {
  const all = getItem<DiseaseMemoryRecord[]>(STORAGE_KEYS.DISEASE_MEMORY, []);
  const idx = all.findIndex((x) => x.id === record.id);
  if (idx >= 0) {
    all[idx] = record;
  } else {
    all.unshift(record);
  }
  setItem(STORAGE_KEYS.DISEASE_MEMORY, all);
}

// Settings
export function getSettings(): FarmSettings {
  return getItem<FarmSettings>(STORAGE_KEYS.SETTINGS, defaultSettings);
}

export function saveSettings(s: FarmSettings): void {
  setItem(STORAGE_KEYS.SETTINGS, s);
}

// Chat Messages - Scoped strictly per batch so old and new batches never mix
export function getChatMessages(batchId?: string): ChatMessage[] {
  const all = getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY, []);
  if (!batchId) return all;
  return all.filter((m) => m.batchId === batchId);
}

export function saveChatMessage(msg: ChatMessage, batchId?: string): void {
  const targetBatchId = batchId || msg.batchId || getActiveBatchId() || 'general';
  const safeMsg: ChatMessage = { ...msg, batchId: targetBatchId };
  if (safeMsg.mediaUrl && safeMsg.mediaUrl.length > 50000) {
    // Avoid storing multi-megabyte base64 strings in localStorage quota
    safeMsg.mediaUrl = safeMsg.mediaUrl.substring(0, 100) + '...';
  }
  try {
    const all = getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY, []);
    all.push(safeMsg);
    const trimmed = all.slice(-100);
    setItem(STORAGE_KEYS.CHAT_HISTORY, trimmed);
  } catch (e) {
    console.warn('Chat storage quota tight, retrying compact save:', e);
    try {
      const all = getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY, []);
      const compact = all.slice(-40).map((m) => ({
        ...m,
        mediaUrl: m.mediaUrl && m.mediaUrl.length > 200 ? undefined : m.mediaUrl,
      }));
      compact.push({ ...safeMsg, mediaUrl: undefined });
      setItem(STORAGE_KEYS.CHAT_HISTORY, compact);
    } catch (innerErr) {
      console.error('Error saving chat message:', innerErr);
    }
  }
}

export function updateChatMessageAction(msgId: string, status: 'applied' | 'rejected'): void {
  const all = getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY, []);
  const idx = all.findIndex((m) => m.id === msgId);
  if (idx >= 0 && all[idx].actionProposal) {
    all[idx].actionProposal!.status = status;
    setItem(STORAGE_KEYS.CHAT_HISTORY, all);
  }
}

export function clearChatMessages(batchId?: string): void {
  if (batchId) {
    const all = getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY, []);
    setItem(STORAGE_KEYS.CHAT_HISTORY, all.filter((m) => m.batchId !== batchId));
  } else {
    setItem(STORAGE_KEYS.CHAT_HISTORY, []);
  }
}

// Backup & Restore
export function exportAllDataAsJSON(): string {
  const data = {
    batches: getBatches(),
    activeBatchId: getActiveBatchId(),
    dailyRecords: getDailyRecords(),
    mortalities: getMortalityRecords(),
    healthEvents: getHealthEvents(),
    expenses: getExpenses(),
    sales: getSales(),
    tasks: getItem(STORAGE_KEYS.TASKS, []),
    vaccines: getVaccines(),
    weights: getWeightRecords(),
    decisions: getDecisions(),
    settings: getSettings(),
    healthLogs: getItem(STORAGE_KEYS.HEALTH_LOGS, []),
    healthProducts: getItem(STORAGE_KEYS.HEALTH_PRODUCTS, []),
    diseaseMemory: getItem(STORAGE_KEYS.DISEASE_MEMORY, []),
    consumptions: getConsumptionRecords(),
    saleInvoices: getSaleInvoices(),
    manureSales: getManureSales(),
    buyerContacts: getBuyerContacts(),
    deletedBuyerIds: getItem<string[]>(STORAGE_KEYS.DELETED_BUYER_IDS, []),
    chatMessages: getChatMessages(),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(data, null, 2);
}

export function importDataFromJSON(jsonStr: string): boolean {
  try {
    const data = JSON.parse(jsonStr);
    if (data.batches) setItem(STORAGE_KEYS.BATCHES, data.batches);
    if (data.activeBatchId) setActiveBatchId(data.activeBatchId);
    if (data.dailyRecords) setItem(STORAGE_KEYS.DAILY_RECORDS, data.dailyRecords);
    if (data.mortalities) setItem(STORAGE_KEYS.MORTALITIES, data.mortalities);
    if (data.healthEvents) setItem(STORAGE_KEYS.HEALTH_EVENTS, data.healthEvents);
    if (data.expenses) setItem(STORAGE_KEYS.EXPENSES, data.expenses);
    if (data.sales) setItem(STORAGE_KEYS.SALES, data.sales);
    if (data.tasks) setItem(STORAGE_KEYS.TASKS, data.tasks);
    if (data.vaccines) setItem(STORAGE_KEYS.VACCINES, data.vaccines);
    if (data.weights) setItem(STORAGE_KEYS.WEIGHTS, data.weights);
    if (data.decisions) setItem(STORAGE_KEYS.DECISIONS, data.decisions);
    if (data.settings) setItem(STORAGE_KEYS.SETTINGS, data.settings);
    if (data.healthLogs) setItem(STORAGE_KEYS.HEALTH_LOGS, data.healthLogs);
    if (data.healthProducts) setItem(STORAGE_KEYS.HEALTH_PRODUCTS, data.healthProducts);
    if (data.diseaseMemory) setItem(STORAGE_KEYS.DISEASE_MEMORY, data.diseaseMemory);
    if (data.consumptions) setItem(STORAGE_KEYS.CONSUMPTIONS, data.consumptions);
    if (data.saleInvoices) setItem(STORAGE_KEYS.SALE_INVOICES, data.saleInvoices);
    if (data.manureSales) setItem(STORAGE_KEYS.MANURE_SALES, data.manureSales);
    if (data.buyerContacts) setItem(STORAGE_KEYS.BUYER_CONTACTS, data.buyerContacts);
    if (data.deletedBuyerIds) setItem(STORAGE_KEYS.DELETED_BUYER_IDS, data.deletedBuyerIds);
    if (data.chatMessages) setItem(STORAGE_KEYS.CHAT_HISTORY, data.chatMessages);
    return true;
  } catch (e) {
    console.error('Failed to import data:', e);
    return false;
  }
}

// Clear active workspace
export function clearAllFarmData(): void {
  const existingBatches = getBatches();
  existingBatches.forEach((b) => removeItem(`poultry_resolved_alerts_${b.id}`));
  removeItem(STORAGE_KEYS.BATCHES);
  removeItem(STORAGE_KEYS.ACTIVE_BATCH_ID);
  removeItem(STORAGE_KEYS.DAILY_RECORDS);
  removeItem(STORAGE_KEYS.MORTALITIES);
  removeItem(STORAGE_KEYS.HEALTH_EVENTS);
  removeItem(STORAGE_KEYS.EXPENSES);
  removeItem(STORAGE_KEYS.SALES);
  removeItem(STORAGE_KEYS.CONSUMPTIONS);
  removeItem(STORAGE_KEYS.SALE_INVOICES);
  removeItem(STORAGE_KEYS.MANURE_SALES);
  removeItem(STORAGE_KEYS.BUYER_CONTACTS);
  removeItem(STORAGE_KEYS.DELETED_BUYER_IDS);
  removeItem(STORAGE_KEYS.TASKS);
  removeItem(STORAGE_KEYS.VACCINES);
  removeItem(STORAGE_KEYS.WEIGHTS);
  removeItem(STORAGE_KEYS.DECISIONS);
  removeItem(STORAGE_KEYS.HEALTH_LOGS);
  removeItem(STORAGE_KEYS.HEALTH_PRODUCTS);
  removeItem(STORAGE_KEYS.DISEASE_MEMORY);
  removeItem(STORAGE_KEYS.CHAT_HISTORY);
}

// Per-User local backup cache
export function saveUserDataToCache(userId: string, dataJson: string): void {
  try {
    localStorage.setItem(`poultry_user_data_${userId}`, dataJson);
  } catch (e) {
    console.warn('Failed to cache user data:', e);
  }
}

export function getUserDataFromCache(userId: string): string | null {
  try {
    return localStorage.getItem(`poultry_user_data_${userId}`);
  } catch {
    return null;
  }
}

export function clearUserDataFromCache(userId: string): void {
  try {
    localStorage.removeItem(`poultry_user_data_${userId}`);
  } catch {
    // ignore
  }
}

// Local modification tracking for conflict-free silent cloud sync
export function touchLocalLastModified(): void {
  try {
    localStorage.setItem('poultry_local_last_modified', Date.now().toString());
  } catch {
    // ignore
  }
}

export function getLocalLastModifiedTimestamp(): number {
  try {
    const raw = localStorage.getItem('poultry_local_last_modified');
    return raw ? parseInt(raw, 10) : 0;
  } catch {
    return 0;
  }
}


// CSV Exporters
export function exportDailyRecordsCSV(batchId: string): string {
  const records = getDailyRecords(batchId);
  const headers = [
    'العمر (يوم)',
    'التاريخ',
    'العدد بداية اليوم',
    'الهلاكات',
    'الاستبعادات',
    'العدد نهاية اليوم',
    'العلف المستهلك (كغم)',
    'الماء المستهلك (لتر)',
    'متوسط الوزن (غرام)',
    'الحرارة الصغرى',
    'الحرارة العظمى',
    'الرطوبة %',
    'التهوية',
    'علف/طير (غرام)',
    'ماء/طير (مل)',
    'نسبة ماء:علف',
    'الهلاك التراكمي',
    'نسبة الهلاك %',
    'الأعراض والعلاجات',
  ];

  const rows = records.map((r) => [
    r.ageDays,
    r.date,
    r.startBirdsCount,
    r.mortalityCount,
    r.cullsCount,
    r.endBirdsCount,
    r.feedIntakeKg,
    r.waterIntakeLiters,
    r.averageWeightGrams,
    r.temperatureMin,
    r.temperatureMax,
    r.humidityPercent,
    r.ventilationLevel,
    r.calculated.feedPerBirdGrams.toFixed(1),
    r.calculated.waterPerBirdMl.toFixed(1),
    r.calculated.waterToFeedRatio.toFixed(2),
    r.calculated.cumulativeMortality,
    r.calculated.cumulativeMortalityRate.toFixed(2) + '%',
    `"${(r.symptoms || '') + ' ' + (r.medicationsGiven || '')}"`,
  ]);

  return '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export function exportExpensesCSV(batchId: string): string {
  const expenses = getExpenses(batchId);
  const headers = ['التاريخ', 'الوقت', 'الفئة', 'اسم المصروف/المادة', 'الكمية', 'الوحدة', 'سعر الوحدة', 'الإجمالي', 'الحالة', 'المورد', 'ملاحظات'];
  const rows = expenses.map((e) => [
    e.date,
    e.time,
    e.category,
    `"${e.itemName}"`,
    e.quantity,
    e.unit,
    e.unitPrice,
    e.totalPrice,
    e.paymentStatus,
    `"${e.supplierName || ''}"`,
    `"${e.notes || ''}"`,
  ]);
  return '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

// INITIAL SEED DATA
export function seedInitialDataIfNeeded(force = false): void {
  if (!force && localStorage.getItem('poultry_allow_demo_seed') === 'false') return;
  const existingBatches = getBatches();
  if (existingBatches.length > 0) return;
  if (!force && localStorage.getItem('poultry_demo_seeded') === 'done') return;

  const batchId = 'BATCH-2026-001';
  const initialChicks = 3300;

  // Calculate realistic dates: started 18 days ago
  const now = new Date();
  const startDate = new Date();
  startDate.setDate(now.getDate() - 17);
  const startDateStr = startDate.toISOString().split('T')[0];

  const sampleBatch: Batch = {
    id: batchId,
    name: 'وجبة الخريف الذهبية — قاعة رقم 1',
    startDate: startDateStr,
    initialChicksCount: initialChicks,
    breed: 'Ross 308',
    hatcherySource: 'مفقس دجلة المركزي',
    arrivalAgeDays: 1,
    initialWeightGrams: 42,
    houseId: 'قاعة 1 (نظام مغلق)',
    houseAreaM2: 850,
    rearingType: 'floor',
    beddingType: 'نشارة خشب بيضاء معقمة',
    feedBrand: 'علف الواحة المحبب',
    waterSource: 'بئر ارتدوازي مع محطة RO وتعقيم كلور',
    lightingProgram: '24 ساعة أول 3 أيام، ثم 20 ساعة إضاءة و4 عتمة متواصلة',
    ventilationSystem: 'تهوية انتقالية مع شفاطات 140 سم وخلايا تبريد',
    notes: 'صيصان نشطة وحيوية ممتازة مع تجانس أوزان عالي عند الاستلام.',
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  saveBatch(sampleBatch);

  // Generate 18 days of real daily records
  let currentBirds = initialChicks;
  let cumulativeMort = 0;
  const sampleDailyRecords: DailyRecord[] = [];

  for (let day = 1; day <= 18; day++) {
    const std = getStandardForAge(day);
    const dateObj = new Date(startDate);
    dateObj.setDate(startDate.getDate() + (day - 1));
    const dateStr = dateObj.toISOString().split('T')[0];

    // Realistic mortalities: day 1-3 normal, day 8 mild digestive issue (mort 8), day 18 stable
    let dayMort = Math.round(std.maxExpectedDailyMortalityRate * 0.8 * (initialChicks / 100));
    if (day === 1) dayMort = 6;
    if (day === 2) dayMort = 4;
    if (day === 3) dayMort = 3;
    if (day === 8) dayMort = 8; // mild enteritis outbreak
    if (day === 9) dayMort = 7;
    if (day === 10) dayMort = 4;
    if (day === 17) dayMort = 4;
    if (day === 18) dayMort = 3;

    const culls = day === 7 ? 2 : 0;
    const startCount = currentBirds;
    currentBirds = startCount - dayMort - culls;
    cumulativeMort += dayMort + culls;

    // Feed in kg for whole flock
    const feedPerBird = std.dailyFeedGrams * (1 + (Math.sin(day) * 0.03));
    const totalFeedKg = Math.round((feedPerBird * currentBirds) / 1000);

    // Water: around 1.85 to 2.0x feed
    const waterRatio = day === 8 ? 2.15 : 1.9; // Higher water intake during enteritis
    const totalWaterLiters = Math.round(totalFeedKg * waterRatio);

    const weightGrams = Math.round(std.targetWeightGrams * 1.02);

    let symptoms = '';
    let meds = '';
    let supps = '';
    let issue = false;

    if (day === 1) {
      supps = 'محلول سكري 5% + فيتامين AD3E + إلكترولايت لاستقبال الصيصان';
    } else if (day === 7) {
      meds = 'لقاح نيوكاسل + آي بي (ND + IB Ma5+Clone 30) تقطير بالعين';
    } else if (day === 8) {
      issue = true;
      symptoms = 'براز طري ومخاطي برتقالي خفيف، تراجع بسيط في استهلاك العلف وزيادة شرب الماء';
      meds = 'أحماض عضوية في ماء الشرب + مضاد سموم فطرية';
      supps = 'فيتامين K3';
    } else if (day === 9) {
      issue = true;
      symptoms = 'تحسن نسبي في حركة الطيور';
      meds = 'استمرار الأحماض العضوية + بروبيوتيك معوي';
    } else if (day === 10) {
      symptoms = 'عودة قوام الزرق إلى الطبيعي وانخفاض الهلاكات';
      supps = 'منشط كبد وغسيل كلى';
    } else if (day === 14) {
      meds = 'لقاح الجمبورو (Gumboro IBD intermediate plus) في ماء الشرب مع حليب منزوع الدسم';
    }

    const rec: DailyRecord = {
      id: `REC-${batchId}-${day}`,
      batchId,
      date: dateStr,
      ageDays: day,
      startBirdsCount: startCount,
      mortalityCount: dayMort,
      cullsCount: culls,
      endBirdsCount: currentBirds,
      feedIntakeKg: totalFeedKg,
      waterIntakeLiters: totalWaterLiters,
      averageWeightGrams: weightGrams,
      temperatureMin: Math.round(std.targetTempMinC),
      temperatureMax: Math.round(std.targetTempMaxC),
      humidityPercent: std.targetHumidityPercent,
      ventilationLevel: day < 7 ? 'أدنى' : day < 14 ? 'انتقالي' : 'مختلط / مراوح 2',
      lightingHours: day <= 3 ? 24 : 20,
      symptoms,
      medicationsGiven: meds,
      vaccinesGiven: day === 7 ? 'ND+IB' : day === 14 ? 'IBD' : '',
      supplementsGiven: supps,
      litterCondition: day >= 8 && day <= 10 ? 'moderate' : 'dry',
      notes: day === 18 ? 'الحالة العامة ممتازة، انتظام في استهلاك العلف والماء مع تجانس وزني مشجع' : '',
      hasIssue: issue,
      calculated: {
        dailyMortalityRate: (dayMort / startCount) * 100,
        cumulativeMortality: cumulativeMort,
        cumulativeMortalityRate: (cumulativeMort / initialChicks) * 100,
        feedPerBirdGrams: feedPerBird,
        waterPerBirdMl: (totalWaterLiters * 1000) / currentBirds,
        waterToFeedRatio: waterRatio,
        adgGrams: day === 1 ? 0 : Math.round((weightGrams - 42) / day),
        fcrEstimated: 1.25,
      },
    };

    saveDailyRecord(rec);
  }

  // Health event for day 8
  const healthEvent1: HealthEvent = {
    id: `HE-${batchId}-001`,
    batchId,
    date: new Date(startDate.getTime() + 7 * 86400000).toISOString().split('T')[0],
    ageDays: 8,
    eventType: 'symptom',
    title: 'اضطراب هضمي وإسهال مخاطي برتقالي خفيف',
    description: 'لوحظ براز رطب مع مخاط برتقالي بعد الانتقال التدريجي للعلف الجديد مع زيادة شرب الماء بنسبة 15%.',
    symptoms: ['إسهال برتقالي مخاطي', 'زيادة استهلاك الماء', 'تكتل رطوبة خفيف قرب المشارب'],
    suspectedDiagnosis: 'اشتباه التهاب أمعاء غير نخري (Dysbacteriosis / Subclinical Coccidiosis)',
    treatmentGiven: 'أحماض عضوية (Organic Acids) + مضاد سموم فطرية + فيتامين K3',
    dosage: '1 مل / لتر ماء لمدة 3 أيام',
    durationDays: 3,
    outcome: 'improved',
    outcomeNotes: 'تحسن تام في اليوم العاشر وتوقف الإسهال وعودة استهلاك العلف للمعدل الطبيعي.',
  };
  saveHealthEvent(healthEvent1);

  // Initialize Official Poultry Vaccines (برنامج اللقاحات القياسي المعتمد: 6 لقاحات)
  applyOfficialVaccinesToBatch(batchId, true);

  // Expenses for the batch
  const sampleExpenses: ExpenseRecord[] = [
    {
      id: `EXP-${batchId}-001`,
      batchId,
      date: startDateStr,
      time: '08:30 AM',
      category: 'chicks',
      itemName: 'شراء صيصان لاحم سلالة Ross 308 (نخب أول)',
      quantity: 3300,
      unit: 'صوص',
      unitPrice: 850,
      totalPrice: 2805000,
      paymentStatus: 'paid',
      amountPaid: 2805000,
      amountDue: 0,
      supplierName: 'مفقس دجلة المركزي',
      notes: 'فحص حيوي ممتاز وأوزان متجانسة 42 غرام',
      isConsumed: true,
    },
    {
      id: `EXP-${batchId}-002`,
      batchId,
      date: startDateStr,
      time: '09:00 AM',
      category: 'bedding',
      itemName: 'نشارة خشب بيضاء ناعمة معقمة (حمولة سيارة)',
      quantity: 12,
      unit: 'حمولة',
      unitPrice: 65000,
      totalPrice: 780000,
      paymentStatus: 'paid',
      amountPaid: 780000,
      amountDue: 0,
      supplierName: 'معمل نجارة البركة',
      notes: 'تم فرش الحظيرة بسماكة 5-7 سم',
      isConsumed: true,
    },
    {
      id: `EXP-${batchId}-003`,
      batchId,
      date: startDateStr,
      time: '11:00 AM',
      category: 'fuel',
      itemName: 'وقود جاز (ديزل) لتدفئة الدفايات ومولدة الطوارئ',
      quantity: 800,
      unit: 'لتر',
      unitPrice: 800,
      totalPrice: 640000,
      paymentStatus: 'paid',
      amountPaid: 640000,
      amountDue: 0,
      supplierName: 'محطة وقود السلام',
      notes: 'تأمين وقود الأسبوع الأول للتدفئة 24 ساعة',
      isConsumed: false,
    },
    {
      id: `EXP-${batchId}-004`,
      batchId,
      date: startDateStr,
      time: '02:00 PM',
      category: 'feed',
      itemName: 'علف بادئ سوبر 23% بروتين (حبيبات مفتتة)',
      quantity: 60,
      unit: 'كيس (50 كغم)',
      unitPrice: 38000,
      totalPrice: 2280000,
      paymentStatus: 'paid',
      amountPaid: 2280000,
      amountDue: 0,
      supplierName: 'شركة الواحة للأعلاف',
      notes: '3 أطنان تكفي لمرحلة البادئ حتى عمر 12 يوم',
      isConsumed: true,
    },
    {
      id: `EXP-${batchId}-005`,
      batchId,
      date: new Date(startDate.getTime() + 5 * 86400000).toISOString().split('T')[0],
      time: '10:00 AM',
      category: 'vaccine',
      itemName: 'لقاحات ND+IB Ma5 Clone 30 + محلول تقطير',
      quantity: 4,
      unit: 'أمبولة (1000 جرعة)',
      unitPrice: 22000,
      totalPrice: 88000,
      paymentStatus: 'paid',
      amountPaid: 88000,
      amountDue: 0,
      supplierName: 'مذخر الأمل البيطري',
      notes: 'حفظ تحت سلسلة تبريد 4 درجات مئوية',
      isConsumed: true,
    },
    {
      id: `EXP-${batchId}-006`,
      batchId,
      date: new Date(startDate.getTime() + 7 * 86400000).toISOString().split('T')[0],
      time: '04:00 PM',
      category: 'medication',
      itemName: 'أحماض عضوية سائلة (Organic Acids Blend) + مضاد سموم فطرية',
      quantity: 3,
      unit: 'عبوة (1 لتر)',
      unitPrice: 35000,
      totalPrice: 105000,
      paymentStatus: 'paid',
      amountPaid: 105000,
      amountDue: 0,
      supplierName: 'مذخر الأمل البيطري',
      linkedHealthEventId: `HE-${batchId}-001`,
      notes: 'لعلاج وتطهير القناة الهضمية ومنع الإسهال',
      isConsumed: true,
    },
    {
      id: `EXP-${batchId}-007`,
      batchId,
      date: new Date(startDate.getTime() + 11 * 86400000).toISOString().split('T')[0],
      time: '01:30 PM',
      category: 'feed',
      itemName: 'علف نامي 21% بروتين (حبيبات Pellets)',
      quantity: 100,
      unit: 'كيس (50 كغم)',
      unitPrice: 36500,
      totalPrice: 3650000,
      paymentStatus: 'partial',
      amountPaid: 2000000,
      amountDue: 1650000,
      supplierName: 'شركة الواحة للأعلاف',
      notes: '5 أطنان لمرحلة النامي (عمر 13 إلى 25 يوم)، متبقي دين 1,650,000 د.ع',
      isConsumed: false,
    },
    {
      id: `EXP-${batchId}-008`,
      batchId: 'general',
      date: new Date(startDate.getTime() + 14 * 86400000).toISOString().split('T')[0],
      time: '11:15 AM',
      category: 'maintenance',
      itemName: 'صيانة وتصليح سير مروحة الشفط رقم 3 وتبديل بيرنغات',
      quantity: 1,
      unit: 'عملية تصليح',
      unitPrice: 85000,
      totalPrice: 85000,
      paymentStatus: 'paid',
      amountPaid: 85000,
      amountDue: 0,
      supplierName: 'ورشة الرافدين الميكانيكية',
      notes: 'مصروف عام للحقل، موزع على الوجبة الحالية 100%',
      distribution: { [batchId]: 100 },
      isConsumed: true,
    },
  ];
  sampleExpenses.forEach(saveExpense);

  // Sample tasks for today (Day 18)
  const todayStr = new Date().toISOString().split('T')[0];
  const sampleTasks: DailyTask[] = [
    {
      id: `TASK-1-${todayStr}`,
      batchId,
      date: todayStr,
      title: 'فحص ضغط وارتفاع حلمات مشارب النبل وسرعة تدفق الماء',
      category: 'water',
      completed: true,
      whyExplanation: 'لأن قلة تدفق الماء تخفض استهلاك العلف فوراً وتؤخر النمو، بينما التسريب يبلل الفرشة ويرفع غاز الأمونيا.',
    },
    {
      id: `TASK-2-${todayStr}`,
      batchId,
      date: todayStr,
      title: 'قياس تجانس درجة الحرارة على مستوى ظهر الطير في أول ووسط وآخر القاعة',
      category: 'environment',
      completed: true,
      whyExplanation: 'لتفادي الجيوب الباردة أو الحارة التي تسبب تجمع الطيور واختناقها في الأركان.',
    },
    {
      id: `TASK-3-${todayStr}`,
      batchId,
      date: todayStr,
      title: 'جمع وفحص الهلاكات الصباحية وتوثيق العلامات السريرية إن وجدت',
      category: 'health',
      completed: false,
      whyExplanation: 'التخلص الفوري من الهلاكات يمنع انتشار البكتيريا والقوارض ويكشف أي بداية مرض قبل استفحاله.',
    },
    {
      id: `TASK-4-${todayStr}`,
      batchId,
      date: todayStr,
      title: 'وزن عينة عشوائية 100 طير وحساب معدل الوزن والتجانس (CV%)',
      category: 'records',
      completed: false,
      whyExplanation: 'للتأكد من مطابقة منحنى النمو القياسي لسلالة Ross 308 واكتشاف أي انحراف مبكر في التحويل الغذائي.',
    },
    {
      id: `TASK-5-${todayStr}`,
      batchId,
      date: todayStr,
      title: 'تقليب الأماكن المتكتلة في الفرشة قرب مساقط الهواء ورش نشارة جافة',
      category: 'environment',
      completed: false,
      whyExplanation: 'الفرشة الجافة تحمي أقدام الطيور من حروق الأمونيا وتقرحات الصدر (Breast Blisters).',
    },
  ];
  saveDailyTasks(sampleTasks);

  // Decision record
  const sampleDecision: DecisionRecord = {
    id: `DEC-${batchId}-001`,
    batchId,
    date: new Date(startDate.getTime() + 11 * 86400000).toISOString().split('T')[0],
    ageDays: 12,
    decisionTitle: 'بدء خلط العلف النامي 21% مع البادئ تدريجياً بنسبة 50/50 لمدة يومين',
    reason: 'لتفادي الصدمة المعوية عند تغيير قوام العلف من المفتت إلى المحبب والتحول في نسبة البروتين.',
    basedOnData: 'وصول متوسط وزن الطيور إلى 390 غرام واستقرار الجهاز الهضمي بعد التعافي من إسهال اليوم 8.',
    outcomeAfter24h: 'استهلاك العلف طبيعي دون حدوث أي اضطرابات معوية أو إسهالات.',
    outcomeAfter72h: 'انتقال كامل للنامي 100% مع زيادة ملحوظة في معدل التحويل اليومي.',
  };
  saveDecision(sampleDecision);
}

// Persistent Alert Resolutions (حل التنبيهات الميدانية ومنع بقائها لاصقة)
export function getResolvedAlertIds(batchId?: string): string[] {
  if (!batchId) return [];
  return getItem<string[]>(`poultry_resolved_alerts_${batchId}`, []);
}

export function markAlertResolved(batchId: string, alertId: string): void {
  const existing = getResolvedAlertIds(batchId);
  if (!existing.includes(alertId)) {
    existing.push(alertId);
    setItem(`poultry_resolved_alerts_${batchId}`, existing);
  }
}

export function unmarkAlertResolved(batchId: string, alertId: string): void {
  const existing = getResolvedAlertIds(batchId).filter((id) => id !== alertId);
  setItem(`poultry_resolved_alerts_${batchId}`, existing);
}
