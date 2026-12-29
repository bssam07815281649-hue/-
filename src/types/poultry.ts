export type BreedType = 'Ross 308' | 'Cobb 500' | 'Hubbard' | 'Arbor Acres' | 'سلالة محلية / أخرى';

export type ExpenseCategory =
  | 'chicks'        // 🐣 شراء الصيصان
  | 'feed'          // 🌾 العلف
  | 'bedding'       // 🪵 النشارة / الفرشة
  | 'medication'    // 💊 الأدوية والعلاجات
  | 'vaccine'       // 💉 اللقاحات
  | 'supplements'   // 🧪 الفيتامينات والمكملات
  | 'water'         // 💧 الماء
  | 'electricity'   // ⚡ الكهرباء
  | 'fuel'          // ⛽ الجاز / الوقود
  | 'heating'       // 🔥 المحروقات والتدفئة
  | 'transport'     // 🚚 النقل
  | 'labor'         // 👷 العمالة
  | 'cleaning'      // 🧹 التنظيف والتطهير
  | 'maintenance'   // 🏠 صيانة وتصليحات الحقل
  | 'equipment'     // 🛠️ معدات ومستلزمات
  | 'packaging'     // 📦 أكياس ومواد تعبئة
  | 'general_farm'  // 🏢 مصاريف عامة للحقل
  | 'other';        // 💵 مصروفات أخرى

export interface HatcheryVaccineInfo {
  name: string;
  ageDays: number;
  company?: string;
  route?: string;
  notes?: string;
}

export interface CoccidiostatConfig {
  productName: string;
  activeIngredient: string;
  concentration: string;
  company?: string;
  durationDays?: string;
}

export interface FeedFeedingEvent {
  id: string;
  date: string;       // YYYY-MM-DD
  time: string;       // HH:mm (24h)
  timestampMs: number;
  bags: number;
  kgPerBag: number;
  totalKg: number;
  ageDays: number;
  notes?: string;
}

export interface WaterTankEvent {
  id: string;
  capacityLiters: number;
  label?: string;
  startedAtMs: number;
  startedDate: string;  // YYYY-MM-DD
  startedTime: string;  // HH:mm (24h)
  finishedAtMs?: number;
  finishedDate?: string;
  finishedTime?: string;
  notes?: string;
}

export interface Batch {
  id: string; // Farm Batch ID (e.g. BATCH-2026-001)
  name: string;
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm (24h local time)
  initialChicksCount: number;
  breed: BreedType;
  hatcherySource: string;
  arrivalAgeDays: number;
  initialWeightGrams: number;
  houseId: string;
  houseAreaM2: number;
  rearingType: 'floor' | 'cages';
  beddingType: string;
  feedBrand: string;
  waterSource: string;
  lightingProgram: string;
  ventilationSystem: string;
  notes: string;
  status: 'active' | 'completed' | 'archived';
  createdAt: string;
  region?: string;
  veterinarianContact?: string;
  // Hatchery Vaccines info
  hasHatcheryVaccines?: 'yes' | 'no' | 'unknown';
  hatcheryVaccinesGiven?: HatcheryVaccineInfo[];
  // Coccidiosis program
  coccidiosisControlMethod?: 'feed_medicated' | 'vaccine' | 'other' | 'unknown';
  coccidiostatProduct?: CoccidiostatConfig;
  saleRecord?: SaleRecord;
  shareCode?: string; // كود المشاركة والنقل عبر حسابات جوجل (مثال: BATCH-84921)
  isLiveShared?: boolean; // تفعيل المزامنة الحية ثنائية الاتجاه عبر الكود
  lastSyncedRevision?: number; // آخر رقم مراجعة متزامن من السحابة
  isRecordsLocked?: boolean; // قفل السجلات للمراجعة فقط (يتفعل تلقائياً عند إتمام الوجبة أو الغسل والتعقيم)
  isChatControlLocked?: boolean; // قفل تحكم المحادثة بتعديل السجلات
  feedEvents?: FeedFeedingEvent[]; // سجل وجبات العلف الفعلية بالأكياس والتوقيت
  waterEvents?: WaterTankEvent[]; // سجل توانكي الماء ووقت الفتح والنفاد
}

export interface DailyRecord {
  id: string;
  batchId: string;
  date: string; // YYYY-MM-DD
  ageDays: number;
  startBirdsCount: number;
  mortalityCount: number;
  cullsCount: number; // استبعادات
  consumptionCount?: number; // عدد الطيور المستهلكة/المأكولة للأكل والضيافة والإهداء
  additionsCount?: number;
  endBirdsCount: number;
  feedIntakeKg: number; // إجمالي العلف كغم
  waterIntakeLiters: number; // إجمالي الماء لتر
  averageWeightGrams: number; // متوسط الوزن غرام
  temperatureMin: number;
  temperatureMax: number;
  humidityPercent: number;
  ventilationLevel: string; // 'أدنى' | 'انتقالي' | 'قصوى'
  lightingHours: number;
  ammoniaPpm?: number;
  symptoms: string;
  medicationsGiven: string;
  vaccinesGiven: string;
  supplementsGiven: string;
  litterCondition: 'dry' | 'moderate' | 'caked' | 'wet';
  notes: string;
  hasIssue: boolean;
  mediaUrls?: string[];
  calculated: {
    dailyMortalityRate: number; // %
    cumulativeMortality: number;
    cumulativeMortalityRate: number; // %
    feedPerBirdGrams: number;
    waterPerBirdMl: number;
    waterToFeedRatio: number;
    adgGrams: number; // Average daily gain
    fcrEstimated: number; // Feed conversion ratio
  };
  editAudit?: {
    timestamp: string;
    oldDataSummary: string;
    reason: string;
  }[];
}

export interface MortalityRecord {
  id: string;
  batchId: string;
  date: string;
  ageDays: number;
  count: number;
  ratePercent: number;
  recordedCause: string;
  suspectedCause: string;
  symptoms: string[];
  actionTaken: string;
  notes: string;
  mediaUrls?: string[];
}

export interface ConsumptionRecord {
  id: string;
  batchId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  ageDays: number;
  count: number; // عدد الطيور التي أكلت أو ذبحت للأكل والضيافة والإهداء
  recipient: string; // لمن أنطيتهن / الجهة (أكل البيت، ضيافة، عمال الحقل، هدية...)
  approxWeightKg?: number; // الوزن التقريبي اختياري
  notes?: string;
  createdAt?: string;
}

export interface HealthEvent {
  id: string;
  batchId: string;
  date: string;
  ageDays: number;
  eventType: 'symptom' | 'disease_suspect' | 'treatment' | 'vaccine' | 'feed_change' | 'environment_issue' | 'other';
  title: string;
  description: string;
  symptoms: string[];
  suspectedDiagnosis?: string;
  treatmentGiven?: string;
  dosage?: string;
  durationDays?: number;
  outcome?: 'improved' | 'unchanged' | 'worsened' | 'resolved' | 'pending';
  outcomeNotes?: string;
  mediaUrls?: string[];
}

export interface ExpenseRecord {
  id: string;
  batchId: string | 'general'; // specific batch ID or 'general'
  date: string;
  time: string;
  category: ExpenseCategory;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  paymentStatus: 'paid' | 'unpaid' | 'partial';
  amountPaid: number;
  amountDue: number;
  supplierName?: string;
  linkedHealthEventId?: string;
  distribution?: { [batchId: string]: number }; // percentage distribution for general expenses
  notes?: string;
  isConsumed?: boolean; // هل تم استهلاكه بالكامل أم لا يزال في المخزن
  auditLog?: {
    timestamp: string;
    changeDescription: string;
  }[];
}

export interface SaleRecord {
  id: string;
  batchId: string;
  saleDate: string;
  birdsSold: number;
  totalWeightKg: number;
  averageWeightKg: number;
  pricePerKg: number;
  pricePerBird?: number;
  grossRevenue: number;
  netProfit: number;
  totalCost: number;
  costPerBird: number;
  costPerKg: number;
  mortalityRatePercent: number;
  fcrFinal: number;
  epef: number; // European Production Efficiency Factor
  notes?: string;
}

export interface CrateBundleItem {
  id: string;
  bundleIndex: number;
  cratesCount: number; // عدد الصناديق في الرزمة (مثلاً 6 أو 1 في الصندوق الأخير)
  birdsPerCrate?: number; // عدد الدجاج في الصندوق الواحد (مثلاً 10 دجاجات بالصندوق)
  birdsCount: number; // إجمالي عدد الطيور في الرزمة (عدد الصناديق × عدد الدجاج بالصندوق)
  grossWeightKg: number; // الوزن الخابط (الطيور + الصناديق)
  cratesTareWeightKg: number; // وزن الصناديق الفارغة المخصوم (عدد الصناديق × وزن الصندوق)
  netChickenWeightKg: number; // صافي وزن الدجاج بالكيلو
  notes?: string;
}

export interface ManureSaleRecord {
  id: string;
  batchId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  buyerName: string; // اسم المشتري / الفلاح / السائق
  buyerPhone?: string; // رقم الهاتف
  quantity: number; // الكمية
  unit: 'سيارة (قلاب)' | 'طن' | 'كيس (شوال)' | 'مقطورة'; // وحدة البيع
  pricePerUnit: number; // سعر الواحدة (دينار)
  totalAmount: number; // المبلغ الإجمالي
  amountPaid: number; // المبلغ الواصل (نقداً)
  amountDue: number; // المتبقي (دين)
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  vehiclePlate?: string; // رقم السيارة
  notes?: string;
  createdAt: string;
}

export interface SaleInvoice {
  id: string;
  batchId: string;
  invoiceNumber: string; // رقم الوصل (مثل INV-001)
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  customerName: string; // اسم المشتري / التاجر / القصاب / فلان
  customerPhone?: string; // رقم هاتف المشتري لتسهيل الاتصال به في الوجبات القادمة
  birdsCount: number; // عدد الطيور المباعة في هذه الدفعة
  pricingMode: 'per_kg' | 'per_bird'; // تسعير بالكيلو أو بالطير المفرد
  averageWeightKg: number; // معدل وزن الطير كغم
  totalWeightKg: number; // الوزن الصافي بالكيلوغرام (بعد خصم الصناديق)
  grossWeightKg?: number; // الوزن الخابط الإجمالي (مع الصناديق)
  totalTareWeightKg?: number; // إجمالي وزن الصناديق الفارغة المخصوم
  tareWeightPerCrateKg?: number; // وزن الصندوق الفارغ الواحد بالكيلو
  emptyCratesSampleCount?: number; // عدد الصناديق الفارغة التي تم وزنها لمعايرة التارة
  emptyCratesSampleWeightKg?: number; // الوزن الكلي لصناديق المعايرة الفارغة
  cratesCount?: number; // إجمالي عدد الصناديق في الوصل
  bundles?: CrateBundleItem[]; // تفاصيل وزن الرزم والصناديق بواسطة الصفاط
  pricePerKg: number; // سعر الكيلو
  pricePerBird?: number; // سعر الطير (إذا كان التسعير بالعدد)
  totalAmount: number; // المبلغ الإجمالي للوصل
  amountPaid: number; // المبلغ المستلم نقداً (واصل)
  amountDue: number; // المبلغ المتبقي (دين / ذمة على المشتري)
  paymentStatus: 'paid' | 'partial' | 'unpaid'; // حالة السداد: واصل كامل / جزئي / آجل دين
  weighbridgeSlipNumber?: string; // رقم وصل القبان
  truckNumber?: string; // رقم السيارة أو السائق
  notes?: string;
  createdAt: string;
}

export interface BuyerContact {
  id: string;
  name: string; // اسم المشتري / التاجر / القصاب / فلان
  phone: string; // رقم الهاتف
  type?: 'chicken' | 'manure' | 'both'; // نوع الشراء: دجاج / سماد / كلاهما
  notes?: string; // ملاحظات (مثل: يفضل دجاج 2 كغم، يسحب 500 طير، قصاب بالكرخ...)
  callStatus?: 'not_contacted' | 'called' | 'agreed' | 'busy' | 'no_answer'; // حالة الاتصال
  lastCallDate?: string; // تاريخ ووقت آخر اتصال
  createdAt: string;
  updatedAt?: string;
}

export interface AggregatedBuyerSummary {
  id: string;
  name: string;
  phone: string;
  type: 'chicken' | 'manure' | 'both';
  totalBirds: number;
  totalWeightKg: number;
  totalSpent: number;
  totalPaid: number;
  totalDebt: number;
  invoicesCount: number;
  manureSalesCount: number;
  batchesInvolved: string[]; // أسماء الوجبات التي اشترى منها
  lastPurchaseDate: string;
  callStatus?: 'not_contacted' | 'called' | 'agreed' | 'busy' | 'no_answer';
  notes?: string;
}

export interface InventoryItem {
  id: string;
  category: ExpenseCategory;
  name: string;
  quantityPurchased: number;
  quantityConsumed: number;
  quantityRemaining: number;
  unit: string;
  unitPrice: number;
  supplierName?: string;
  lastUpdated: string;
}

export interface DecisionRecord {
  id: string;
  batchId: string;
  date: string;
  ageDays: number;
  decisionTitle: string;
  reason: string;
  basedOnData: string;
  outcomeAfter24h?: string;
  outcomeAfter72h?: string;
}

export interface DailyTask {
  id: string;
  batchId: string;
  date: string;
  title: string;
  category: 'water' | 'feed' | 'environment' | 'health' | 'biosecurity' | 'records';
  completed: boolean;
  whyExplanation: string;
}

export type VaccineStatus = 
  | 'completed'       // 🟢 تم
  | 'upcoming'        // 🟡 قريب
  | 'delayed'         // 🟠 متأخر
  | 'due_unrecorded'  // 🔴 مستحق ولم يُسجل
  | 'unscheduled'     // ⚪ غير مقرر
  | 'unknown'         // ❓ غير معروف
  | 'scheduled'
  | 'skipped';

export interface VaccineScheduleItem {
  id: string;
  batchId: string;
  diseaseTarget: string; // ND, IB, IBD, AI, etc.
  diseaseTargetArabic?: string;
  vaccineName: string;
  recommendedAgeDays: number;
  route: 'ماء الشرب' | 'رش (سبراي)' | 'تقطير عين' | 'حقن عضلي / تحت الجلد' | 'وخز الجناح' | 'حقن في البيض (المفرخ)';
  actualDate?: string;
  actualAgeDays?: number;
  actualTime?: string;
  batchNumber?: string;
  company?: string;
  strain?: string;
  dosage?: string;
  administeredBy?: string;
  packageImageUrl?: string;
  status: VaccineStatus;
  whyExplanation?: string;
  isHatcheryGiven?: boolean;
  confirmedByVet?: boolean;
  cost?: number;
  notes?: string;
}

export interface HealthAdministrationLog {
  id: string;
  batchId: string;
  date: string;
  time: string;
  ageDays: number;
  category: 'vaccine' | 'vitamin' | 'anticoccidial' | 'antibiotic' | 'electrolyte' | 'disinfectant' | 'other';
  productName: string;
  activeIngredient: string;
  concentration: string;
  quantityAmount: string;
  dosage: string;
  route: string;
  reason: string;
  healthStateLinked?: string;
  administeredBy: string;
  packageImageUrl?: string;
  notes?: string;
  cost?: number;
  company?: string;
  batchNumber?: string;
  withdrawalDays?: number;
  withdrawalEndDate?: string;
  responseObserved?: 'تحسن ملحوظ' | 'استجابة جزئية' | 'دون تغير' | 'تدهور' | 'قيد المتابعة';
}

export interface HealthProductItem {
  id: string;
  tradeName: string;
  activeIngredient: string;
  concentration: string;
  company: string;
  category: 'لقاح' | 'فيتامين ومكمل' | 'مضاد كوكسيديا' | 'مضاد حيوي' | 'أملاح وإلكتروليت' | 'مطهر ومعقم';
  usePurpose: string;
  purchaseDate: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  remainingStock: number;
  withdrawalDays?: number;
  leafletUrl?: string;
  packageImageUrl?: string;
  batchId?: string;
  notes?: string;
}

export interface DiseaseMemoryRecord {
  id: string;
  batchId: string;
  diseaseName: string;
  arabicName: string;
  date: string;
  ageDays: number;
  symptoms: string[];
  casesCount: number;
  mortalityCount: number;
  treatmentGiven: string;
  productName: string;
  activeIngredient?: string;
  responseOutcome: 'تحسن ملحوظ' | 'استجابة جزئية' | 'دون استجابة' | 'تدهور' | 'تمت السيطرة';
  durationDays: number;
  notes: string;
}

export interface WeightRecord {
  id: string;
  batchId: string;
  date: string;
  ageDays: number;
  birdsWeighedCount: number;
  totalWeightGrams: number;
  averageWeightGrams: number;
  minWeightGrams: number;
  maxWeightGrams: number;
  uniformityPercent: number;
  notes?: string;
}

export interface FarmSettings {
  farmName: string;
  ownerName: string;
  currency: string; // e.g. IQD, USD
  currencySymbol: string;
  defaultBreed: BreedType;
  temperatureUnit: 'C' | 'F';
  phone?: string;
  address?: string;
}

export interface BatchFullPackage {
  shareCode?: string;
  exportedAt: string;
  sourceApp?: string;
  creatorEmail?: string;
  batch: Batch;
  dailyRecords: DailyRecord[];
  mortalities: MortalityRecord[];
  expenses: ExpenseRecord[];
  healthEvents: HealthEvent[];
  healthLogs: HealthAdministrationLog[];
  tasks: DailyTask[];
  vaccines: VaccineScheduleItem[];
  weights: WeightRecord[];
  decisions: DecisionRecord[];
  consumptions: ConsumptionRecord[];
  saleInvoices: SaleInvoice[];
  manureSales: ManureSaleRecord[];
}

export interface DailyRecordUpdateItem {
  ageDays: number;
  date?: string;
  weightGrams?: number;
  feedKg?: number;
  waterLiters?: number;
  mortalityCount?: number;
  notes?: string;
}

export interface RecordActionProposal {
  id: string;
  type:
    | 'add_mortality'
    | 'update_mortality'
    | 'add_treatment'
    | 'update_treatment'
    | 'remove_treatment'
    | 'add_health_event'
    | 'add_vaccine'
    | 'update_environment'
    | 'add_expense'
    | 'update_weight'
    | 'update_feed'
    | 'distribute_feed'
    | 'update_water'
    | 'distribute_water'
    | 'bulk_daily_update';
  title: string;
  status: 'pending' | 'applied' | 'rejected';
  data: {
    ageDays?: number;
    date?: string;
    mortalityCount?: number;
    recordedCause?: string;
    treatmentName?: string;
    oldTreatmentName?: string;
    dosage?: string;
    durationDays?: number;
    notes?: string;
    title?: string;
    symptoms?: string;
    probableDiagnosis?: string;
    treatmentPlan?: string;
    diseaseTarget?: string;
    vaccineName?: string;
    method?: string;
    status?: string;
    temp?: number;
    humidity?: number;
    expenseName?: string;
    expenseAmount?: number;
    expenseCategory?: string;
    // Weights
    averageWeightGrams?: number;
    birdsWeighedCount?: number;
    // Feed & Water
    feedIntakeKg?: number;
    waterIntakeLiters?: number;
    totalAmountDistributed?: number;
    unitName?: string;
    startAgeDays?: number;
    endAgeDays?: number;
    dailyItems?: DailyRecordUpdateItem[];
  };
}

export interface ChatMessage {
  id: string;
  batchId?: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  tags?: string[];
  actionProposal?: RecordActionProposal;
}
