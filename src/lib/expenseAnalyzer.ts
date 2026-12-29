import { Batch, ExpenseCategory, ExpenseRecord } from '../types/poultry';

export interface AnalyzedExpenseRow {
  expense: ExpenseRecord;
  effectiveCost: number;
  groupKey: string;
  groupLabel: string;
  parsedQuantity: number;
  parsedUnit: string;
  tonEquivalent?: number; // For feed: e.g. 20 bags = 1.0 ton
  wasSmartParsed: boolean;
}

export interface ExpenseGroupSummary {
  groupKey: string;
  label: string;
  totalQuantity: number;
  unit: string;
  totalTonEquivalent?: number;
  totalCost: number;
  entriesCount: number;
}

export interface ExpenseCategoryBreakdown {
  totalCost: number;
  totalEntries: number;
  groups: ExpenseGroupSummary[];
  rows: AnalyzedExpenseRow[];
  headlineText: string;
  feedTotalBags?: number;
  feedTotalTons?: number;
  gasTotalCylinders?: number;
}

const ARABIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function normalizeArabicText(input: string): string {
  return (input || '')
    .replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS_MAP[ch] || ch)
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip harakat
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .trim();
}

const ARABIC_WORD_NUMBERS: Array<[RegExp, number]> = [
  [/عشر[هة]?/, 10],
  [/تسع[هة]?/, 9],
  [/ثمان(?:ي[هة]?)?/, 8],
  [/سبع[هة]?/, 7],
  [/ست[هة]?/, 6],
  [/خمس[هة]?/, 5],
  [/اربع[هة]?/, 4],
  [/ثلاث[هة]?/, 3],
  [/اثن(?:ين|ان)/, 2],
  [/نصف|نص/, 0.5],
  [/ربع/, 0.25],
];

function extractNumericNearKeyword(text: string, keywordPattern: string): number | null {
  if (!text) return null;

  // 1. Digits right before keyword: e.g. "12 كيس" or "2.5 طن" or "4 دبات"
  const beforeRe = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${keywordPattern})`, 'i');
  const beforeMatch = text.match(beforeRe);
  if (beforeMatch) {
    const val = parseFloat(beforeMatch[1]);
    if (!Number.isNaN(val) && val > 0) return val;
  }

  // 2. Digits right after keyword: e.g. "كيس 12" or "دبات 4" or "طن 2"
  const afterRe = new RegExp(`(?:${keywordPattern})\\s*[:\\-]?\\s*(\\d+(?:\\.\\d+)?)`, 'i');
  const afterMatch = text.match(afterRe);
  if (afterMatch) {
    const val = parseFloat(afterMatch[1]);
    if (!Number.isNaN(val) && val > 0) return val;
  }

  // 3. Arabic word numbers before keyword: e.g. "اربع دبات" / "نصف طن"
  for (const [wordRe, numVal] of ARABIC_WORD_NUMBERS) {
    const combinedRe = new RegExp(`(?:^|\\s)(?:${wordRe.source})\\s*(?:${keywordPattern})`, 'i');
    if (combinedRe.test(text)) return numVal;
  }

  // 4. Dual Arabic nouns ONLY when matching the requested keywordPattern
  const dualMap: Array<[RegExp, string]> = [
    [/دبه|دبات|دبتين/, 'دبتين'],
    [/اسطوانه|اسطوان|اسطوانتين/, 'اسطوانتين'],
    [/قنينه|قناني|قنينتين/, 'قنينتين'],
    [/كيس|اكياس|كياس|كيسين/, 'كيسين'],
    [/جيس|جياس|جيسين/, 'جيسين'],
    [/شوال|شوالات|شوالين/, 'شوالين'],
    [/طن|اطنان|طنات|طنين/, 'طنين'],
  ];
  for (const [kwMatchRe, dualWord] of dualMap) {
    if (kwMatchRe.test(keywordPattern) && new RegExp(`(?:^|\\s)${dualWord}(?:\\s|$)`, 'i').test(text)) {
      return 2;
    }
  }

  return null;
}

function extractStandaloneSmallCount(normText: string): number | null {
  if (!normText) return null;
  // Remove dates (2026-10-02), times (02:30), phone-like numbers, and price phrases
  const cleaned = normText
    .replace(/\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/g, ' ')
    .replace(/\d{1,2}:\d{2}/g, ' ')
    .replace(/رقم\s*\d+/g, ' ')
    .replace(/(?:سعر|مبلغ|بقيمه|بـ|ب)\s*\d+(?:\.\d+)?/g, ' ')
    .trim();

  // Prefer explicit count markers like "عدد 4" or "شراء 4"
  const explicitMatch = cleaned.match(/(?:عدد|العدد|شراء|كميه|جايب|جبنا|اخذت|اخذ)\s*[:\-]?\s*(\d+(?:\.\d+)?)/);
  if (explicitMatch) {
    const val = parseFloat(explicitMatch[1]);
    if (!Number.isNaN(val) && val > 0 && val < 500) return val;
  }

  // Or isolated small integer at start/end of text
  const edgeMatch = cleaned.match(/^(\d+(?:\.\d+)?)(?:\s|$)|(?:^|\s)(\d+(?:\.\d+)?)$/);
  if (edgeMatch) {
    const raw = parseFloat(edgeMatch[1] || edgeMatch[2]);
    if (!Number.isNaN(raw) && raw > 0 && raw < 500) return raw;
  }

  return null;
}

function getEffectiveExpenseCost(exp: ExpenseRecord, batchId?: string): number {
  if (batchId && exp.batchId === 'general' && exp.distribution && exp.distribution[batchId]) {
    return (Number(exp.totalPrice) * exp.distribution[batchId]) / 100;
  }
  return Number(exp.totalPrice) || 0;
}

function classifyFeedSubType(normText: string, rawItemName: string): { key: string; label: string } {
  if (
    /(اولي|اول\b|بادي|بادئ|ستارتر|starter|رقم\s*1|نمره\s*1|#1|علف\s*1\b|مرحله\s*1)/.test(normText)
  ) {
    return { key: 'feed_starter', label: '🌾 علف أولى (بادي)' };
  }
  if (
    /(ثاني|ثانيه|ثان\b|تاني|تانيه|ثهني|ثهنيه|ثنيه|ثانييه|نامي|كرو|grower|رقم\s*2|نمره\s*2|#2|علف\s*2\b|مرحله\s*2)/.test(normText)
  ) {
    return { key: 'feed_grower', label: '🌾 علف ثانية (نامي)' };
  }
  if (
    /(ثالث|ثالثه|تالت|تالته|ناهي|نهائي|تسمين|finisher|رقم\s*3|نمره\s*3|#3|علف\s*3\b|مرحله\s*3)/.test(normText)
  ) {
    return { key: 'feed_finisher', label: '🌾 علف ثالثة (ناهي)' };
  }

  const cleanRaw = (rawItemName || 'علف عام').replace(/\d+\s*(كيس|اكياس|كياس|جيس|جياس|طن|كغم|كيلو)/gi, '').trim();
  const display = cleanRaw || rawItemName || 'علف (غير محدد المرحلة)';
  return { key: `feed_${normalizeArabicText(display)}`, label: `🌾 ${display}` };
}

function classifyFuelOrHeatingSubType(normText: string, normUnit: string, rawItemName: string): {
  key: string;
  label: string;
  kind: 'gas' | 'liquid' | 'solid' | 'other';
} {
  if (/(غاز|دبه|دبات|دبتين|اسطوان|قنين|قناني|قنينه|طباخ|دفاي)/.test(normText) || /(دبه|دبات|اسطوان|قنين)/.test(normUnit)) {
    return { key: 'fuel_gas', label: '⛽ دبات غاز (أسطوانات)', kind: 'gas' };
  }
  if (/(نفط|كاز|جاز|ديزل|بنزين|سولار|كازويل)/.test(normText) || /(لتر|تنك|برميل)/.test(normUnit)) {
    return { key: 'fuel_liquid', label: '🛢️ نفط / كاز / وقود سائل', kind: 'liquid' };
  }
  if (/(حطب|فحم|نشاره\s*حرق)/.test(normText)) {
    return { key: 'fuel_solid', label: '🪵 حطب / فحم تدفئة', kind: 'solid' };
  }
  const cleanRaw = (rawItemName || 'تدفئة ومحروقات').trim();
  return { key: `fuel_${normalizeArabicText(cleanRaw)}`, label: `🔥 ${cleanRaw}`, kind: 'other' };
}

export function analyzeExpenseRow(exp: ExpenseRecord, batchId?: string): AnalyzedExpenseRow {
  const effectiveCost = getEffectiveExpenseCost(exp, batchId);
  const rawName = (exp.itemName || '').trim();
  const rawNotes = (exp.notes || '').trim();
  const rawUnit = (exp.unit || '').trim();
  const qty = Number(exp.quantity) || 0;

  const normName = normalizeArabicText(rawName);
  const normNotes = normalizeArabicText(rawNotes);
  const normUnit = normalizeArabicText(rawUnit);
  const combined = `${normName} ${normNotes}`.trim();

  // 1. FEED CATEGORY
  if (exp.category === 'feed') {
    const subType = classifyFeedSubType(combined, rawName);

    // Check bag weight override in text (default is 50kg -> 20 bags/ton)
    const is25KgBag = /(25\s*(?:كغم|كغ|كيلو|kg))/.test(combined);
    const bagsPerTon = is25KgBag ? 40 : 20;

    // Look for tons in unit or text (itemName first, then notes)
    const tonInUnit = /(طن|ton)/.test(normUnit);
    const tonFromName = extractNumericNearKeyword(normName, 'طن|اطنان|طنات|طنين|ton');
    const tonFromNotes = extractNumericNearKeyword(normNotes, 'طن|اطنان|طنات|طنين|ton');
    const tonFromText = tonFromName ?? tonFromNotes;

    // Look for bags in text (itemName first, then notes)
    const bagKw = 'كيس|اكياس|كياس|كيسين|جيس|جياس|جيسين|شوال|شوالات|شوالين|bag|bags';
    const bagsFromName = extractNumericNearKeyword(normName, bagKw);
    const bagsFromNotes = extractNumericNearKeyword(normNotes, bagKw);
    const bagsFromText = bagsFromName ?? bagsFromNotes;

    // Look for kg in text (NEVER in unit because default unit says "(50 كغم)")
    const kgFromName = extractNumericNearKeyword(normName, 'كغم|كغ|كيلو|kg');
    const kgFromNotes = extractNumericNearKeyword(normNotes, 'كغم|كغ|كيلو|kg');
    const kgFromText = kgFromName ?? kgFromNotes;

    let finalBags = qty > 0 ? qty : 1;
    let smartParsed = false;

    if (tonInUnit) {
      const tons = qty <= 1 && tonFromText && tonFromText > 0 ? tonFromText : qty || 1;
      finalBags = tons * bagsPerTon;
      smartParsed = true;
    } else if (tonFromText !== null && (qty <= 1 || Math.abs(qty - tonFromText) < 0.01)) {
      finalBags = tonFromText * bagsPerTon;
      smartParsed = true;
    } else if (bagsFromText !== null && (qty <= 1 || Math.abs(qty - bagsFromText) < 0.01)) {
      finalBags = bagsFromText;
      smartParsed = qty <= 1 && bagsFromText !== qty;
    } else if (
      kgFromText !== null &&
      kgFromText >= 100 &&
      !/(للكيس|سعه|وزن\s*الكيس)/.test(combined) &&
      qty <= 1
    ) {
      finalBags = kgFromText / (is25KgBag ? 25 : 50);
      smartParsed = true;
    }

    finalBags = Math.round(finalBags * 100) / 100;
    const tonEquivalent = Math.round((finalBags / bagsPerTon) * 1000) / 1000;

    return {
      expense: exp,
      effectiveCost,
      groupKey: subType.key,
      groupLabel: subType.label,
      parsedQuantity: finalBags,
      parsedUnit: 'كيس',
      tonEquivalent,
      wasSmartParsed: smartParsed,
    };
  }

  // 2. HEATING & FUEL CATEGORIES (Gas cylinders, kerosene, diesel, etc.)
  if (exp.category === 'heating' || exp.category === 'fuel') {
    const subType = classifyFuelOrHeatingSubType(combined, normUnit, rawName);

    if (subType.kind === 'gas') {
      const gasKw = 'دبه|دبات|دبتين|اسطوانه|اسطوان|اسطوانات|اسطوانتين|قنينه|قناني|قنينتين|غاز';
      const fromName = extractNumericNearKeyword(normName, gasKw);
      const fromNotes = extractNumericNearKeyword(normNotes, gasKw);
      const standaloneFromName = extractStandaloneSmallCount(normName);
      const standaloneFromNotes = extractStandaloneSmallCount(normNotes);
      const fromText = fromName ?? fromNotes ?? standaloneFromName ?? standaloneFromNotes;

      let finalCount = qty > 0 ? qty : 1;
      let smartParsed = false;
      if (fromText !== null && (qty <= 1 || Math.abs(qty - fromText) < 0.01)) {
        finalCount = fromText;
        smartParsed = qty <= 1 && fromText !== qty;
      }

      return {
        expense: exp,
        effectiveCost,
        groupKey: subType.key,
        groupLabel: subType.label,
        parsedQuantity: Math.round(finalCount * 100) / 100,
        parsedUnit: 'دبة غاز',
        wasSmartParsed: smartParsed,
      };
    }

    if (subType.kind === 'liquid') {
      const fromText =
        extractNumericNearKeyword(normName, 'لتر|لترات|تنكه|تنكات|برميل|براميل') ??
        extractNumericNearKeyword(normNotes, 'لتر|لترات|تنكه|تنكات|برميل|براميل');
      let finalQty = qty > 0 ? qty : 1;
      let smartParsed = false;
      if (fromText !== null && (qty <= 1 || Math.abs(qty - fromText) < 0.01)) {
        finalQty = fromText;
        smartParsed = qty <= 1 && fromText !== qty;
      }
      const outUnit = /(برميل)/.test(combined + ' ' + normUnit)
        ? 'برميل'
        : /(تنك)/.test(combined + ' ' + normUnit)
        ? 'تنكة'
        : 'لتر';
      return {
        expense: exp,
        effectiveCost,
        groupKey: subType.key,
        groupLabel: subType.label,
        parsedQuantity: Math.round(finalQty * 100) / 100,
        parsedUnit: outUnit,
        wasSmartParsed: smartParsed,
      };
    }

    return {
      expense: exp,
      effectiveCost,
      groupKey: subType.key,
      groupLabel: subType.label,
      parsedQuantity: qty > 0 ? qty : 1,
      parsedUnit: rawUnit && !normUnit.includes('50 كغم') ? rawUnit : 'وحدة',
      wasSmartParsed: false,
    };
  }

  // 3. ALL OTHER CATEGORIES (Medication, Vaccine, Chicks, Bedding, General Farm, Labor, etc.)
  const genericKw =
    'صوص|طير|فرخ|كتكوت|علبه|علب|بطل|ابطال|قنينه|كيس|شوال|باله|بالات|نقله|شحنه|لتر|كغم|كيلو|قطعه|متر|ساعه|يوم|عامل|دفعه|طقم|جرعه';
  const fromName = extractNumericNearKeyword(normName, genericKw);
  const fromNotes = extractNumericNearKeyword(normNotes, genericKw);
  const fromText = fromName ?? fromNotes;

  let finalQty = qty > 0 ? qty : 1;
  let smartParsed = false;
  if (fromText !== null && qty <= 1) {
    finalQty = fromText;
    smartParsed = fromText !== qty;
  }

  // Clean unit: don't show default "كيس (50 كغم)" for non-feed categories unless user picked feed/bedding
  let displayUnit = rawUnit || 'وحدة';
  if (normUnit.includes('50 كغم') && !['bedding', 'packaging', 'cleaning'].includes(exp.category)) {
    if (exp.category === 'chicks') displayUnit = 'صوص';
    else if (exp.category === 'water' || exp.category === 'supplements') displayUnit = 'وحدة';
    else displayUnit = 'وحدة';
  }

  const cleanGroupName = rawName.trim() || 'مصروف عام';
  return {
    expense: exp,
    effectiveCost,
    groupKey: `${exp.category}_${normalizeArabicText(cleanGroupName)}`,
    groupLabel: cleanGroupName,
    parsedQuantity: Math.round(finalQty * 100) / 100,
    parsedUnit: displayUnit,
    wasSmartParsed: smartParsed,
  };
}

export function analyzeExpensesList(
  expenseList: ExpenseRecord[],
  options?: { batch?: Batch; categoryFilter?: ExpenseCategory | 'all' | string }
): ExpenseCategoryBreakdown {
  const batchId = options?.batch?.id;
  const rows = expenseList.map((e) => analyzeExpenseRow(e, batchId));

  const groupMap: Record<string, ExpenseGroupSummary> = {};
  let totalCost = 0;
  let feedTotalBags = 0;
  let feedTotalTons = 0;
  let gasTotalCylinders = 0;

  rows.forEach((r) => {
    totalCost += r.effectiveCost;
    if (r.expense.category === 'feed') {
      feedTotalBags += r.parsedQuantity;
      feedTotalTons += r.tonEquivalent || 0;
    }
    if (r.groupKey === 'fuel_gas') {
      gasTotalCylinders += r.parsedQuantity;
    }

    if (!groupMap[r.groupKey]) {
      groupMap[r.groupKey] = {
        groupKey: r.groupKey,
        label: r.groupLabel,
        totalQuantity: 0,
        unit: r.parsedUnit,
        totalTonEquivalent: r.tonEquivalent !== undefined ? 0 : undefined,
        totalCost: 0,
        entriesCount: 0,
      };
    }

    groupMap[r.groupKey].totalQuantity =
      Math.round((groupMap[r.groupKey].totalQuantity + r.parsedQuantity) * 100) / 100;
    if (r.tonEquivalent !== undefined && groupMap[r.groupKey].totalTonEquivalent !== undefined) {
      groupMap[r.groupKey].totalTonEquivalent =
        Math.round(((groupMap[r.groupKey].totalTonEquivalent || 0) + r.tonEquivalent) * 1000) / 1000;
    }
    groupMap[r.groupKey].totalCost += r.effectiveCost;
    groupMap[r.groupKey].entriesCount += 1;
  });

  const groups = Object.values(groupMap).sort((a, b) => b.totalCost - a.totalCost);

  // Build readable Iraqi Arabic headline summary
  let headlineText = '';
  const cat = options?.categoryFilter;
  if (cat === 'feed' && groups.length > 0) {
    const parts = groups.map((g) => `${g.totalQuantity.toLocaleString()} كيس ${g.label.replace('🌾 ', '')}`);
    headlineText = `أنت صارف: ${parts.join(' + ')} — الإجمالي الكلي: ${feedTotalBags.toLocaleString()} كيس (${(Math.round(feedTotalTons * 100) / 100).toLocaleString()} طن)`;
  } else if ((cat === 'heating' || cat === 'fuel') && groups.length > 0) {
    const parts = groups.map((g) => `${g.totalQuantity.toLocaleString()} ${g.unit} (${g.label.replace(/^[⛽🛢️🪵🔥]\s*/, '')})`);
    headlineText = `إجمالي المحروقات والتدفئة: ${parts.join(' + ')}`;
  } else if (groups.length > 0) {
    const topParts = groups.slice(0, 4).map((g) => `${g.label}: ${g.totalQuantity.toLocaleString()} ${g.unit}`);
    headlineText =
      groups.length > 4
        ? `${topParts.join(' | ')} (+${groups.length - 4} أصناف أخرى)`
        : topParts.join(' | ');
  }

  return {
    totalCost,
    totalEntries: rows.length,
    groups,
    rows,
    headlineText,
    feedTotalBags: feedTotalBags > 0 ? Math.round(feedTotalBags * 100) / 100 : undefined,
    feedTotalTons: feedTotalTons > 0 ? Math.round(feedTotalTons * 100) / 100 : undefined,
    gasTotalCylinders: gasTotalCylinders > 0 ? Math.round(gasTotalCylinders * 100) / 100 : undefined,
  };
}
