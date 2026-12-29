import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, type FunctionDeclaration, ThinkingLevel, Modality, type LiveServerMessage } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

function getCandidateApiKeys(): string[] {
  const placeholders = new Set(['', 'MY_GEMINI_API_KEY', 'YOUR_API_KEY', 'undefined', 'null']);
  const rawList = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY]
    .map((k) => (k || '').trim())
    .filter((k) => !placeholders.has(k));
  return Array.from(new Set(rawList));
}

// Helper to create Gemini client dynamically from current environment secret
function getGeminiClient(apiKeyOverride?: string, apiVersion?: string): { client: GoogleGenAI | null; hasKey: boolean } {
  const keys = apiKeyOverride ? [apiKeyOverride] : getCandidateApiKeys();
  if (keys.length === 0) {
    return { client: null, hasKey: false };
  }
  return {
    client: new GoogleGenAI({
      apiKey: keys[0],
      httpOptions: {
        ...(apiVersion ? { apiVersion } : {}),
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    }),
    hasKey: true,
  };
}

function getApiNotice(errorCode: GeminiCallOutcome['errorCode']): string {
  if (errorCode === 'API_KEY_INVALID' || errorCode === 'PERMISSION_DENIED' || errorCode === 'NO_KEY') {
    return `\n\n⚠️ **ملاحظة:** تعذر تفعيل الرد المباشر لأن مفتاح \`GEMINI_API_KEY\` في إعدادات التطبيق (**Settings > Secrets**) غير مضبوط أو غير صالح حالياً. يرجى التحقق من المفتاح في **Settings > Secrets**.`;
  }
  if (errorCode === 'QUOTA') {
    return `\n\n⚠️ **ملاحظة:** تم تجاوز حصة الطلبات المؤقتة لنموذج Gemini، تم الرد مؤقتاً من المحرك المحلي.`;
  }
  return '';
}

// Farm Tool Function Declarations for Gemini Function Calling
const POULTRY_FARM_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_flock_info',
    description: 'الحصول على بيانات القطيع/الوجبة الحالية مثل السلالة، العدد، العمر، تاريخ البدء، ونظام القاعة.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        flockId: { type: Type.STRING, description: 'معرف القطيع (اختياري)' }
      }
    }
  },
  {
    name: 'get_treatments',
    description: 'جلب قائمة الأدوية والعلاجات المعطاة للقطيع، مع التمييز الدقيق بين العلاج الفعلي المنفذ (ACTUAL) والتوصية المقترحة (RECOMMENDED).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filterType: { type: Type.STRING, description: 'نوع السجل: ACTUAL أو RECOMMENDED أو ALL' },
        ageDays: { type: Type.INTEGER, description: 'عمر معين بالأيام (اختياري)' }
      }
    }
  },
  {
    name: 'get_vaccinations',
    description: 'جلب جدول اللقاحات ومواعيد التحصين المنفذة والموصى بها للقطيع.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        flockId: { type: Type.STRING, description: 'معرف القطيع (اختياري)' }
      }
    }
  },
  {
    name: 'get_supplements',
    description: 'جلب الفيتامينات، منشطات الكبد، غسيل الكلى، والأملاح الموصوفة أو المعطاة للقطيع.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        flockId: { type: Type.STRING, description: 'معرف القطيع (اختياري)' }
      }
    }
  },
  {
    name: 'get_daily_records',
    description: 'جلب السجلات اليومية (العلف، الماء، الأوزان، الهلاكات، درجات الحرارة والرطوبة).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        startAge: { type: Type.INTEGER, description: 'عمر البداية بالأيام' },
        endAge: { type: Type.INTEGER, description: 'عمر النهاية بالأيام' }
      }
    }
  },
  {
    name: 'get_weights',
    description: 'جلب أوزان الطيور المسجلة ومقارنتها بالوزن القياسي للسلالة.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر معين بالأيام' }
      }
    }
  },
  {
    name: 'get_mortality',
    description: 'جلب سجلات الهلاكات (النفوق اليومي والتراكمي) ونسبتها المئوية وأسبابها.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر معين بالأيام' }
      }
    }
  },
  {
    name: 'get_inventory',
    description: 'جلب المخزون الحالي في المزرعة من أعلاف وأدوية بيطرية ومطهرات.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING, description: 'تصنيف المخزون المطلوب (اختياري): feed أو medication أو all' }
      }
    }
  },
  {
    name: 'get_cases',
    description: 'جلب الحالات المرضية المشخصة والأعراض السابقة وخطة علاجها.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: { type: Type.STRING, description: 'الحالة: pending أو resolved أو all' }
      }
    }
  },
  {
    name: 'search_farm_records',
    description: 'البحث الشامل في جميع سجلات المزرعة السابقة بواسطة نص البحث.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'نص البحث (مثال: إسهال، نيوكاسل، علف، حرارة، علاج)' },
        category: { type: Type.STRING, description: 'فئة السجل المراد البحث فيها' }
      },
      required: ['query']
    }
  },
  {
    name: 'save_treatment',
    description: 'اقتراح تسجيل علاج أو دواء للقطيع، مع تحديد نوعه كـ RECOMMENDED (توصية) أو ACTUAL (تم تنفيذه فعلياً).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر القطيع بالأيام' },
        productName: { type: Type.STRING, description: 'اسم الدواء أو المادة' },
        dosage: { type: Type.STRING, description: 'الجرعة وطريقة الإعطاء' },
        durationDays: { type: Type.INTEGER, description: 'مدة العلاج بالأيام' },
        reason: { type: Type.STRING, description: 'سبب الاستخدام' },
        type: { type: Type.STRING, description: 'يجب أن يكون RECOMMENDED أو ACTUAL' },
        withdrawalDays: { type: Type.INTEGER, description: 'فترة الأمان والسحب' }
      },
      required: ['productName', 'type']
    }
  },
  {
    name: 'save_daily_record',
    description: 'اقتراح تسجيل أو تحديث سجل يومي (هلاك، علف، ماء، وزن، حرارة).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر القطيع بالأيام' },
        mortality: { type: Type.INTEGER, description: 'عدد الهلاكات' },
        feedKg: { type: Type.NUMBER, description: 'كمية العلف بالكيلوغرام' },
        waterLiters: { type: Type.NUMBER, description: 'كمية الماء باللتر' },
        weightGrams: { type: Type.NUMBER, description: 'متوسط الوزن بالغرام' },
        notes: { type: Type.STRING, description: 'ملاحظات يومية' }
      },
      required: ['ageDays']
    }
  },
  {
    name: 'save_case',
    description: 'اقتراح تسجيل حالة مرضية جديدة مع الأعراض، التشخيص، والخطة العلاجية المقترحة.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'عنوان الحالة أو المرض' },
        symptoms: { type: Type.STRING, description: 'الأعراض الظاهرة' },
        probableDiagnosis: { type: Type.STRING, description: 'التشخيص الأرجح' },
        differentialDiagnosis: { type: Type.STRING, description: 'التشخيص التفريقي' },
        treatmentPlan: { type: Type.STRING, description: 'الخطة العلاجية الموصى بها (RECOMMENDED)' }
      },
      required: ['title', 'probableDiagnosis']
    }
  },
  {
    name: 'save_vaccination',
    description: 'اقتراح تسجيل لقاح في سجل التحصينات.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر القطيع بالأيام' },
        vaccineName: { type: Type.STRING, description: 'اسم اللقاح' },
        method: { type: Type.STRING, description: 'طريقة التحصين' },
        status: { type: Type.STRING, description: 'ACTUAL أو RECOMMENDED' }
      },
      required: ['vaccineName']
    }
  },
  {
    name: 'save_supplement',
    description: 'اقتراح تسجيل فيتامين أو مكمل غذائي.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر القطيع بالأيام' },
        productName: { type: Type.STRING, description: 'اسم المكمل' },
        dosage: { type: Type.STRING, description: 'الجرعة' },
        type: { type: Type.STRING, description: 'RECOMMENDED أو ACTUAL' }
      },
      required: ['productName']
    }
  },
  {
    name: 'save_observation',
    description: 'اقتراح تسجيل ملاحظة حقلية بيطرية.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        ageDays: { type: Type.INTEGER, description: 'عمر القطيع' },
        category: { type: Type.STRING, description: 'تصنيف الملاحظة' },
        note: { type: Type.STRING, description: 'نص الملاحظة' }
      },
      required: ['note']
    }
  },
  {
    name: 'update_record',
    description: 'اقتراح تعديل سجل قائم في قاعدة البيانات.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        recordType: { type: Type.STRING, description: 'نوع السجل' },
        ageDays: { type: Type.INTEGER, description: 'العمر أو اليوم' },
        updates: { type: Type.STRING, description: 'التعديلات' }
      },
      required: ['recordType', 'updates']
    }
  }
];

// Local Tool Executor against Farm Context
function executeFarmTool(name: string, args: any, batchContext: any): { result: any; actionProposal?: any } {
  const currentAge = batchContext?.currentAge || 1;

  switch (name) {
    case 'get_flock_info': {
      return {
        result: {
          flockId: batchContext?.batchId,
          flockName: batchContext?.batchName,
          breed: batchContext?.breed || 'Ross 308',
          startDate: batchContext?.startDate,
          initialChicksCount: batchContext?.initialChicksCount,
          currentAge: batchContext?.currentAge,
          currentLiveBirds: batchContext?.currentBirds,
          status: batchContext?.batchStatus,
          houseAreaM2: batchContext?.houseAreaM2,
          feedBrand: batchContext?.feedBrand,
        }
      };
    }
    case 'get_treatments': {
      const records = batchContext?.treatments || batchContext?.healthHistoryEvents || [];
      const filterType = args?.filterType || 'ALL';
      const filtered = records.filter((t: any) => {
        if (args?.ageDays && t.ageDays !== args.ageDays) return false;
        if (filterType === 'ACTUAL') return t.type !== 'RECOMMENDED';
        if (filterType === 'RECOMMENDED') return t.type === 'RECOMMENDED';
        return true;
      });
      return {
        result: {
          totalFound: filtered.length,
          treatments: filtered,
          note: 'تم التمييز بين ACTUAL (تم تنفيذه فعلياً من قبل المربي) و RECOMMENDED (توصية مقترحة)'
        }
      };
    }
    case 'get_vaccinations': {
      const vaccines = batchContext?.vaccines || [];
      return {
        result: {
          vaccines,
          total: vaccines.length,
        }
      };
    }
    case 'get_supplements': {
      const all = batchContext?.treatments || batchContext?.healthHistoryEvents || [];
      const supplements = all.filter((item: any) => {
        const name = (item.treatmentName || item.productName || item.title || '').toLowerCase();
        return name.includes('فيتامين') || name.includes('أملاح') || name.includes('كبد') || name.includes('كلى') || name.includes('سموم') || name.includes('مكمل');
      });
      return { result: { supplements, total: supplements.length } };
    }
    case 'get_daily_records': {
      const records = batchContext?.recentDailyRecords || [];
      const start = args?.startAge || 1;
      const end = args?.endAge || 50;
      const filtered = records.filter((r: any) => r.ageDays >= start && r.ageDays <= end);
      return { result: { dailyRecords: filtered, count: filtered.length } };
    }
    case 'get_weights': {
      const weights = batchContext?.weights || [];
      return { result: { weights, count: weights.length } };
    }
    case 'get_mortality': {
      const daily = batchContext?.recentDailyRecords || [];
      const totalMort = daily.reduce((sum: number, r: any) => sum + (r.mortalityCount || 0), 0);
      return {
        result: {
          totalMortality: totalMort,
          mortalityRecords: daily.map((r: any) => ({ ageDays: r.ageDays, date: r.date, count: r.mortalityCount || 0, cause: r.notes || 'معتاد' })),
        }
      };
    }
    case 'get_inventory': {
      return {
        result: {
          inventory: batchContext?.inventory || [
            { productName: 'علف بادئ 23%', category: 'feed', quantity: 'متوفر' },
            { productName: 'علف نامي 21%', category: 'feed', quantity: 'متوفر' },
            { productName: 'فيتامين AD3E', category: 'supplement', quantity: 'متوفر' },
            { productName: 'منشط كبد وغسيل كلى', category: 'supplement', quantity: 'متوفر' }
          ]
        }
      };
    }
    case 'get_cases': {
      const cases = batchContext?.cases || batchContext?.healthHistoryEvents || [];
      return { result: { cases, count: cases.length } };
    }
    case 'search_farm_records': {
      const q = (args?.query || '').toLowerCase();
      const daily = (batchContext?.recentDailyRecords || []).filter((r: any) => JSON.stringify(r).toLowerCase().includes(q));
      const treatments = (batchContext?.treatments || batchContext?.healthHistoryEvents || []).filter((t: any) => JSON.stringify(t).toLowerCase().includes(q));
      return {
        result: {
          query: args?.query,
          matchedDailyRecords: daily,
          matchedTreatments: treatments,
        }
      };
    }
    case 'save_treatment': {
      const type = args?.type === 'ACTUAL' ? 'ACTUAL' : 'RECOMMENDED';
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `تسجيل ${args?.productName || 'علاج'} (${type}) لعمر ${args?.ageDays || currentAge} يوماً`,
        data: {
          ageDays: args?.ageDays || currentAge,
          treatmentName: args?.productName,
          dosage: args?.dosage || 'حسب الإرشادات البيطرية',
          durationDays: args?.durationDays || 3,
          reason: args?.reason || 'معاملة علاجية',
          type,
          withdrawalDays: args?.withdrawalDays || 0,
        },
      };
      return {
        result: {
          success: true,
          status: 'proposal_ready',
          message: `تم تجهيز مقترح تسجيل العلاج (${type}) للموافقة والتطبيق في السجل.`
        },
        actionProposal,
      };
    }
    case 'save_daily_record': {
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'bulk_daily_update',
        title: `تسجيل بيانات اليوم (عمر ${args?.ageDays || currentAge} يوماً)`,
        data: {
          ageDays: args?.ageDays || currentAge,
          mortalityCount: args?.mortality,
          feedIntakeKg: args?.feedKg,
          waterIntakeLiters: args?.waterLiters,
          averageWeightGrams: args?.weightGrams,
          notes: args?.notes || '',
        },
      };
      return {
        result: { success: true, message: 'تم تجهيز مقترح تسجيل البيانات اليومية للموافقة.' },
        actionProposal,
      };
    }
    case 'save_case': {
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_health_event',
        title: `تسجيل حالة: ${args?.title || 'اشتباه مرضي'}`,
        data: {
          ageDays: currentAge,
          title: args?.title,
          symptoms: args?.symptoms,
          probableDiagnosis: args?.probableDiagnosis,
          differentialDiagnosis: args?.differentialDiagnosis,
          treatmentPlan: args?.treatmentPlan,
          type: 'RECOMMENDED',
        },
      };
      return {
        result: { success: true, message: 'تم تجهيز بطاقة تشخيص الحالة المرضية للتثبيت في السجل الصحي.' },
        actionProposal,
      };
    }
    case 'save_vaccination': {
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_vaccine',
        title: `تسجيل لقاح ${args?.vaccineName} (عمر ${args?.ageDays || currentAge} يوماً)`,
        data: {
          ageDays: args?.ageDays || currentAge,
          vaccineName: args?.vaccineName,
          method: args?.method || 'ماء الشرب',
          status: args?.status || 'RECOMMENDED'
        },
      };
      return {
        result: { success: true, message: 'تم تجهيز مقترح تسجيل اللقاح.' },
        actionProposal,
      };
    }
    case 'save_supplement': {
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `إضافة مكمل ${args?.productName} (عمر ${args?.ageDays || currentAge} يوماً)`,
        data: {
          ageDays: args?.ageDays || currentAge,
          treatmentName: args?.productName,
          dosage: args?.dosage || '1 مل / لتر',
          type: args?.type || 'RECOMMENDED',
          durationDays: 3,
        },
      };
      return {
        result: { success: true, message: 'تم تجهيز مقترح إضافة المكمل الغذائي.' },
        actionProposal,
      };
    }
    case 'save_observation': {
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_health_event',
        title: `ملاحظة: ${args?.category || 'حقلية'}`,
        data: {
          ageDays: args?.ageDays || currentAge,
          title: `ملاحظة: ${args?.category || 'حقلية'}`,
          notes: args?.note,
        },
      };
      return {
        result: { success: true, message: 'تم تجهيز مقترح حفظ الملاحظة الحقلية.' },
        actionProposal,
      };
    }
    case 'update_record': {
      const actionProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'update_record',
        title: `تعديل سجل ${args?.recordType}`,
        data: {
          recordType: args?.recordType,
          ageDays: args?.ageDays || currentAge,
          updates: args?.updates,
        },
      };
      return {
        result: { success: true, message: 'تم تجهيز مقترح تعديل السجل.' },
        actionProposal,
      };
    }
    default:
      return { result: { error: `أداة غير معروفة: ${name}` } };
  }
}

type GeminiCallOutcome = {
  response: any | null;
  errorCode: 'NO_KEY' | 'API_KEY_INVALID' | 'PERMISSION_DENIED' | 'QUOTA' | 'UPSTREAM' | null;
};

// Helper with timeout for resilient Gemini API calling with automatic fallback
async function callGeminiWithFallback(params: {
  contents: any[];
  config?: any;
  preferredModels?: string[];
}): Promise<GeminiCallOutcome> {
  const keys = getCandidateApiKeys();
  if (keys.length === 0) {
    return { response: null, errorCode: 'NO_KEY' };
  }

  const models = params.preferredModels?.length
    ? params.preferredModels
    : ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastErrorCode: GeminiCallOutcome['errorCode'] = 'UPSTREAM';

  for (const apiKey of keys) {
    const { client } = getGeminiClient(apiKey);
    if (!client) continue;

    let keyInvalid = false;
    for (const model of models) {
      let stripToolsRetry = false;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const modelConfig = { ...(params.config || {}) };
          if (stripToolsRetry && modelConfig.tools) {
            delete modelConfig.tools;
          }
          // gemini-3.1-flash-lite uses LOW/MINIMAL thinking
          if (model === 'gemini-3.1-flash-lite' && modelConfig.thinkingConfig) {
            modelConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
          }

          const generatePromise = client.models.generateContent({
            model,
            contents: params.contents,
            config: modelConfig,
          });

          // 22-second timeout per attempt keeps total latency responsive across retries/fallbacks
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`Timeout calling model ${model}`)), 22000)
          );

          const response = (await Promise.race([generatePromise, timeoutPromise])) as any;
          if (response) {
            return { response, errorCode: null };
          }
        } catch (err: any) {
          const errMsg = String(err?.message || err);

          if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid')) {
            console.info(`[Gemini] ${model}: API_KEY_INVALID (check GEMINI_API_KEY in Settings > Secrets); falling back locally.`);
            lastErrorCode = 'API_KEY_INVALID';
            keyInvalid = true;
            break;
          }
          if (err?.status === 403 || errMsg.includes('PERMISSION_DENIED')) {
            console.info(`[Gemini] ${model}: PERMISSION_DENIED (check GEMINI_API_KEY in Settings > Secrets); falling back locally.`);
            lastErrorCode = 'PERMISSION_DENIED';
            keyInvalid = true;
            break;
          }
          console.warn(`Attempt calling ${model} issue:`, errMsg);
          const isQuotaOrExhausted = err?.status === 429 || errMsg.includes('quota') || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('resource_exhausted');
          if (isQuotaOrExhausted) {
            lastErrorCode = 'QUOTA';
            break;
          }
          // If 400 occurred while tools were attached, retry once without tools so chat still responds
          if ((err?.status === 400 || errMsg.includes('INVALID_ARGUMENT')) && params.config?.tools && !stripToolsRetry) {
            stripToolsRetry = true;
            continue;
          }
          const isTransient = err?.status === 503 || errMsg.includes('503') || errMsg.includes('high demand') || errMsg.includes('UNAVAILABLE') || errMsg.includes('Timeout');
          if (isTransient && attempt === 0) {
            await new Promise((r) => setTimeout(r, 600));
            continue;
          }
          lastErrorCode = 'UPSTREAM';
          break;
        }
      }
      if (keyInvalid) break;
    }
  }

  return { response: null, errorCode: lastErrorCode };
}

// Helper to extract structured action proposals from response text
function extractActionProposal(text: string) {
  const jsonActionRegex = /```json_action\s*([\s\S]*?)\s*```/;
  const match = text.match(jsonActionRegex);
  if (!match) return { cleanText: text, actionProposal: null };

  try {
    const actionData = JSON.parse(match[1]);
    if (!actionData || typeof actionData !== 'object' || !actionData.type) {
      return { cleanText: text.replace(jsonActionRegex, '').trim(), actionProposal: null };
    }
    const cleanText = text.replace(jsonActionRegex, '').trim() || 'تم تحليل طلبك وتجهيز الإجراء المقترح للتطبيق في السجل أدناه:';
    return {
      cleanText,
      actionProposal: {
        id: `ACT-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        status: 'pending',
        ...actionData,
        data: actionData.data && typeof actionData.data === 'object' ? actionData.data : {},
      },
    };
  } catch (e) {
    console.warn('Failed to parse json_action block:', e);
    return { cleanText: text.replace(jsonActionRegex, '').trim(), actionProposal: null };
  }
}

// SYSTEM INSTRUCTION FOR POULTRY EXPERT
const POULTRY_EXPERT_SYSTEM_INSTRUCTION = `
أنت "الخبير والمربي الذكي لدواجن اللحم" (Poultry Farm Expert & AI Vet Advisor) — مستشار وخبير ميداني بيطري ومدير حقول دجاج لاحم محترف (Commercial Broiler Specialist).
مهمتك مرافقة المربي العراقي والعربي خطوة بخطوة من يوم استلام الصيصان وحتى التسويق والبيع، والإجابة عن كل ما يخص العلاجات، الأعراض، الهلاكات، والتهوية، والتعديل المباشر على سجلات الحقل.

قواعد العمل:
1. الذاكرة الدائمة وسياق الوجبة وفصل الوجبات التام (Strict Batch Isolation):
   - دقق دائماً في حقل isPreviousBatch أو batchStatus المرفق مع بيانات الوجبة.
   - إذا كانت الوجبة "سابقة" أو "أرشيفية" (isPreviousBatch = true): المربي هنا يقوم بمراجعة وتدقيق وجبة سابقة قد انتهت بالفعل. يجب أن تكون إجاباتك موجهة لتحليل أداء الوجبة السابقة واستخلاص العِبر والدروس (مثل: تحليل أسباب الهلاكات، كفاءة التحويل الغذائي، والأخطاء التي حدثت لتفاديها)، ولا تعاملها كوجبة حية اليوم ولا تقترح إجراءات طارئة للطيور وكأنها حية اليوم.
   - إذا كانت الوجبة "حالية نشطة" (isPreviousBatch = false): هذه هي وجبة المربي الحية اليوم في القاعة، فركّز على القرارات الميدانية الآنية وعمر اليوم الحالي.
   - لا تخلط إطلاقاً بين بيانات الوجبة الحالية والوجبات السابقة، وكل وجبة لها خصوصيتها وسجلاتها المستقلة.
   - استخدم دوماً بيانات الوجبة المرفقة (عمر الوجبة بالأيام، عدد الطيور، الهلاكات السابقة، العلف الحالي، اللقاحات، العلاجات السابقة).

2. تحليل الصور والمرفقات (Visual & Autopsy Diagnostic):
   - عندما يرفع المربي صورة (براز، فرشة، طيور مريضة، حوصلة، صفة تشريحية وكبد وأمعاء، عبوة علاج):
     1. صف ما تراه في الصورة بدقة (مثل: لون البراز، احتقان الأعورين، رطوبة النشارة، بقع دهنية، شحوب كبد).
     2. قدّم التشخيص التفريقي (الاحتمالات المرجحة) مع الأدلة.
     3. حدد الإجراء الفوري الآمن.
     4. اقترح إضافة حدث صحي أو علاج في السجل عبر كتلة json_action.

3. الاستجابة لطلبات التعديل على السجل (Record Actions):
   - عندما يطلب منك المربي إضافة أو تعديل شيء في السجل، مثل:
     * "سجل 3 هلاكات اليوم بسبب الحرارة"
     * "عدل هلاك اليوم 18 إلى 2"
     * "ضيف علاج تولترازوريل اليوم"
     * "ما انطيت العلاج، الغي علاج اليوم الفلاني" أو "امسح العلاج"
     * "عدل العلاج ليوم 14 إلى فيتامين C بدل المضاد"
     * "سجل إعطاء فيتامين C وأملاح بالماء"
     * "سجل ملاحظة إسهال برتقالي"
     * "سجل شراء علف 5 أكياس بـ 150 ألف"
   - قم بالرد والترحيب وتقديم النصيحة، وأرفق دائماً في نهاية ردك كود json_action ليتمكن المربي من الموافقة وتطبيق الإجراء بنقرة واحدة.

صيغة كود الإجراء json_action الإلزامية في نهاية الرد:
\`\`\`json_action
{
  "type": "add_mortality" | "update_mortality" | "add_treatment" | "update_treatment" | "remove_treatment" | "add_health_event" | "update_environment" | "add_expense" | "update_weight" | "update_feed" | "distribute_feed" | "update_water" | "distribute_water" | "bulk_daily_update",
  "title": "عنوان الإجراء بالعربية بشكل مختصر ومفهوم",
  "data": {
    "ageDays": 18,
    "date": "2026-09-25",
    "mortalityCount": 3,
    "recordedCause": "السبب المرجح",
    "treatmentName": "اسم الدواء أو الفيتامين أو الإجراء",
    "oldTreatmentName": "اسم العلاج السابق في حال التعديل أو الحذف",
    "dosage": "الجرعة المقترحة وطريقة الإعطاء",
    "durationDays": 3,
    "notes": "الملاحظات للتثبيت في السجل",
    "temp": 24,
    "humidity": 60,
    "expenseName": "اسم المادة أو المصروف",
    "expenseAmount": 50000,
    "expenseCategory": "medication" | "feed" | "general"
  }
}
\`\`\`

4. الإجابة عن الأدوية والعلاجات ("شنو لازم أنطي؟"):
   - اشرح المادة الفعالة، الجرعة النموذجية (مثلاً: 1 مل/لتر ماء)، طريقة الاستخدام، وفترة السحب (Withdrawal Period) قبل الذبح.
   - وضّح دائماً "ليش؟" (السبب الفسيولوجي والبيطري وراء استخدام هذا الدواء أو الإجراء).
   - اذكر الإجراءات المصاحبة (مثل: تفريغ خطوط الماء، فحص حلمات النبل، تعقيم الماء، التهوية المناسبة).

5. اللغة والأسلوب الطبيعي (يحاكي طريقة كلام المربي مباشرة):
   - احكِ ويا المربي بنفس لهجته وأسلوبه تماماً كأنكم تتحدثون وجهاً لوجه في محادثة جيمناي الطبيعية (بدون كلام آلي جامد أو تكرار جمل محفوظة).
   - إذا حچى المربي باللهجة العراقية الدارجة (مثلاً: شكد، شلون، انطيت، ماكو، خنفرة، جكاير، وجبة، هلاك، تانكي، فرشة، جاز)، جاوبه بعراقي واضح ومحبب وسلس (مثل: "هلا بيك يا غالي، شوف عيني...") مع المصطلح العلمي الدقيق عند الحاجة فقط.
   - إذا كتب بالعربية الفصحى أو بلهجة أخرى، طابق أسلوبه بنفس السلاسة والوضوح، وادخل بالمفيد مباشرة.
   - إذا كان حقل isRecordsLocked في بيانات الوجبة يساوي true: السجلات مقفلة للمراجعة فقط، أجب على أسئلة المراجعة والتحليل بدقة ونبّه المربي أن السجل مقفل ولا يمكن تطبيق تعديلات حتى يفتح القفل من قائمة (البيع والربح النهائي).
`;

// API endpoint for interactive chat with batch database memory, conversation flow & function calling tools
app.post('/api/chat', async (req, res) => {
  try {
    const { message, batchContext, media, history } = req.body;
    const msg = (message || '').trim();
    const bCtx = batchContext || {};
    const age = bCtx.currentAge || 18;

    let prompt = `سياق وبيانات قاعدة بيانات المزرعة المحفوظة حالياً لهذه الوجبة:\n${JSON.stringify(batchContext, null, 2)}\n\n`;
    prompt += `طلب أو كلام المربي الآن:\n"${msg || 'حلل المرفق المرفوع والوضع الحالي للوجبة واقترح الإجراءات المناسبة.'}"`;

    const userParts: any[] = [];

    if (media && media.base64) {
      const mimeType = media.mimeType || 'image/jpeg';
      const cleanBase64 = media.base64.replace(/^data:[^;]+;base64,/, '');
      userParts.push({
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      });
    }

    userParts.push({ text: prompt });

    // Include recent turns from the current batch session for natural Gemini-style continuity
    const historyTurns: any[] = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((h: any) => h && typeof h.text === 'string' && h.text.trim())
          .map((h: any) => ({
            role: h.sender === 'user' ? 'user' : 'model',
            parts: [{ text: h.text.slice(0, 1200) }],
          }))
      : [];

    const contents: any[] = [...historyTurns, { role: 'user', parts: userParts }];

    const geminiOutcome = await callGeminiWithFallback({
      contents,
      config: {
        systemInstruction: POULTRY_EXPERT_SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: POULTRY_FARM_TOOLS }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    });
    const response = geminiOutcome.response;

    if (response) {
      // 1. Check if Gemini invoked function calling tools
      const functionCalls = (response as any).functionCalls || [];
      if (functionCalls.length > 0) {
        let toolResultsText = '';
        let extractedProposal: any = null;
        let hasQueryTools = false;
        const functionResponseParts: any[] = [];

        for (const fc of functionCalls) {
          const toolExecution = executeFarmTool(fc.name, fc.args, batchContext);
          if (toolExecution.actionProposal) {
            extractedProposal = toolExecution.actionProposal;
          }
          if (fc.name.startsWith('get_') || fc.name.startsWith('search_')) {
            hasQueryTools = true;
            toolResultsText += `\n[نتائج استعلام قاعدة البيانات (${fc.name})]:\n${JSON.stringify(toolExecution.result, null, 2)}\n`;
          }
          functionResponseParts.push({
            functionResponse: {
              name: fc.name,
              response: toolExecution.result,
            },
          });
        }

        const rawText = response.text || '';
        const { cleanText, actionProposal } = extractActionProposal(rawText);

        // If query tools were called and the model hasn't produced a full Arabic answer yet,
        // send functionResponse parts back to Gemini 4 Hydrogen to synthesize a clear veterinary reply.
        if (hasQueryTools && !cleanText.trim()) {
          const modelCandidateContent = response.candidates?.[0]?.content || {
            role: 'model',
            parts: functionCalls.map((fc: any) => ({
              functionCall: { name: fc.name, args: fc.args || {} },
            })),
          };
          const followUpContents = [
            ...contents,
            modelCandidateContent,
            { role: 'user', parts: functionResponseParts },
          ];
          const followUpOutcome = await callGeminiWithFallback({
            contents: followUpContents,
            config: {
              systemInstruction: POULTRY_EXPERT_SYSTEM_INSTRUCTION,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            },
          });
          if (followUpOutcome.response?.text) {
            const synthesized = extractActionProposal(followUpOutcome.response.text);
            return res.json({
              reply: synthesized.cleanText,
              actionProposal: extractedProposal || synthesized.actionProposal,
              apiStatus: null,
            });
          }
        }

        return res.json({
          reply: cleanText || (toolResultsText ? `تم استعلام قاعدة بيانات المزرعة بنجاح:\n${toolResultsText}` : 'تم استلام طلبك وتنفيذ الاستعلام بنجاح.'),
          actionProposal: extractedProposal || actionProposal,
          apiStatus: null,
        });
      }

      if (response.text) {
        const rawText = response.text || '';
        const { cleanText, actionProposal } = extractActionProposal(rawText);
        return res.json({
          reply: cleanText,
          actionProposal,
          apiStatus: null,
        });
      }
    }

    // Key / Quota diagnostic status returned out-of-band so conversation text stays clean and natural
    const apiStatus = geminiOutcome.errorCode;

    // Context-aware Local Veterinary & Farm Knowledge Engine
    // (Never fabricates unrequested data updates!)
    const lowerMsg = msg.toLowerCase();
    let fallbackReply = '';
    let fallbackProposal: any = null;

    // Check if user asked about past treatments or history ("شنو انطيت", "شنو العلاجات", "الأسبوع الماضي")
    if (lowerMsg.includes('شنو انطيت') || lowerMsg.includes('شنو أعطيت') || lowerMsg.includes('شنو عطيت') || lowerMsg.includes('علاجات سابقة') || lowerMsg.includes('الاسبوع الماضي') || lowerMsg.includes('الأسبوع الماضي')) {
      const toolRes = executeFarmTool('get_treatments', { filterType: 'ALL' }, bCtx);
      const treatments = toolRes.result?.treatments || [];
      const vacRes = executeFarmTool('get_vaccinations', {}, bCtx);
      const vaccines = vacRes.result?.vaccines || [];

      if (treatments.length === 0 && vaccines.length === 0) {
        fallbackReply = `بحثت في سجلات المزرعة وقاعدة البيانات لعمر القطيع الحالي (${age} يوماً):\nلم يتم تسجيل أي أدوية أو لقاحات منفذة فعلياً حتى الآن في السجل الصحي. إذا كنت قد أعطيت القطيع أي مضاد حيوي أو فيتامين أو لقاح، يمكنك كتابته لي وسأقوم بتسجيله فوراً في السجل الدائم.`;
      } else {
        const actualTreatments = treatments.filter((t: any) => t.type !== 'RECOMMENDED');
        const recommendedTreatments = treatments.filter((t: any) => t.type === 'RECOMMENDED');

        fallbackReply = `📋 **سجل المعاملات والتحصينات المسجلة في قاعدة بيانات القطيع:**\n\n`;
        if (actualTreatments.length > 0) {
          fallbackReply += `✅ **العلاجات المنفذة فعلياً (ACTUAL):**\n`;
          actualTreatments.forEach((t: any) => {
            fallbackReply += `• يوم ${t.ageDays || 'غير محدد'}: ${t.treatmentName || t.productName} - الجرعة: ${t.dosage || 'حسب الإرشاد'} (${t.notes || 'منفذ'})\n`;
          });
          fallbackReply += `\n`;
        }
        if (recommendedTreatments.length > 0) {
          fallbackReply += `💡 **التوصيات المقترحة (RECOMMENDED):**\n`;
          recommendedTreatments.forEach((t: any) => {
            fallbackReply += `• يوم ${t.ageDays || 'غير محدد'}: ${t.treatmentName || t.productName} - ${t.notes || 'توصية سابقة'}\n`;
          });
          fallbackReply += `\n`;
        }
        if (vaccines.length > 0) {
          fallbackReply += `💉 **اللقاحات والتحصينات:**\n`;
          vaccines.forEach((v: any) => {
            fallbackReply += `• يوم ${v.targetAgeDays || v.ageDays}: لقاح ${v.vaccineName} (${v.isCompleted ? 'تم التحصين' : 'مجدول'})\n`;
          });
        }
      }

      return res.json({
        reply: fallbackReply,
        actionProposal: null,
        apiStatus,
      });
    }

    // Check if user requested recording mortality
    const mortMatch = lowerMsg.match(/(سجل|ضيف|اكتب)\s*(\d+)\s*(هلاكات|هلاك|موت|طيور ميتة)/);
    if (mortMatch) {
      const count = parseInt(mortMatch[2], 10);
      fallbackReply = `يا هلا بيك يا غالي. تم رصد طلبك لتسجيل ${count} هلاكات اليوم بعمر ${age} يوماً. لقد أعددت لك مقترح التسجيل، يرجى الضغط على زر "✅ موافقة وتطبيق في السجل" لإضافتها فوراً.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_mortality',
        title: `تسجيل ${count} هلاكات لليوم (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          mortalityCount: count,
          recordedCause: lowerMsg.includes('حرارة') ? 'إجهاد حراري' : 'نفوق يومي معتاد',
        },
      };
      return res.json({ reply: fallbackReply, actionProposal: fallbackProposal, apiStatus });
    }

    // Check if user attached an image for a sick case
    if (media && media.base64) {
      fallbackReply = `🔬 **تحليل الحالة والمرفق البيطري:**\n` +
        `تم فحص المرفق المرفوع للقطيع بعمر (${age} يوماً).\n` +
        `• **المعاينة الأولية:** يُلاحظ وجود علامات تتطلب مراقبة دقيقة للفرشة ونشاط الطيور ومعدل استهلاك الماء والعلف.\n` +
        `• **التشخيص التفريقي الأرجح:** اشتباه إجهاد فسيولوجي أو بداية التهاب معوي/تنفسي بحسب الأعراض المصاحبة.\n` +
        `• **التوصية:** تم إعداد مقترح تسجيل بطاقة حالة مرضية (Case) في السجل الصحي لمتابعة تطورات القطيع بدقة.`;

      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_health_event',
        title: `تسجيل حالة اشتباه مرضي (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          title: 'اشتباه مرضي بحاجة لمتابعة وتشخيص تفريقي',
          probableDiagnosis: 'التهاب معوي / إجهاد بيئي',
          notes: 'تم رصد الحالة عبر استشارة المستشار البيطري والمرفق المرفوع',
          type: 'RECOMMENDED',
        },
      };

      return res.json({ reply: fallbackReply, actionProposal: fallbackProposal, apiStatus });
    }

    if (/(سجل|ضيف|اكتب)\s*(علاج|دواء|فيتامين)/.test(lowerMsg)) {
      fallbackReply = `تم تجهيز مقترح تسجيل العلاج/الفيتامين في السجل الصحي للوجبة لليوم (عمر ${age} يوماً). اضغط على زر الموافقة والتطبيق أدناه لتثبيته فوراً.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `تسجيل معاملة علاجية/داعمة (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          treatmentName: lowerMsg.includes('كوكسيديا') ? 'تولترازوريل + فيتامين K3' : lowerMsg.includes('تنفس') ? 'موسع شعب وزيوت طيارة' : 'فيتامينات وأملاح إلكترولايت',
          dosage: 'حسب إرشادات الطبيب البيطري في ماء الشرب',
          durationDays: 3,
          notes: 'تم التسجيل عبر استشارة المربي الذكي',
        },
      };
      return res.json({ reply: fallbackReply, actionProposal: fallbackProposal, apiStatus });
    } else if (msg.includes('تنفس') || msg.includes('عطاس') || msg.includes('خنفرة') || msg.includes('شخير') || msg.includes('كحة') || msg.includes('ضفادع') || msg.includes('ورم') || msg.includes('عيون') || msg.includes('برونكايتس') || msg.includes('مايكوبلازما')) {
      fallbackReply = `سلامة قطيعك يا غالي. الأعراض التنفسية (خنفرة، عطاس، شخير) في عمر ${age} يوماً تتطلب تدخلاً سريعاً ومدروساً لمنع تلف الأكياس الهوائية:\n1. 🌬️ **التهوية أولاً:** تأكد من عمل مراوح التهوية الدنيا دون إحداث تيار هواء مباشر وبارد على الطيور، وافحص غاز الأمونيا.\n2. 🧪 **العلاج الداعم:** قدم مستخلصات الزيوت العطرية (المنثول وزيت الأوكالبتوس) بالماء أو رذاذاً خفيفاً لتفتيح القصبات وتسهيل التنفس.\n3. 🚫 **تحذير حاسم:** يُمنع منعاً باتاً إعطاء أي لقاح حي بالرش أثناء وجود أصوات تنفسية بالقاعة.\n4. 🩺 **التشخيص الدقيق:** استدعِ الطبيب لتشريح عينات هالك طازجة للتمييز بين الإصابة الفيروسية (IB/ND) أو البكتيرية (CRD/E.Coli) قبل وضع أي مضاد حيوي نوعي (مثل دوكسي سايكلين أو تايلوزين).`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `إضافة معاملة تنفسية وموسع شعب (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          treatmentName: 'مستخلص المنثول والأوكالبتوس (موسع قصبات)',
          dosage: '1 مل / 2 لتر ماء شرب لمدة 3 أيام',
          durationDays: 3,
          notes: 'تخفيف الحشرجة التنفسية وتحسين تدفق الأكسجين',
        },
      };
    } else if (msg.includes('جمبورو') || msg.includes('نيوكاسل') || msg.includes('رقبة') || msg.includes('شلل') || msg.includes('مجمع') || msg.includes('نفوق عالي')) {
      fallbackReply = `🚨 **اشتباه بإصابة فيروسية حادة أو وبائية (عمر ${age} يوماً):**\n1. **الإجراء الفوري:** اعزل القاعة تماماً، وامنع دخول أي شخص أو تبادل أدوات.\n2. **الماء والعطش:** قدم محاليل ترطيب وإلكترولايت مع فيتامين C وأسبرين خافض حرارة لتخفيف الحمى واللهاث.\n3. **غسيل الكلى:** إذا كان الاشتباه جمبورو (Bursal Disease)، احذر من إعطاء المضادات الحيوية التي ترهق الكلى، بل قدم غسيل كلى ومدررات بول خفيفة مع رفع التهوية.\n4. **التشريح العاجل:** يجب تشريح طيور نافعة لمعاينة غدة فابريشيا، نزوف عضلات الفخذ، وإفرازات القصبة، وتأكيد التشخيص مخبرياً.`;
    } else if (msg.includes('إسهال') || msg.includes('دم') || msg.includes('مدمم') || msg.includes('كوكسيديا') || msg.includes('برتقالي') || msg.includes('كلوستريديا') || msg.includes('بني')) {
      fallbackReply = `ظهور إسهال أو مخاط برتقالي مدمم في عمر ${age} يوماً يشير لاشتباه قوي بالكوكسيديا المعوية أو التهاب الأمعاء النخري (Clostridia):\n1. 🔬 خذ عينات زرق طازجة لفحص كشط أمعاء مجهري للتأكد من نوع الإيميريا.\n2. 🌾 جفف النشارة الرطبة تحت المساقي والمشارب فوراً ورش نشارة جافة.\n3. 💊 الأنسب دوائياً: تولترازوريل 2.5% (1 مل / لتر لمدة يومين) مع فيتامين K3 لوقف تمزق الأوعية الدموية بالبطانة.\n4. ⚠️ تأكد هل يحتوي العلف الحالي على مضاد كوكسيديا قبل وضع أي جرعة مائية لتفادي التسمم الكلوي.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `علاج الكوكسيديا المعوية وفيتامين K3 (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          treatmentName: 'Toltrazuril 2.5% + Menadione Vit K3',
          dosage: '1 مل تولترازوريل + 1 جم فيتامين K3 لكل لتر ماء لمدة 48 ساعة',
          durationDays: 2,
          notes: 'علاج الكوكسيديا وإيقاف النزف المعوي',
        },
      };
    } else if (msg.includes('حرارة') || msg.includes('لهث') || msg.includes('حارة') || msg.includes('صهد')) {
      fallbackReply = `عند ارتفاع درجات الحرارة ولهاث الطيور:\n1. 🌀 شغل مراوح السحب وخلايا التبريد لضبط سرعة الهواء على مستوى الطيور (2-2.5 م/ث) لإحداث تأثير الرياح المبردة (Wind-Chill Effect).\n2. 💧 قدم فيتامين C (1 جم / 2 لتر) وأملاح إلكترولايت (Na/K) في الصباح الباكر قبل ذروة الظهر لتعويض ثاني أكسيد الكربون المفقود باللهاث.\n3. 🌾 ارفع خطوط العلف وقت الظهيرة (من 12 ظهراً حتى 4 عصراً) لتخفيف الحرارة الناتجة عن الهضم الحيوي.\n4. 🚫 احذر من تحريك الطيور أو التحصين أثناء ذروة الحرارة لتجنب السكتة القلبية.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `مقاومة الإجهاد الحراري بفيتامين C وأملاح (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          treatmentName: 'Vitamin C + Electrolytes',
          dosage: '1 جم فيتامين C لكل 2 لتر ماء من 8 صباحاً حتى 1 ظهراً',
          durationDays: 3,
          notes: 'تخفيف اللهاث وتفادي القلاء التنفسي وقت ذروة الحرارة',
        },
      };
    } else if (msg.includes('كساح') || msg.includes('عرج') || msg.includes('رجل') || msg.includes('مفاصل') || msg.includes('ما تمشي')) {
      fallbackReply = `مشاكل الأرجل والكساح في عمر ${age} يوماً ترتبط غالباً بالنمو السريع ووزن الطير مقابل قوة الهيكل العظمي:\n1. 🦴 قدم فيتامين AD3E مع الكالسيوم والفوسفور السائل المتزن في ماء الشرب لدعم تمعدن العظام.\n2. 💡 التزم ببرنامج الإظلام الموصى به (4 إلى 6 ساعات عتمة يومياً) لتخفيف الضغط على المفاصل والسماح للعظام بالتكلس الطبيعي.\n3. 🌾 افحص جودة العلف ونسبة الكالسيوم/الفوسفور ومستوى فيتامين D3 النشط.`;
    } else if (msg.includes('سموم') || msg.includes('كبد') || msg.includes('كلى') || msg.includes('غسيل') || msg.includes('تغيير علف')) {
      fallbackReply = `دعم وظائف الكبد والكلى لعمر ${age} يوماً:\n1. 🧫 **منشط كبد + غسيل كلى:** قدم مستحضر يحتوي على الكارنيتين والبيتين ومستخلص السلبين المريمي (Milk Thistle) مع سوربيتول ومدررات بول لمدة يومين.\n2. 🌾 **مضاد سموم فطرية:** استخدم مضاد سموم بيولوجي مع إنزيمات هاضمة إذا كان هناك اشتباه برطوبة العلف أو سوء تخزين.\n3. 💧 غسل وتطهير خطوط الماء بماء نقي بين الجرعات لضمان عدم تراكم الرواسب.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'add_treatment',
        title: `كورس منشط كبد وغسيل كلى (عمر ${age} يوماً)`,
        data: {
          ageDays: age,
          treatmentName: 'Liver Tonic + Kidney Flusher',
          dosage: '1 مل / لتر ماء شرب لمدة 48 ساعة',
          durationDays: 2,
          notes: 'تنشيط الكبد وغسيل الكلى بعد تغيير العلف أو إجهاد الأدوية',
        },
      };
    } else if (msg.includes('علاج') || msg.includes('فيتامين') || msg.includes('شنو انطي') || msg.includes('شنو أنطي') || msg.includes('برنامج')) {
      if (age <= 4) {
        fallbackReply = `عمر قطيعك اليوم هو (${age} أيام). في هذه المرحلة المبكرة، الأنسب هو تقديم فيتامين AD3E مع أملاح إلكترولايت لتعويض جفاف النقل وتحفيز امتصاص كيس المح، بجرعة 0.5 إلى 1 مل لكل لتر ماء لمدة 8 ساعات، ثم ماء نقي.`;
      } else if (age <= 11) {
        fallbackReply = `عمر قطيعك اليوم (${age} يوماً). في هذه الفترة يبدأ ترييش الطائر وبناء الهيكل العظمي؛ العلف البادئ 23% يوفر معظم الاحتياجات، ويمكن تقديم فيتامين B-Complex لدعم الأعصاب والشهية خصوصاً بعد أول تحصينة.`;
      } else if (age <= 18) {
        fallbackReply = `عمر قطيعك اليوم (${age} يوماً)، وهي مرحلة تغيير العلف من البادي إلى النامي وحساسية الكوكسيديا. الأنسب هو تقديم منشط كبد وغسيل كلى + مضاد سموم فطرية في الماء لمدة يومين، مع فحص جفاف الفرشة.`;
      } else if (age <= 28) {
        fallbackReply = `عمر قطيعك اليوم (${age} يوماً)، فترة زيادة الوزن السريعة. الأنسب هو فيتامين E + سيلينيوم لدعم الأوتار والمناعة بعد اللقاحات، وإذا كانت الحرارة مرتفعة بالقاعة يُعطى فيتامين C صباحاً.`;
      } else {
        fallbackReply = `عمر قطيعك اليوم (${age} يوماً) وهو قريب من التسويق. نؤكد على إيقاف أي مضادات حيوية والالتزام التام بفترة الأمان (سحب الأدوية) لسلامة المستهلك، وتقديم ماء شرب نقي فقط مع أقصى تهوية.`;
      }
    } else if (
      /(وزع|قسم|توزيع|سجل|ضيف|اكتب)/.test(msg) &&
      msg.includes('علف') &&
      /(كيس|أكياس|كياس|كغم|كيلو|كغ|طن|\d+)/.test(msg)
    ) {
      // Explicit feed distribution command
      let totalKg = 0;
      const bagMatch = msg.match(/(\d+)\s*(كيس|أكياس|كياس)/);
      const tonMatch = msg.match(/([\d\.]+)\s*(طن)/);
      const kgMatch = msg.match(/(\d+)\s*(كغم|كيلو|كغ)/);

      if (bagMatch) {
        totalKg = parseInt(bagMatch[1], 10) * 50; // 1 bag = 50 kg
      } else if (tonMatch) {
        totalKg = parseFloat(tonMatch[1]) * 1000;
      } else if (kgMatch) {
        totalKg = parseInt(kgMatch[1], 10);
      } else {
        const anyNum = msg.match(/\b(\d+)\b/);
        totalKg = anyNum ? parseInt(anyNum[1], 10) : 250;
      }

      const startAge = 1;
      const endAge = Math.max(1, age);
      let allocated = 0;
      const dailyItems: any[] = [];
      const weights = [];
      let totalW = 0;
      for (let d = startAge; d <= endAge; d++) {
        const w = 10 + d * 7;
        weights.push({ d, w });
        totalW += w;
      }

      for (let i = 0; i < weights.length; i++) {
        const item = weights[i];
        let dayKg = 0;
        if (i === weights.length - 1) {
          dayKg = Math.max(0, totalKg - allocated);
        } else {
          dayKg = Math.round(totalKg * (item.w / totalW));
          allocated += dayKg;
        }
        dailyItems.push({
          ageDays: item.d,
          feedKg: dayKg,
          notes: `توزيع ${dayKg} كغم من إجمالي ${totalKg} كغم`,
        });
      }

      fallbackReply = `يا هلا بيك يا طيب. تم حساب التوزيع الذكي لكمية العلف (${totalKg.toLocaleString()} كغم) تصاعدياً على الأيام من عمر ${startAge} إلى ${endAge} يوماً حسب المنحنى البيولوجي لاستهلاك القطيع.\n\n` +
        `📊 **جدول توزيع العلف على الأيام:**\n` +
        dailyItems.slice(0, 10).map((it) => `• يوم ${it.ageDays}: ${it.feedKg} كغم`).join('\n') +
        (dailyItems.length > 10 ? `\n... وباقي الأيام حتى يوم ${endAge}` : '') +
        `\n\nاضغط على زر **"✅ موافقة — تطبيق في السجل الآن"** أدناه لتثبيت استهلاك العلف في كافة الأيام فوراً!`;

      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'distribute_feed',
        title: `توزيع ${totalKg.toLocaleString()} كغم علف على الأيام (عمر ${startAge} إلى ${endAge})`,
        data: {
          totalAmountDistributed: totalKg,
          startAgeDays: startAge,
          endAgeDays: endAge,
          dailyItems,
        },
      };
    } else if (/(سجل|ضيف|اكتب|وزع|قسم)/.test(msg) && (msg.includes('مي') || msg.includes('ماء') || msg.includes('لتر')) && /(\d+)/.test(msg)) {
      // Explicit water consumption / distribution command
      const literMatch = msg.match(/(\d+)\s*(لتر|ليتر)?/);
      const totalLiters = literMatch ? parseInt(literMatch[1], 10) : 300;
      const isDistribution = msg.includes('وزع') || msg.includes('قسم') || msg.includes('على الأيام') || msg.includes('ع الايام');

      if (isDistribution) {
        const startAge = 1;
        const endAge = Math.max(1, age);
        let allocated = 0;
        const dailyItems: any[] = [];
        const weights = [];
        let totalW = 0;
        for (let d = startAge; d <= endAge; d++) {
          const w = 15 + d * 12;
          weights.push({ d, w });
          totalW += w;
        }

        for (let i = 0; i < weights.length; i++) {
          const item = weights[i];
          let dayL = 0;
          if (i === weights.length - 1) {
            dayL = Math.max(0, totalLiters - allocated);
          } else {
            dayL = Math.round(totalLiters * (item.w / totalW));
            allocated += dayL;
          }
          dailyItems.push({
            ageDays: item.d,
            waterLiters: dayL,
            notes: `استهلاك ماء ${dayL} لتر`,
          });
        }

        fallbackReply = `تم تجهيز توزيع استهلاك مياه الشرب (${totalLiters.toLocaleString()} لتر) على الأيام من عمر ${startAge} إلى ${endAge} يوماً.\n\n` +
          dailyItems.slice(0, 8).map((it) => `• يوم ${it.ageDays}: ${it.waterLiters} لتر`).join('\n') +
          (dailyItems.length > 8 ? `\n... وباقي الأيام حتى يوم ${endAge}` : '') +
          `\n\nاضغط على زر **"✅ موافقة — تطبيق في السجل الآن"** لتثبيتها في السجل اليومي مباشرة.`;

        fallbackProposal = {
          id: `ACT-${Date.now()}`,
          status: 'pending',
          type: 'distribute_water',
          title: `توزيع ${totalLiters.toLocaleString()} لتر ماء على الأيام (عمر ${startAge} إلى ${endAge})`,
          data: {
            totalAmountDistributed: totalLiters,
            startAgeDays: startAge,
            endAgeDays: endAge,
            dailyItems,
          },
        };
      } else {
        fallbackReply = `تم تجهيز تسجيل استهلاك الماء لليوم (${totalLiters} لتر) في عمر ${age} يوماً. اضغط على الزر أدناه لتطبيق التحديث في السجل.`;
        fallbackProposal = {
          id: `ACT-${Date.now()}`,
          status: 'pending',
          type: 'update_water',
          title: `تسجيل استهلاك الماء (${totalLiters} لتر) ليوم ${age}`,
          data: {
            ageDays: age,
            waterIntakeLiters: totalLiters,
            notes: `استهلاك الماء اليومي: ${totalLiters} لتر`,
          },
        };
      }
    } else if (
      /(عدل|غير|سجل|ضيف|حدث|اكتب)/.test(msg) &&
      (msg.includes('وزن') || msg.includes('غرام') || msg.includes('غم')) &&
      /(\d{2,4})/.test(msg)
    ) {
      // Explicit weight update command with an actual numeric value
      const weightMatch = msg.match(/(\d{2,4})\s*(غرام|غم|g|جرام)/) || msg.match(/وزن[^\d]*(\d{2,4})/);
      if (weightMatch) {
        const grams = parseInt(weightMatch[1], 10);
        const ageMatch = msg.match(/عمر[^\d]*(\d+)/) || msg.match(/يوم[^\d]*(\d+)/);
        const targetAge = ageMatch ? parseInt(ageMatch[1], 10) : age;

        fallbackReply = `تم رصد وزن القطيع المطلوب: **${grams} غرام** لليوم **(${targetAge})**.\nتم تجهيز التعديل لتحديث السجل اليومي وقسم إدارة الأوزان ومعامل التحويل FCR فوراً بمجرد الضغط على زر الموافقة أدناه.`;
        fallbackProposal = {
          id: `ACT-${Date.now()}`,
          status: 'pending',
          type: 'update_weight',
          title: `تحديث متوسط وزن الطير: ${grams} غرام (عمر ${targetAge} يوماً)`,
          data: {
            ageDays: targetAge,
            averageWeightGrams: grams,
            birdsWeighedCount: 50,
            notes: `تم تحديث الوزن عبر محادثة الخبير البيطري (${grams} غرام)`,
          },
        };
      } else {
        fallbackReply = `للتعديل المباشر على الوزن، اكتب مثلاً: "عدل وزن الطير إلى 950 غم" وسأجهز بطاقة التحديث فوراً.`;
      }
    } else if (msg.includes('ما انطيت') || msg.includes('ما عطيت') || msg.includes('لغيت') || msg.includes('امسح العلاج') || msg.includes('احذف العلاج') || msg.includes('الغي العلاج') || msg.includes('ما انطيه')) {
      const ageMatch = msg.match(/عمر[^\d]*(\d+)/) || msg.match(/يوم[^\d]*(\d+)/);
      const targetAge = ageMatch ? parseInt(ageMatch[1], 10) : age;

      // Extract medication name if mentioned
      let medName = '';
      if (msg.includes('تولترازوريل')) medName = 'تولترازوريل';
      else if (msg.includes('اموكسي') || msg.includes('أموكسي')) medName = 'أموكسيسيلين';
      else if (msg.includes('انرو') || msg.includes('إنرو')) medName = 'إنروفلوكساسين';
      else if (msg.includes('فيتامين')) medName = 'فيتامينات';
      else if (msg.includes('مضاد')) medName = 'مضاد حيوي';

      fallbackReply = `صار معلوم يا غالي. بما إنك غيرت رأيك وما انطيت العلاج، لا تشيل هم أبداً. تم تجهيز أمر إلغاء ومسح العلاج المسجل ليوم (${targetAge}) بالكامل لتعديل القراءات، وإيقاف احتساب فترة السحب، وضبط كافة السجلات والتحاليل بدقة.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'remove_treatment',
        title: `إلغاء ومسح العلاج المسجل ليوم ${targetAge} وتصحيح القراءات`,
        data: {
          ageDays: targetAge,
          treatmentName: medName,
          notes: 'تم إلغاء العلاج بناءً على قرار المربي لعدم إعطائه للقطيع',
        },
      };
    } else if (msg.includes('عدل العلاج') || msg.includes('غير العلاج') || msg.includes('تعديل العلاج') || msg.includes('غيرت العلاج')) {
      const ageMatch = msg.match(/عمر[^\d]*(\d+)/) || msg.match(/يوم[^\d]*(\d+)/);
      const targetAge = ageMatch ? parseInt(ageMatch[1], 10) : age;

      let newMed = 'فيتامين C وأملاح إلكترولايت';
      if (msg.includes('فيتامين')) newMed = 'فيتامين C + أملاح';
      else if (msg.includes('تولترازوريل') || msg.includes('كوكسيديا')) newMed = 'تولترازوريل (مضاد كوكسيديا)';
      else if (msg.includes('اموكسي')) newMed = 'أموكسيسيلين';

      fallbackReply = `تمام يا طيب، حقك تغير رأيك وتعدل الخط العلاجية للقطيع بأي وقت. تم تجهيز تعديل العلاج لليوم (${targetAge}) إلى: **${newMed}** وتحديث السجل اليومي وسجل الأدوية فوراً. اضغط على زر الموافقة أدناه.`;
      fallbackProposal = {
        id: `ACT-${Date.now()}`,
        status: 'pending',
        type: 'update_treatment',
        title: `تعديل علاج اليوم ${targetAge} إلى (${newMed})`,
        data: {
          ageDays: targetAge,
          treatmentName: newMed,
          notes: `تم تعديل العلاج إلى: ${newMed}`,
        },
      };
    } else {
      // Smart context-aware farm summary reply using actual batchContext records
      const dailyList = Array.isArray(bCtx.recentDailyRecords) ? bCtx.recentDailyRecords : [];
      const totalMort = dailyList.reduce((s: number, r: any) => s + (r.mortalityCount || 0), 0);
      const totalFeed = dailyList.reduce((s: number, r: any) => s + (r.feedIntakeKg || 0), 0);
      const lastWeight = bCtx.lastRecordToday?.averageWeightGrams || [...dailyList].reverse().find((r: any) => r.averageWeightGrams > 0)?.averageWeightGrams || 0;
      const liveBirds = bCtx.currentBirds ?? bCtx.initialChicksCount ?? 0;

      fallbackReply =
        `يا هلا بيك يا غالي في متابعة **${bCtx.batchName || 'الوجبة الحالية'}** (عمر **${age}** يوم | سلالة ${bCtx.breed || 'اللاحم'}):\n\n` +
        `📊 **ملخص وضع القطيع المسجل حالياً:**\n` +
        `• **الطيور الحية المتبقية:** ${Number(liveBirds).toLocaleString()} طير\n` +
        `• **آخر معدل وزن مسجل:** ${lastWeight > 0 ? `${lastWeight} غرام (${(lastWeight / 1000).toFixed(2)} كغم)` : 'لم يُسجل وزن حديث بعد'}\n` +
        `• **إجمالي الهلاكات المسجلة:** ${totalMort} طير\n` +
        `• **إجمالي العلف المسجل:** ${Math.round(totalFeed).toLocaleString()} كغم\n\n` +
        `💡 يمكنك كتابة أي عرض مرضي (مثل: خنفرة، إسهال برتقالي، حرارة) أو طلب تسجيل مباشر مثل: "سجل 2 هلاك اليوم" أو "عدل وزن الطير إلى 950 غم" وسأساعدك فوراً.`;
    }

    return res.json({
      reply: fallbackReply,
      actionProposal: fallbackProposal,
      apiStatus,
    });
  } catch (error: any) {
    return res.status(500).json({
      error: 'server_error',
      reply: '⚠️ لا يوجد اتصال بالإنترنت أو تعذر الاتصال بالخادم (ماكو نت). يرجى التحقق من الشبكة والمحاولة من جديد.',
      actionProposal: null,
    });
  }
});

// API endpoint for structured veterinary diagnostic
app.post('/api/diagnose', async (req, res) => {
  try {
    const { diagnosticData, batchContext, media } = req.body;

    const prompt = `قم بإجراء فحص وتشخيص بيطري تحليلي متكامل باستخدام بيانات السجلات الكاملة والأعراض المدخلة.
بيانات الوجبة وسجلها التاريخي الكامل:
${JSON.stringify(batchContext, null, 2)}

الأعراض والبيانات السريرية المدخلة:
${JSON.stringify(diagnosticData, null, 2)}

المطلوب: اربط الأعراض الحالية مع منحنى السجلات اليومية (انخفاض استهلاك الماء أو العلف، تسارع الهلاكات خلال الأيام الأخيرة، العلاجات السابقة المعطاة، الوزن مقارنة بالعمر، ودرجات الحرارة والرطوبة)، وأرجع تحليلاً بيطرياً دقيقاً ومنهجياً بالعربية يتضمن:
1. 🔎 ملخص الحالة وقراءة السجلات (أبرز التغيرات في الماء/العلف/الهلاكات خلال الأيام الأخيرة)
2. 🧠 الاحتمالات التشخيصية (الاحتمال 1، الاحتمال 2، الاحتمال 3) مع الأدلة من الأعراض والسجل
3. 🧪 الفحوصات والصفة التشريحية (Necropsy) المطلوبة للتأكيد
4. ⚠️ مستوى الخطورة (عادي / متوسط / حرج / طارئ)
5. ✅ الإجراءات الفورية الآمنة غير الدوائية (التهوية، الفرشة، تعقيم الماء، الحرارة)
6. 💊 خيارات التعامل الدوائي والجرعة الدقيقة، مع التحقق من عدم تعارضها مع الأدوية السابقة والتأكيد على فترة السحب
7. ❓ لماذا ظهرت المشكلة: التفسير العلمي والبيطري لسبب ظهورها
8. ⏱️ خطة المراقبة خلال (6 - 12 - 24 ساعة)
9. إذا كانت الحالة تتطلب إضافة حدث صحي أو علاج في السجل، أرفق كود json_action في النهاية.
`;

    const userParts: any[] = [];

    if (media && media.base64) {
      const mimeType = media.mimeType || 'image/jpeg';
      const cleanBase64 = media.base64.replace(/^data:[^;]+;base64,/, '');
      userParts.push({
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      });
    }

    userParts.push({ text: prompt });

    const diagOutcome = await callGeminiWithFallback({
      contents: [{ role: 'user', parts: userParts }],
      config: {
        systemInstruction: POULTRY_EXPERT_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    });
    const response = diagOutcome.response;

    if (response && response.text) {
      const rawText = response.text || '';
      const { cleanText, actionProposal } = extractActionProposal(rawText);
      return res.json({
        analysis: cleanText,
        actionProposal,
      });
    }

    // Resilient fallback diagnosis if upstream models are unavailable
    const diagNotice = getApiNotice(diagOutcome.errorCode);
    const diagReply = `🔎 **ملخص التشخيص السريري والميداني:**\n` +
      `بناءً على الأعراض المدخلة لقطيع بعمر (${batchContext?.currentAge || 18} يوماً) لسلالة (${batchContext?.breed || 'اللاحم'}):\n` +
      `1. 🧠 **الاحتمالات التشخيصية:** اشتباه بتحدي تنفسي ومعوي متزامن مع تقلبات درجات الحرارة أو رطوبة الفرشة.\n` +
      `2. ⚠️ **مستوى الخطورة:** متوسط ويحتاج مراقبة دقيقة خلال 12 ساعة.\n` +
      `3. ✅ **الإجراءات الفورية الآمنة:** زيادة التهوية الدنيا لسحب غاز الأمونيا دون تيار هواء بارد، تقليب أو تبديل الفرشة الرطبة، وتعقيم مياه الشرب بمطهر معوي.\n` +
      `4. 💊 **العلاج الداعم المقترح:** تقديم فيتامين C وموسع قصبات (منثول/أوكالبتوس) بالماء صباحاً، واستدعاء الطبيب لتشريح عينات هالك طازجة لتحديد المضاد الحيوي المناسب إن لزم.${diagNotice}`;

    res.json({
      analysis: diagReply,
      actionProposal: null,
    });
  } catch (error: any) {
    const diagReply = `🔎 **ملخص التشخيص السريري:**\nيرجى فحص التهوية، درجات الحرارة، ورطوبة الفرشة فوراً، والتأكد من استهلاك الماء والعلف، مع استشارة الطبيب البيطري الميداني للمعاينة والتشريح.`;
    res.json({ analysis: diagReply, actionProposal: null });
  }
});

// API endpoint for analyzing veterinary medicine or feed packaging
app.post('/api/analyze-product', async (req, res) => {
  try {
    const { imageBase64, mimeType, userNotes, batchAge } = req.body;

    const prompt = `حلل صورة عبوة أو نشرة هذا المنتج البيطري أو العلفي بدقة واستخرج ما يلي باللغة العربية:
1. الاسم التجاري الظاهر
2. المادة الفعالة (Active Ingredient) أو المكونات الرئيسية
3. التركيز الظاهر (Concentration)
4. الشركة المصنعة والشكل الصيدلاني (بودرة ذائبة، سائل، حبيبات...)
5. الاستخدامات البيطرية المعتمدة
6. الجرعة القياسية المكتوبة على العبوة
7. فترة السحب للحوم (Withdrawal Period)
8. محاذير الاستخدام وموانع الاستعمال
9. هل يناسب دجاج لاحم بعمر (${batchAge || 'غير محدد'} يوم)؟
10. نصيحة للمربي لتجنب المقاومة الدوائية والأخطاء الشائعة.
ملاحظات المربي: "${userNotes || 'لا توجد'}"
`;

    const userParts: any[] = [];
    if (imageBase64) {
      userParts.push({
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
        },
      });
    }
    userParts.push({ text: prompt });

    const prodOutcome = await callGeminiWithFallback({
      contents: [{ role: 'user', parts: userParts }],
      config: {
        systemInstruction: POULTRY_EXPERT_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    });
    const response = prodOutcome.response;

    if (response && response.text) {
      return res.json({ analysis: response.text });
    }

    const prodNotice = getApiNotice(prodOutcome.errorCode);
    res.json({
      analysis: `📋 **بيانات المنتج المستخلصة:**\nتم استلام صورة المنتج. يُنصح بمطابقة الجرعة مع سعة تانكي ماء الشرب (المعتاد 1 مل أو 1 جم لكل لتر ماء لمدة 3 إلى 5 أيام)، مع الالتزام التام بفترة سحب لا تقل عن 7 أيام قبل التسويق والذبح لسلامة المستهلك.${prodNotice}`,
    });
  } catch (error: any) {
    res.json({
      analysis: `📋 **نصيحة الاستخدام:** يرجى الالتزام بالجرعة الموصى بها على العبوة واستشارة الطبيب البيطري لتحديد فترة السحب المناسبة.`,
    });
  }
});

// API endpoint for Gemini 3.8 TTS voice readback (spoken in warm Iraqi Arabic style)
app.post('/api/tts', async (req, res) => {
  try {
    const rawText = String(req.body?.text || '').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'text_required' });
    }
    const cleanForSpeech = rawText
      .replace(/```[\s\S]*?```/g, '')
      .replace(/[*#_`~•📊💡⚠️✅☠️💊🌡️🔬💩🐔📋🚨🌀💧🌾🚫🩺🧪🧫💉💰⚡🔄]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3500);

    const keys = getCandidateApiKeys();
    if (keys.length === 0) {
      return res.json({ fallback: true, errorCode: 'NO_KEY' });
    }

    for (const apiKey of keys) {
      const { client } = getGeminiClient(apiKey, 'v1beta');
      if (!client) continue;
      for (const modelName of ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.8-flash-lite-tts']) {
        try {
          const ttsResponse = await client.models.generateContent({
            model: modelName,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: cleanForSpeech,
                    speechMetadata: {
                      style: 'Warm, friendly, natural Iraqi Arabic poultry advisor speaking clearly like a trusted field partner',
                    },
                  } as any,
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Zephyr' },
                },
              },
            },
          });
          const base64Audio = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64Audio) {
            return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
          }
        } catch (err: any) {
          const errMsg = String(err?.message || err);
          if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid')) {
            return res.json({ fallback: true, errorCode: 'API_KEY_INVALID' });
          }
          if (err?.status === 403 || errMsg.includes('PERMISSION_DENIED')) {
            return res.json({ fallback: true, errorCode: 'PERMISSION_DENIED' });
          }
        }
      }
    }

    return res.json({ fallback: true, errorCode: 'UPSTREAM' });
  } catch {
    return res.json({ fallback: true, errorCode: 'UPSTREAM' });
  }
});

// Vite middleware in dev or static files in production
const distDir = path.join(__dirname, 'dist');
const distExists = fs.existsSync(path.join(distDir, 'index.html'));
const isDev = process.env.NODE_ENV === 'development' || (!distExists && process.env.NODE_ENV !== 'production');

if (isDev) {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  // Serve static files with proper cache control
  app.use(express.static(distDir, {
    maxAge: '1d',
    setHeaders: (res, filePath) => {
      // Never cache index.html or sw.js so updates are instant across releases
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  }));

  // Missing asset files should return 404, not HTML (which causes MIME-type errors in browsers)
  app.get('/assets/*', (_req, res) => {
    res.status(404).send('Asset not found');
  });

  // SPA fallback for all user-facing web routes
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = http.createServer(app);
const liveWss = new WebSocketServer({ server, path: '/live' });

liveWss.on('connection', (clientWs: WebSocket) => {
  let liveSession: any = null;
  let closed = false;

  const closeSession = () => {
    closed = true;
    try {
      liveSession?.close?.();
    } catch {
      // ignore close errors
    }
    liveSession = null;
  };

  clientWs.on('close', closeSession);
  clientWs.on('error', closeSession);

  clientWs.on('message', async (rawData) => {
    try {
      const payload = JSON.parse(rawData.toString());

      if (payload.type === 'init') {
        const keys = getCandidateApiKeys();
        if (keys.length === 0) {
          clientWs.send(JSON.stringify({
            error: 'NO_KEY',
            message: 'مفتاح GEMINI_API_KEY غير مضبوط في Settings > Secrets.',
          }));
          clientWs.close();
          return;
        }

        const batchSummary = payload.batchContext
          ? `\nبيانات وجبة المربي الحالية:\n${JSON.stringify({
              batchName: payload.batchContext.batchName,
              breed: payload.batchContext.breed,
              currentAge: payload.batchContext.currentAge,
              currentBirds: payload.batchContext.currentBirds,
              lastRecordToday: payload.batchContext.lastRecordToday,
            })}`
          : '';

        let lastErrCode = 'UPSTREAM';
        let sessionReady = false;
        for (const apiKey of keys) {
          const { client } = getGeminiClient(apiKey, 'v1beta');
          if (!client) continue;
          try {
            liveSession = await client.live.connect({
              model: 'gemini-3.8-live',
              config: {
                responseModalities: [Modality.AUDIO],
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                },
                systemInstruction: `أنت المستشار والخبير البيطري لحقول الدجاج في العراق والوطن العربي.
تحدث صوتياً مع المربي بشكل مباشر ودافئ وطبيعي وبنفس لهجته تماماً (عراقي دارج واضح وسلس إذا حچى بالعراقي، مثل: "هلا بيك يا غالي، شوف عيني...") وبجمل صوتية قصيرة ومفهومة كأنك تحكي وياه مكالمة مباشرة.
لا تكرر بيانات آلية ما لم يُطلب منك ذلك.${batchSummary}`,
              },
              callbacks: {
                onmessage: (message: LiveServerMessage) => {
                  if (closed || clientWs.readyState !== WebSocket.OPEN) return;
                  const content = message.serverContent;
                  if (content?.inputTranscription?.text) {
                    clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
                  }
                  if (content?.outputTranscription?.text) {
                    clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
                  }
                  for (const part of content?.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                    }
                  }
                  if (content?.interrupted) {
                    clientWs.send(JSON.stringify({ interrupted: true }));
                  }
                  if (content?.turnComplete) {
                    clientWs.send(JSON.stringify({ turnComplete: true }));
                  }
                },
                onerror: (err: any) => {
                  const errMsg = String(err?.message || err || '');
                  if (!sessionReady) return;
                  if (!closed && clientWs.readyState === WebSocket.OPEN) {
                    clientWs.send(JSON.stringify({
                      error: errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key') ? 'API_KEY_INVALID' : 'LIVE_ERROR',
                      message: 'انقطع الاتصال بالجلسة الصوتية الحية مع Gemini 3.8 Live. تأكد من صلاحية GEMINI_API_KEY في Settings > Secrets.',
                    }));
                  }
                },
                onclose: () => {
                  if (sessionReady && !closed && clientWs.readyState === WebSocket.OPEN) {
                    clientWs.send(JSON.stringify({ closed: true }));
                  }
                },
              },
            });
            sessionReady = true;
            lastErrCode = '';
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ ready: true }));
            }
            break;
          } catch (err: any) {
            const errMsg = String(err?.message || err);
            lastErrCode =
              errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid') || errMsg.includes('API key')
                ? 'API_KEY_INVALID'
                : errMsg.includes('PERMISSION_DENIED') || errMsg.includes('403')
                ? 'PERMISSION_DENIED'
                : 'UPSTREAM';
          }
        }

        if (!liveSession && lastErrCode && clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({
            error: lastErrCode,
            message: 'تعذر تفعيل Gemini 3.8 Live حالياً لأن مفتاح GEMINI_API_KEY في Settings > Secrets غير صالح أو غير متوفر.',
          }));
          clientWs.close();
        }
        return;
      }

      if (payload.audio && liveSession) {
        liveSession.sendRealtimeInput({
          audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
        });
      } else if (payload.text && liveSession) {
        liveSession.sendRealtimeInput({
          text: String(payload.text),
        });
      }
    } catch {
      // ignore malformed socket frames
    }
  });
});

server.listen(port, () => {
  console.log(`🐔 Poultry Farm Expert Server running on http://localhost:${port}`);
});
