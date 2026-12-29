import React, { useState } from 'react';
import { EditTreatmentModal } from './EditTreatmentModal';
import { NumberInput } from './NumberInput';
import {
  Batch,
  DailyRecord,
  VaccineScheduleItem,
  HealthAdministrationLog,
  HealthProductItem,
  DiseaseMemoryRecord,
  ExpenseRecord,
  ChatMessage
} from '../types/poultry';
import {
  DISEASES_DATABASE,
  NUTRIENTS_DATABASE,
  AGE_RISK_CALENDAR,
  DAILY_INSPECTION_CHECKLIST,
  DiseaseInfo,
  NutrientInfo
} from '../lib/healthKnowledge';
import {
  Syringe,
  Pill,
  ShieldAlert,
  ClipboardList,
  Clock,
  AlertTriangle,
  History,
  CheckCircle2,
  Calendar,
  Eye,
  Search,
  Package,
  PlusCircle,
  HelpCircle,
  ArrowRight,
  TrendingUp,
  X,
  FileText,
  Trash2,
  RotateCcw,
  Edit3,
  Sparkles,
  Activity,
  Thermometer,
  Droplets,
  Stethoscope,
  ShieldCheck,
  Bot,
  MessageSquare,
  Link
} from 'lucide-react';
import { applyOfficialVaccinesToBatch } from '../lib/storage';

interface HealthProgramViewProps {
  batch: Batch;
  records: DailyRecord[];
  vaccines: VaccineScheduleItem[];
  healthLogs: HealthAdministrationLog[];
  healthProducts: HealthProductItem[];
  diseaseMemory: DiseaseMemoryRecord[];
  expenses: ExpenseRecord[];
  chatMessages?: ChatMessage[];
  onNavigateToChat?: () => void;
  onSaveVaccine: (v: VaccineScheduleItem) => void;
  onDeleteVaccine?: (id: string) => void;
  onSaveHealthLog: (log: HealthAdministrationLog) => void;
  onDeleteHealthLog?: (id: string) => void;
  onSaveHealthProduct: (p: HealthProductItem) => void;
  onSaveDiseaseMemory: (m: DiseaseMemoryRecord) => void;
  onAddExpense: (exp: ExpenseRecord) => void;
  onShowWhyModal: (title: string, reason: string) => void;
  onUpdateDayMedication?: (ageDays: number, newMeds: string) => void;
}

export const HealthProgramView: React.FC<HealthProgramViewProps> = ({
  batch,
  records,
  vaccines,
  healthLogs,
  healthProducts,
  diseaseMemory,
  expenses,
  chatMessages = [],
  onNavigateToChat,
  onSaveVaccine,
  onDeleteVaccine,
  onSaveHealthLog,
  onDeleteHealthLog,
  onSaveHealthProduct,
  onSaveDiseaseMemory,
  onAddExpense,
  onShowWhyModal,
  onUpdateDayMedication,
}) => {
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const currentAge = lastRecord ? lastRecord.ageDays : 1;

  // Active sub-tab
  const [activeSubTab, setActiveSubTab] = useState<
    'vaccines' | 'vitamins' | 'diseases' | 'log' | 'upcoming' | 'coccidiosis' | 'history' | 'audit' | 'pharmacy' | 'reports'
  >('vaccines');

  // Modals state
  const [isGiveVaccineOpen, setIsGiveVaccineOpen] = useState(false);
  const [selectedVacToGive, setSelectedVacToGive] = useState<VaccineScheduleItem | null>(null);
  const [isAddCustomVacOpen, setIsAddCustomVacOpen] = useState(false);
  const [isAddLogOpen, setIsAddLogOpen] = useState(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isAddDiseaseOpen, setIsAddDiseaseOpen] = useState(false);
  const [isEditTreatmentOpen, setIsEditTreatmentOpen] = useState(false);
  const [selectedLogToEdit, setSelectedLogToEdit] = useState<HealthAdministrationLog | null>(null);
  const [selectedDayRecordToEdit, setSelectedDayRecordToEdit] = useState<{
    ageDays: number;
    date: string;
    currentMedications: string;
  } | null>(null);

  // Deletion confirm modal state
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    type: 'vaccine' | 'log';
    id: string;
    title: string;
  }>({
    isOpen: false,
    type: 'vaccine',
    id: '',
    title: '',
  });

  // Selected disease/vitamin for details view
  const [selectedDisease, setSelectedDisease] = useState<DiseaseInfo | null>(null);
  const [selectedNutrient, setSelectedNutrient] = useState<NutrientInfo | null>(null);

  // Custom Vaccine Form state
  const [customVacForm, setCustomVacForm] = useState({
    name: '',
    target: '',
    targetArabic: '',
    age: currentAge,
    route: 'ماء الشرب' as any,
    company: '',
    strain: '',
    whyExplanation: '',
  });

  // Give Vaccine Form state
  const [vacForm, setVacForm] = useState({
    name: '',
    target: '',
    company: '',
    strain: '',
    batchNum: '',
    time: '09:00',
    administeredBy: 'المشرف البيطري',
    dosage: 'جرعة كاملة حسب النشرة',
    route: 'ماء الشرب' as any,
    cost: 0,
    notes: '',
  });

  // Health Administration Form state
  const [logForm, setLogForm] = useState({
    category: 'vitamin' as any,
    productName: '',
    activeIngredient: '',
    concentration: '',
    quantityAmount: '',
    dosage: '',
    route: 'ماء الشرب',
    reason: '',
    administeredBy: 'المربي',
    cost: 0,
    withdrawalDays: 0,
    company: '',
    batchNumber: '',
    notes: '',
  });

  // Calculate vaccine status based on current age & records
  const getVaccineStatus = (vac: VaccineScheduleItem) => {
    if (vac.status === 'completed' || vac.actualDate) return 'completed'; // 🟢
    if (vac.isHatcheryGiven) return 'completed';
    const diff = vac.recommendedAgeDays - currentAge;
    if (diff < 0) return 'delayed'; // 🟠 متأخر
    if (diff === 0) return 'due_unrecorded'; // 🔴 مستحق اليوم ولم يسجل
    if (diff <= 2) return 'upcoming'; // 🟡 قريب
    return 'scheduled';
  };

  const completedVaccinesCount = vaccines.filter(v => v.status === 'completed' || v.actualDate).length;
  const dueOrDelayedCount = vaccines.filter(v => {
    const st = getVaccineStatus(v);
    return st === 'delayed' || st === 'due_unrecorded';
  }).length;

  // Active Withdrawal periods check
  const activeWithdrawals = healthLogs.filter(l => {
    if (!l.withdrawalDays || l.withdrawalDays <= 0) return false;
    const logDate = new Date(l.date);
    const endDate = new Date(logDate);
    endDate.setDate(logDate.getDate() + l.withdrawalDays);
    return new Date() <= endDate;
  });

  // Handle Giving Vaccine
  const handleOpenGiveVaccine = (vac: VaccineScheduleItem) => {
    setSelectedVacToGive(vac);
    setVacForm({
      name: vac.vaccineName,
      target: vac.diseaseTarget,
      company: vac.company || '',
      strain: vac.strain || '',
      batchNum: vac.batchNumber || '',
      time: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
      administeredBy: 'المشرف البيطري',
      dosage: vac.dosage || '1 جرعة / طير حسب النشرة',
      route: vac.route,
      cost: vac.cost || 0,
      notes: vac.notes || '',
    });
    setIsGiveVaccineOpen(true);
  };

  const handleConfirmGiveVaccine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVacToGive) return;
    const todayStr = new Date().toISOString().split('T')[0];

    const updatedVac: VaccineScheduleItem = {
      ...selectedVacToGive,
      status: 'completed',
      actualDate: todayStr,
      actualAgeDays: currentAge,
      actualTime: vacForm.time,
      company: vacForm.company,
      strain: vacForm.strain,
      batchNumber: vacForm.batchNum,
      administeredBy: vacForm.administeredBy,
      dosage: vacForm.dosage,
      route: vacForm.route,
      cost: vacForm.cost,
      notes: vacForm.notes,
    };
    onSaveVaccine(updatedVac);

    // Also record in Health Administration Log
    const newLog: HealthAdministrationLog = {
      id: `HLOG-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      date: todayStr,
      time: vacForm.time,
      ageDays: currentAge,
      category: 'vaccine',
      productName: vacForm.name,
      activeIngredient: vacForm.target,
      concentration: vacForm.strain || 'سلالة تحصين معتمدة',
      quantityAmount: `${batch.initialChicksCount} جرعة`,
      dosage: vacForm.dosage,
      route: vacForm.route,
      reason: `تحصين وقائي ضد ${vacForm.target}`,
      administeredBy: vacForm.administeredBy,
      company: vacForm.company,
      batchNumber: vacForm.batchNum,
      cost: vacForm.cost,
      notes: vacForm.notes,
      responseObserved: 'قيد المتابعة',
    };
    onSaveHealthLog(newLog);

    // If cost > 0, register financial expense automatically!
    if (vacForm.cost > 0) {
      onAddExpense({
        id: `EXP-VAC-${batch.id}-${Date.now()}`,
        batchId: batch.id,
        date: todayStr,
        time: vacForm.time,
        category: 'vaccine',
        itemName: `لقاح: ${vacForm.name} (${vacForm.target})`,
        quantity: 1,
        unit: 'جرعات قطيع',
        unitPrice: vacForm.cost,
        totalPrice: vacForm.cost,
        paymentStatus: 'paid',
        amountPaid: vacForm.cost,
        amountDue: 0,
        supplierName: vacForm.company || 'المذخر البيطري',
        notes: `مسجل تلقائياً من البرنامج الصحي بعمر ${currentAge} يوماً`,
      });
    }

    setIsGiveVaccineOpen(false);
    setSelectedVacToGive(null);
  };

  // Handle Health Admin Form Submit
  const handleSaveHealthLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.productName) return;
    const todayStr = new Date().toISOString().split('T')[0];
    const logTime = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });

    let endDateStr: string | undefined;
    if (logForm.withdrawalDays > 0) {
      const d = new Date();
      d.setDate(d.getDate() + Number(logForm.withdrawalDays));
      endDateStr = d.toISOString().split('T')[0];
    }

    const newLog: HealthAdministrationLog = {
      id: `HLOG-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      date: todayStr,
      time: logTime,
      ageDays: currentAge,
      category: logForm.category,
      productName: logForm.productName,
      activeIngredient: logForm.activeIngredient,
      concentration: logForm.concentration,
      quantityAmount: logForm.quantityAmount,
      dosage: logForm.dosage,
      route: logForm.route,
      reason: logForm.reason,
      administeredBy: logForm.administeredBy,
      company: logForm.company,
      batchNumber: logForm.batchNumber,
      cost: logForm.cost,
      withdrawalDays: Number(logForm.withdrawalDays) || 0,
      withdrawalEndDate: endDateStr,
      notes: logForm.notes,
      responseObserved: 'قيد المتابعة',
    };
    onSaveHealthLog(newLog);

    // Auto financial expense link
    if (logForm.cost > 0) {
      const expCat = logForm.category === 'vaccine' ? 'vaccine' : logForm.category === 'vitamin' ? 'supplements' : 'medication';
      onAddExpense({
        id: `EXP-HLOG-${batch.id}-${Date.now()}`,
        batchId: batch.id,
        date: todayStr,
        time: logTime,
        category: expCat,
        itemName: `${logForm.productName} (${logForm.activeIngredient || logForm.category})`,
        quantity: 1,
        unit: 'علبة / كورس',
        unitPrice: logForm.cost,
        totalPrice: logForm.cost,
        paymentStatus: 'paid',
        amountPaid: logForm.cost,
        amountDue: 0,
        supplierName: logForm.company || 'المذخر البيطري',
        notes: `تسجيل علاجي / وقائي مباشر من السجل الصحي بعمر ${currentAge} يوماً`,
      });
    }

    setIsAddLogOpen(false);
  };

  const handleCreateCustomVaccineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customVacForm.name || !customVacForm.target) return;
    const newVac: VaccineScheduleItem = {
      id: `VAC-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      vaccineName: customVacForm.name,
      diseaseTarget: customVacForm.target,
      diseaseTargetArabic: customVacForm.targetArabic || customVacForm.target,
      recommendedAgeDays: Number(customVacForm.age) || currentAge,
      route: customVacForm.route,
      company: customVacForm.company,
      strain: customVacForm.strain,
      status: 'scheduled',
      whyExplanation: customVacForm.whyExplanation || 'لقاح مخصص أضيف بواسطة المربي لبرنامج الوجبة.',
    };
    onSaveVaccine(newVac);
    setIsAddCustomVacOpen(false);
    setCustomVacForm({
      name: '',
      target: '',
      targetArabic: '',
      age: currentAge,
      route: 'ماء الشرب',
      company: '',
      strain: '',
      whyExplanation: '',
    });
  };

  const handleExecuteDelete = () => {
    if (deleteConfirm.type === 'vaccine' && onDeleteVaccine) {
      onDeleteVaccine(deleteConfirm.id);
    } else if (deleteConfirm.type === 'log' && onDeleteHealthLog) {
      onDeleteHealthLog(deleteConfirm.id);
    }
    setDeleteConfirm({ isOpen: false, type: 'vaccine', id: '', title: '' });
  };

  // ============================================================
  // 🧠 INTELLIGENT INFERENCE ENGINE: Linking Records, Chat & Administration
  // ============================================================
  const recentChat = (chatMessages || []).filter(
    (m) => !m.id.startsWith('BOT-ERR') && !m.text.includes('حدث خطأ أثناء معالجة')
  ).slice(-20);
  const userChatTexts = recentChat.filter((m) => m.sender === 'user').map((m) => m.text).join(' ');
  const allChatTexts = recentChat.map((m) => m.text).join(' ');
  const lastUserMsg = [...recentChat].reverse().find((m) => m.sender === 'user')?.text || '';

  // 1. Detect active symptoms and topics from chat
  const chatSignals = {
    coccidiosis:
      /إسهال|دم|مدمم|برتقالي|كوكسيديا|زرق مدمم|إيميريا|تولترازوريل|ديكلازوريل|أمبروليوم|سلفا|فيتامين k/i.test(
        userChatTexts
      ) || /كوكسيديا|إيميريا|دم في الزرق|تولترازوريل/i.test(allChatTexts),
    heatStress:
      /حرارة|حارة|لهث|تلهث|صهد|إجهاد حراري|حر شديد|شرب ماء زائد|فيتامين c|باراسيتامول/i.test(userChatTexts) ||
      /إجهاد حراري|قلاء تنفسي|حرارة القاعة/i.test(allChatTexts),
    respiratory:
      /خخشة|خنفرة|صوت تنفسي|عطاس|عطس|سعال|صوت خشن|تنفس|ورم عين|حشرجة|صوت ضفادع|شخير|برونكايتس|ib|مايكوبلازما|crd|تايلوزين|دوكسي|كولستين|منثول/i.test(
        userChatTexts
      ) || /التهاب شعب|أكياس هوائية|صوت تنفسي|عطاس|خنفرة|حشرجة/i.test(allChatTexts),
    enteritis:
      /التهاب أمعاء|كلوستريديا|زرق بني|إسهال رغوي|إسهال مائي|سوء هضم|أحماض عضوية|علف غير مهضوم|تخمر/i.test(
        userChatTexts
      ) || /كلوستريديا|التهاب أمعاء نخري|dysbacteriosis/i.test(allChatTexts),
    gumboro:
      /جمبورو|نقر المجمع|ريش منتفش|فابريشيا|bursal|زرق أبيض جيري/i.test(userChatTexts) ||
      /مرض الجمبورو|التهاب الجراب|ibd/i.test(allChatTexts),
    newcastle:
      /نيوكاسل|التواء رقبة|شلل|رجفة|زرق أخضر/i.test(userChatTexts) ||
      /شبه طاعون|نيوكاسل عصبي|nd/i.test(allChatTexts),
    locomotor:
      /كساح|عرج|ما تكدر توكف|ما تمشي|رجلين|مفاصل|لين عظام|نقص كالسيوم/i.test(userChatTexts) ||
      /كساح|لين عظام|انزلاق وتر/i.test(allChatTexts),
    mycotoxins:
      /سموم|سموم فطرية|كبد|كلى|غسيل|منشط كبد|علف معفن|تغيير علف|سموم الأعلاف/i.test(userChatTexts) ||
      /سموم فطرية|تضخم كبد|غسيل كلى/i.test(allChatTexts),
    feedChangeOrIssue:
      /تغيير علف|تبديل علف|نامي|ناهي|بادي|ما ياكل|ما تاكل|قلة علف|تراجع العلف|شهية ضعيفة/i.test(userChatTexts),
    waterIssue:
      /ما يشرب|ما تشرب|شرب ماء زائد|ماء قليل|انسداد نبل|ضغط الماء/i.test(userChatTexts),
    mortality:
      /(سجل|مات|هلاكات|نفوق)\s*(\d+)?/i.test(userChatTexts) ||
      /نفوق مفاجئ|موت طيور/i.test(allChatTexts),
    vitaminInquiry:
      /فيتامين|فيتامينات|احسن فيتامين|شنو انطي|شنو انطيه|شنو ياخذ|منشط|مقوي|احماض امينية|رافع مناعة/i.test(
        userChatTexts
      ),
    vaccineInquiry:
      /لقاح|تحصين|لقاحات|شوكت القح|تلقيح|موعد اللقاح|لقاح نيوكاسل|لقاح جمبورو/i.test(userChatTexts),
    growthOrWeight:
      /وزن|ضعيف|ما يكبر|ناعم|صغير|تحويل|fcr|تفاوت اوزان|نمو بطيء/i.test(userChatTexts),
    lethargyOrDepression:
      /خمول|كمصان|نايم|كسول|ما يتحرك|منكوش|تعبان/i.test(userChatTexts),
  };

  // 2. Detect what has ALREADY BEEN GIVEN or MENTIONED AS ADMINISTERED
  const recentlyGivenLogs = healthLogs.filter((l) => Math.abs(l.ageDays - currentAge) <= 3);
  const givenVitC =
    recentlyGivenLogs.some(
      (l) => l.category === 'vitamin' && /C|أسكوربيك|اسكوربيك/i.test(l.productName + ' ' + l.activeIngredient)
    ) || /عطيت فيتامين (C|سي)|أعطينا فيتامين (C|سي)|نطينا فيتامين (C|سي)/i.test(userChatTexts);
  const givenAntibiotic =
    recentlyGivenLogs.some((l) => l.category === 'antibiotic') ||
    /عطيت مضاد|أعطينا مضاد|نطينا مضاد/i.test(userChatTexts);
  const givenCoccidiostat =
    recentlyGivenLogs.some((l) =>
      /تولترازوريل|ديكلازوريل|سلفا|أمبيد|كوكسيديا/i.test(l.productName + ' ' + l.activeIngredient)
    ) || /عطيت دوى كوكسيديا|أعطينا علاج كوكسيديا|نطينا علاج كوكسيديا/i.test(userChatTexts);
  const givenLiverKidney =
    recentlyGivenLogs.some((l) => /كبد|كلى|سموم/i.test(l.productName + ' ' + l.reason)) ||
    /عطيت منشط كبد|أعطينا غسيل كلى|نطينا مضاد سموم/i.test(userChatTexts);
  const givenVitE = recentlyGivenLogs.some((l) => /E|سيلينيوم/i.test(l.productName + ' ' + l.activeIngredient));
  const recentCompletedVac = vaccines.find(
    (v) =>
      (v.status === 'completed' || v.actualDate) &&
      Math.abs((v.actualAgeDays || v.recommendedAgeDays) - currentAge) <= 2
  );

  // 3. Central Chat & Farm Deduction Protocol
  const deduceChatAndFlockState = () => {
    // If respiratory issues detected in chat
    if (chatSignals.respiratory) {
      return {
        hasActiveTopic: true,
        issueKey: 'respiratory' as const,
        badgeText: 'متزامن مع الدردشة: طوارئ تنفسية',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/50',
        headline: 'أعراض تنفسية وحشرجة/عطاس (CRD / IB / سوء تهوية)',
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد نقاش حول أصوات خنفرة، عطاس، شخير أو حشرجة تنفسية.',
        flockStateDeduction: `اشتباه بتهيج الأكياس الهوائية والتهاب الشعب لعمر ${currentAge} يوماً نتيجة تذبذب التهوية أو عدوى ميكروبلازما/برونكايتس.`,
        recommendedProduct: 'Menthol & Eucalyptus Essential Oils (موسع شعب وزيوت طيارة)',
        activeIngredient: 'Menthol + Eucalyptus Essential Oils',
        dosageGuide: '1 مل لكل 2 لتر ماء شرب لمدة 3 أيام، مع رش رذاذي خفيف بالقاعة مساءً',
        durationText: '3 أيام متتالية',
        whyThisMatchesAgeAndChat: `في عمر ${currentAge} يوماً، نمو الرئتين لا يواكب الزيادة السريعة في حجم العضلات؛ الزيوت العطرية تذيب المخاط المتراكم وتفتح القصبات دون إجهاد كلوي.`,
        fieldWarning: '⚠️ تحذير وقائي حاسم: يُمنع منعاً باتاً إعطاء أي لقاح حي بالرش أثناء وجود أصوات تنفسية بالقاعة منعاً لرد الفعل القاتل.',
        actionTitle: 'تسجيل موسع الشعب بالماء في السجل',
        actionPayload: {
          productName: 'مستخلص الزيوت العطرية (المنثول والأوكالبتوس)',
          category: 'supplement' as const,
          activeIngredient: 'Menthol + Eucalyptus Essential Oils',
          dosage: '1 مل / 2 لتر ماء',
          reason: `تلطيف وتنظيف الجهاز التنفسي بناءً على محادثة الخبير (عمر ${currentAge} يوماً)`,
        },
      };
    }

    // If coccidiosis detected in chat
    if (chatSignals.coccidiosis) {
      if (givenCoccidiostat) {
        return {
          hasActiveTopic: true,
          issueKey: 'coccidiosis' as const,
          badgeText: 'متزامن مع الدردشة: متابعة الكوكسيديا',
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
          headline: 'متابعة ما بعد مضاد الكوكسيديا: وقف النزف وترميم الأمعاء',
          chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد إعطاء علاج للكوكسيديا المعوية في المحادثة.',
          flockStateDeduction: `القطيع في مرحلة التعافي المعوي بعد أخذ جرعة مضاد الكوكسيديا؛ الأولوية الآن منع النزف الداخلي وتجفيف الفرشة.`,
          recommendedProduct: 'Vitamin K3 + أحماض عضوية خفيفة',
          activeIngredient: 'Menadione Sodium Bisulfite (Vit K3)',
          dosageGuide: '1 غرام فيتامين K3 لكل لتر ماء لمدة يومين، يعقبه ماء نقي',
          durationText: '48 ساعة',
          whyThisMatchesAgeAndChat: `تم أخذ العلاج الكيميائي؛ تكراره يسبب تسمماً كلوياً، بينما فيتامين K3 يوقف النزف الشعيري في جدار الأمعاء.`,
          fieldWarning: '⚠️ تقليب النشارة المبللة تحت خطوط الماء فوراً لمنع تحوصل البويضات وإعادة العدوى.',
          actionTitle: 'تسجيل فيتامين K3 في السجل الصحي',
          actionPayload: {
            productName: 'فيتامين K3',
            category: 'supplement' as const,
            activeIngredient: 'Menadione (Vit K3)',
            dosage: '1 جم / لتر ماء',
            reason: `وقف النزف المعوي بعد علاج الكوكسيديا (عمر ${currentAge} يوماً)`,
          },
        };
      } else {
        return {
          hasActiveTopic: true,
          issueKey: 'coccidiosis' as const,
          badgeText: 'متزامن مع الدردشة: طوارئ كوكسيديا',
          badgeColor: 'bg-red-500/20 text-red-300 border-red-500/50',
          headline: 'زرق مدمم ومخاط برتقالي (اشتباه كوكسيديا معوية حادة)',
          chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد شكوى بظهور براز برتقالي أو مدمم بالدردشة.',
          flockStateDeduction: `إصابة نشطة بإيميريا الأمعاء (Eimeria tenella / acervulina) لعمر ${currentAge} يوماً تؤدي لتهتك بطانة الأمعاء.`,
          recommendedProduct: 'Toltrazuril 2.5% + فيتامين K3',
          activeIngredient: 'Toltrazuril 2.5% + Menadione',
          dosageGuide: '1 مل تولترازوريل + 1 جم فيتامين K3 لكل لتر ماء شرب لمدة 48 ساعة متواصلة',
          durationText: '48 ساعة',
          whyThisMatchesAgeAndChat: `التولترازوريل يقضي على جميع أطوار الإيميريا داخل خلايا الأمعاء، وفيتامين K3 يوقف النزف فوراً ويمنع فقر الدم.`,
          fieldWarning: '⚠️ تأكد من خلو العلف من مضادات الكوكسيديا العلفية، وافحص فترة السحب قبل التسويق.',
          actionTitle: 'تسجيل علاج الكوكسيديا في السجل الآن',
          actionPayload: {
            productName: 'تولترازوريل 2.5% + فيتامين K3',
            category: 'medication' as const,
            activeIngredient: 'Toltrazuril 2.5% + Vit K3',
            dosage: '1 مل / لتر ماء لمدة يومين',
            reason: `علاج الكوكسيديا بناءً على استشارة الدردشة (عمر ${currentAge} يوماً)`,
          },
        };
      }
    }

    // If heat stress detected in chat
    if (chatSignals.heatStress) {
      return {
        hasActiveTopic: true,
        issueKey: 'heat_stress' as const,
        badgeText: 'متزامن مع الدردشة: إجهاد حراري',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
        headline: 'إجهاد حراري ولهاث القطيع (Heat Stress & Electrolyte Imbalance)',
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد شكوى بارتفاع حرارة القاعة ولهاث الطيور.',
        flockStateDeduction: `ارتفاع درجة حرارة جسم الطائر ولهاثه يسبب قلاءً تنفسياً (فقدان CO2) واختلال توازن أيونات الصوديوم والبوتاسيوم.`,
        recommendedProduct: 'Vitamin C + أملاح إلكترولايت متزنة (Na/K/Cl)',
        activeIngredient: 'Ascorbic Acid + Electrolytes',
        dosageGuide: '1 غرام فيتامين C لكل 2 لتر ماء شرب صباحاً (من 8 ص حتى 1 ظهراً) قبل ذروة الظهر',
        durationText: 'أيام موجة الحر',
        whyThisMatchesAgeAndChat: `فيتامين C يقلل إفراز هرمون الكورتيكوستيرون المسبب للإجهاد، والأملاح تعوض ما يفقده الطائر باللهاث السريع.`,
        fieldWarning: '⚠️ ارفع خطوط العلف وقت الظهيرة (12-4 عصراً) لتفادي الحرارة الناتجة عن هضم البروتين، وشغل أقصى سرعة هواء.',
        actionTitle: 'تسجيل فيتامين C والأملاح في السجل',
        actionPayload: {
          productName: 'فيتامين C + أملاح إلكترولايت',
          category: 'vitamin' as const,
          activeIngredient: 'Ascorbic Acid + Na/K',
          dosage: '1 جم / 2 لتر ماء صباحاً',
          reason: `مقاومة الإجهاد الحراري بناءً على محادثة الخبير (عمر ${currentAge} يوماً)`,
        },
      };
    }

    // If Gumboro / Viral detected in chat
    if (chatSignals.gumboro) {
      return {
        hasActiveTopic: true,
        issueKey: 'gumboro' as const,
        badgeText: 'متزامن مع الدردشة: اشتباه جمبورو',
        badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
        headline: 'اشتباه بمرض الجمبورو الفيروسي (IBD / حماية الجهاز المناعي والكلوي)',
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد نقاش حول نفوق صاعد، نقر مجمع، كسل، أو زرق أبيض جيري.',
        flockStateDeduction: `اشتباه بهجوم فيروسي على غدة فابريشيا مع احتقان كلوي حاد وترسبات يورات لعمر ${currentAge} يوماً.`,
        recommendedProduct: 'غسيل كلى ومدرات بول خفيفة + فيتامين C وأملاح ترطيب',
        activeIngredient: 'Kidney Flusher + Vitamin C + Electrolytes',
        dosageGuide: '1 مل غسيل كلى + 1 جم فيتامين C لكل لتر ماء شرب، مع حظر تام للمضادات الحيوية',
        durationText: '3 إلى 4 أيام',
        whyThisMatchesAgeAndChat: `الجمبورو يسبب التهاباً كلوياً شديداً؛ وأي مضاد حيوي يفاقم فشل الكلى ويرفع الهلاكات، بينما غسيل الكلى والترطيب يغسل اليورات.`,
        fieldWarning: '⚠️ عزل القاعة، ومنع أي تحصين حي حالياً، ومراقبة التهوية دون إحداث تيارات باردة.',
        actionTitle: 'تسجيل غسيل الكلى في السجل',
        actionPayload: {
          productName: 'غسيل كلى ومدر بول + فيتامين C',
          category: 'supplement' as const,
          activeIngredient: 'Kidney Flusher + Vit C',
          dosage: '1 مل / لتر ماء',
          reason: `دعم كلوي ضد اشتباه الجمبورو بناءً على محادثة الخبير (عمر ${currentAge} يوماً)`,
        },
      };
    }

    // If Enteritis / Clostridia detected in chat
    if (chatSignals.enteritis) {
      return {
        hasActiveTopic: true,
        issueKey: 'enteritis' as const,
        badgeText: 'متزامن مع الدردشة: التهاب أمعاء',
        badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
        headline: 'التهاب الأمعاء وسوء الهضم والإسهال البني الرغوي (Enteritis / Clostridia)',
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد نقاش حول إسهال مائي أو براز بني رغوي وسوء تحويل علف.',
        flockStateDeduction: `اضطراب الفلورا الميكروبية بالأمعاء ونشاط بكتيريا الكلوستريديا اللاهوائية لعمر ${currentAge} يوماً.`,
        recommendedProduct: 'أحماض عضوية سائلة (Organic Acids Blend) + منشط كبد',
        activeIngredient: 'Formic, Propionic, Lactic Acids',
        dosageGuide: '1 مل أحماض عضوية لكل لتر ماء شرب لمدة 3 أيام لخفض حموضة الأمعاء (pH 4.5)',
        durationText: '3 أيام متتالية',
        whyThisMatchesAgeAndChat: `الأحماض العضوية تخفض pH الأمعاء مما يمنع نمو الكلوستريديا والسالمونيلا وينشط البكتيريا النافعة دون إحداث مناعة دوائية.`,
        fieldWarning: '⚠️ فحص رطوبة الفرشة وتعقيم وتطهير خطوط الماء بانتظام.',
        actionTitle: 'تسجيل الأحماض العضوية في السجل',
        actionPayload: {
          productName: 'أحماض عضوية سائلة + منشط كبد',
          category: 'supplement' as const,
          activeIngredient: 'Organic Acids Blend',
          dosage: '1 مل / لتر ماء',
          reason: `علاج التهاب الأمعاء وتطهير الهضم بناءً على استشارة الدردشة`,
        },
      };
    }

    // If Mycotoxins or Feed change detected in chat
    if (chatSignals.mycotoxins || chatSignals.feedChangeOrIssue) {
      return {
        hasActiveTopic: true,
        issueKey: 'mycotoxins_liver' as const,
        badgeText: 'متزامن مع الدردشة: كبد وسموم فطرية',
        badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/50',
        headline: 'تغيير العلف وحماية الكبد والكلى ومكافحة السموم الفطرية',
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد نقاش حول تغيير تركيبة العلف، ضعف سحب العلف، أو تنشيط الكبد.',
        flockStateDeduction: `عبء استقلابي على أنسجة الكبد أثناء التحول العلفي أو اشتباه برطوبة العلف وسموم فطرية كامنة لعمر ${currentAge} يوماً.`,
        recommendedProduct: 'منشط كبد وغسيل كلى بيولوجي + مضاد سموم فطرية',
        activeIngredient: 'Carnitine, Betaine, Sorbitol, Artichoke & Yeast Extract',
        dosageGuide: '1 مل / لتر ماء شرب لمدة 48 إلى 72 ساعة',
        durationText: '3 أيام',
        whyThisMatchesAgeAndChat: `يحفز إفراز العصارة الصفراوية لتفكيك الدهون ويحمي الكبد من التسمم ويسرع العودة لسحب العلف الطبيعي.`,
        fieldWarning: '⚠️ تدرج بخلط العلف 70/30 ثم 50/50 ثم 30/70 على مدار يومين لتفادي صدمة الأمعاء.',
        actionTitle: 'تسجيل منشط الكبد في السجل',
        actionPayload: {
          productName: 'منشط كبد وغسيل كلى ومضاد سموم',
          category: 'supplement' as const,
          activeIngredient: 'Carnitine, Sorbitol, Choline',
          dosage: '1 مل / لتر ماء',
          reason: `دعم الكبد والكلى أثناء تغيير العلف بناءً على محادثة الخبير`,
        },
      };
    }

    // If Locomotor / Legs detected in chat
    if (chatSignals.locomotor) {
      return {
        hasActiveTopic: true,
        issueKey: 'locomotor' as const,
        badgeText: 'متزامن مع الدردشة: مشاكل أرجل',
        badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50',
        headline: 'دعم الهيكل العظمي ومقاومة الكساح والعرج (Locomotor Support)',
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد نقاش حول كساح، صعوبة حركة، عرج، أو التواء أوتار.',
        flockStateDeduction: `الزيادة العضلية السريعة تتجاوز سرعة تكلس العظام أو نقص وظيفي في امتصاص الكالسيوم وفيتامين D3 لعمر ${currentAge} يوماً.`,
        recommendedProduct: 'Vitamin AD3E + كالسيوم وفوسفور سائل متزن',
        activeIngredient: 'Vitamin A, D3, E + Ca/P Chelated',
        dosageGuide: '1 مل / لتر ماء شرب لمدة 3 أيام متتالية',
        durationText: '3 أيام',
        whyThisMatchesAgeAndChat: `فيتامين D3 بصورته النشطة هو المنظم لترسيب الكالسيوم في العظام ومنع انزلاق الوتر (Perosis).`,
        fieldWarning: '⚠️ تطبيق 4 إلى 6 ساعات إظلام ليلي يومياً لمنح مفاصل الطائر راحة وإتاحة الفرصة لتكلس العظام.',
        actionTitle: 'تسجيل فيتامين AD3E والكالسيوم في السجل',
        actionPayload: {
          productName: 'فيتامين AD3E + كالسيوم فوسفور',
          category: 'vitamin' as const,
          activeIngredient: 'Vitamin AD3E + Ca/P',
          dosage: '1 مل / لتر ماء',
          reason: `دعم عظام وأرجل القطيع بناءً على محادثة الخبير`,
        },
      };
    }

    // If User asked in Chat about Vitamins / What to give now
    if (chatSignals.vitaminInquiry) {
      const vitName =
        currentAge <= 4
          ? 'Vitamin AD3E + Electrolytes (فيتامين استقبال وترطيب)'
          : currentAge <= 12
          ? 'Vitamin B-Complex + Choline (مجموعة فيتامينات B لتنشيط الأيض)'
          : currentAge <= 20
          ? 'منشط كبد وغسيل كلى + Vitamin K3 (أثناء التحول العلفي والوقاية المعوية)'
          : currentAge <= 28
          ? 'Vitamin E + Selenium (رافع مناعة ومقوي عضلات الصدر)'
          : 'Vitamin C + أملاح متزنة (مضاد إجهاد وتبريد)';

      const vitActive =
        currentAge <= 4
          ? 'Vitamin A, D3, E + Electrolytes'
          : currentAge <= 12
          ? 'B1, B2, B6, B12, Niacin, Choline'
          : currentAge <= 20
          ? 'Sorbitol, Carnitine, Menadione (Vit K3)'
          : currentAge <= 28
          ? 'Alpha-Tocopherol + Sodium Selenite'
          : 'Ascorbic Acid (Vit C)';

      const vitDose =
        currentAge <= 4
          ? '1 مل / لتر ماء شرب لمدة 8 ساعات يومياً'
          : currentAge <= 12
          ? '0.5 إلى 1 مل / لتر ماء لمدة يومين'
          : currentAge <= 20
          ? '1 مل / لتر ماء لمدة 48 ساعة متواصلة'
          : currentAge <= 28
          ? '1 غرام / 2 لتر ماء لمدة يومين'
          : '1 غرام / 2 لتر ماء صباحاً';

      const vitWhy =
        currentAge <= 4
          ? `عمر ${currentAge} أيام يحتاج لدعم الأغشية المخاطية وسرعة التئام السرة وامتصاص كيس المح.`
          : currentAge <= 12
          ? `عمر ${currentAge} يوماً مرحلة التأسيس العصبي والهضمي؛ فيتامين B يرفع كفاءة هضم بروتين العلف البادئ.`
          : currentAge <= 20
          ? `عمر ${currentAge} يوماً يتزامن مع ذروة التحول العلفي وخطر نزف الكوكسيديا؛ منشط الكبد وفيتامين K3 يحميان الأعضاء الحيوية.`
          : currentAge <= 28
          ? `عمر ${currentAge} يوماً يمثل طفرة الوزن العضلي؛ فيتامين E مع السيلينيوم يمنع ضمور العضلات ويدعم المناعة الليمفاوية.`
          : `عمر ${currentAge} يوماً يقترب من التسويق؛ فيتامين C يخفف الإجهاد الحراري دون ترك أي متبقيات كيميائية.`;

      return {
        hasActiveTopic: true,
        issueKey: 'vitamin_tailored' as const,
        badgeText: 'متزامن مع الدردشة: استفسار الفيتامين الأنسب',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        headline: `الفيتامين والمكمل الأنسب بيطرياً لعمر ${currentAge} يوماً: ${vitName}`,
        chatSummary: lastUserMsg ? `استفسار بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'سألت بالدردشة عن أفضل فيتامين أو مكمل لتقديمه للقطيع الآن.',
        flockStateDeduction: `تم تحليل عمر القطيع (${currentAge} يوماً) واستنتاج أفضل فيتامين فسيولوجي يتوافق مع مرحلة النمو الحالية بدقة علمية.`,
        recommendedProduct: vitName,
        activeIngredient: vitActive,
        dosageGuide: vitDose,
        durationText: '48 إلى 72 ساعة',
        whyThisMatchesAgeAndChat: vitWhy,
        fieldWarning: '⚠️ قدم الفيتامين في ماء فاتر نظيف خالٍ من الكلور لضمان عدم تكسر المادة الفعالة.',
        actionTitle: 'تسجيل الفيتامين في السجل الصحي',
        actionPayload: {
          productName: vitName,
          category: 'vitamin' as const,
          activeIngredient: vitActive,
          dosage: vitDose,
          reason: `تقديم الفيتامين الأنسب لعمر ${currentAge} يوماً بناءً على محادثة الخبير`,
        },
      };
    }

    // If User asked in Chat about Vaccines / Vaccination Schedule
    if (chatSignals.vaccineInquiry) {
      const upcomingVac = vaccines.find((v) => {
        if (v.status === 'completed' || v.actualDate || v.isHatcheryGiven) return false;
        return v.recommendedAgeDays >= currentAge - 1;
      });

      return {
        hasActiveTopic: true,
        issueKey: 'vaccine_status' as const,
        badgeText: 'متزامن مع الدردشة: استفسار التحصينات',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
        headline: upcomingVac
          ? `التحصين المستحق الأقرب لقطيعك: ${upcomingVac.vaccineName} (عمر ${upcomingVac.recommendedAgeDays} يوماً)`
          : `برنامج التحصينات لعمر ${currentAge} يوماً مكتمل ولا يوجد لقاح مستحق اليوم`,
        chatSummary: lastUserMsg ? `استفسار بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد استفسار بالدردشة حول اللقاحات ومواعيد التحصين المناسبة.',
        flockStateDeduction: upcomingVac
          ? `القطيع بعمر ${currentAge} يوماً يقترب من موعد لقاح ${upcomingVac.vaccineName} ضد مرض ${upcomingVac.diseaseTargetArabic || upcomingVac.diseaseTarget}.`
          : `تم استيفاء اللقاحات الرئيسية لهذا العمر؛ التركيز الآن على الأمن الحيوي ودعم المناعة الذاتية.`,
        recommendedProduct: upcomingVac ? upcomingVac.vaccineName : 'ماء نقي + رافع مناعة دوري (E-Selenium)',
        activeIngredient: upcomingVac ? upcomingVac.vaccineName : 'Vitamin E + Selenium',
        dosageGuide: upcomingVac
          ? `جرعة لكل طير بطريقة (${upcomingVac.route}) مع حظر الكلور تماماً`
          : '0.5 مل / لتر ماء لدعم المناعة',
        durationText: upcomingVac ? 'جرعة واحدة' : 'يومان',
        whyThisMatchesAgeAndChat: upcomingVac
          ? `توقيت مدروس لمواجهة هبوط المناعة الأمية وتكوين مناعة نشطة طويلة الأمد.`
          : `تجنب الإفراط في اللقاحات دون جدول مبرر منعاً للضغط المناعي على جراب فابريشيا.`,
        fieldWarning: '⚠️ تأكد من تبريد ثلاجة حفظ اللقاح (2-8°م) واستخدام حليب فرز مجفف (2 جم/لتر) لتحييد شوائب الماء.',
        actionTitle: upcomingVac ? 'تسجيل إعطاء اللقاح في السجل' : 'تسجيل رافع المناعة في السجل',
        actionPayload: {
          productName: upcomingVac ? upcomingVac.vaccineName : 'فيتامين E + سيلينيوم',
          category: upcomingVac ? ('vaccine' as const) : ('vitamin' as const),
          activeIngredient: upcomingVac ? upcomingVac.vaccineName : 'Vit E + Se',
          dosage: upcomingVac ? 'جرعة واحدة' : '0.5 مل / لتر ماء',
          reason: `متابعة برنامج التحصين بناءً على محادثة المستشار لعمر ${currentAge} يوماً`,
        },
      };
    }

    // If User asked about growth / weak weight / FCR
    if (chatSignals.growthOrWeight) {
      return {
        hasActiveTopic: true,
        issueKey: 'growth_support' as const,
        badgeText: 'متزامن مع الدردشة: دعم الوزن والتحويل',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        headline: `برنامج تحسين معامل التحويل الغذائي (FCR) وزيادة الوزن لعمر ${currentAge} يوماً`,
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد نقاش حول أوزان القطيع، معامل التحويل، أو الرغبة في تحسين سحب العلف.',
        flockStateDeduction: `الهدف لعمر ${currentAge} يوماً هو تنشيط إنزيمات الهضم ورفع كفاءة امتصاص البروتين دون التسبب بإسهالات.`,
        recommendedProduct: 'مزيج أحماض عضوية + إنزيمات هاضمة وبروبيوتيك',
        activeIngredient: 'Organic Acids + Protease & Amylase Enzymes',
        dosageGuide: '1 مل / لتر ماء شرب بالتناوب مع ماء صافٍ، مع إفراغ المعالف نصف ساعة يومياً لتشجيع الشهية',
        durationText: '3 أيام متتالية',
        whyThisMatchesAgeAndChat: `الأحماض العضوية تنشط إنزيم الببسين بالمعدة الغدية وتقتل بكتيريا التخمر الضارة مما يرفع امتصاص العلف بمعدل 5-8%.`,
        fieldWarning: '⚠️ تجنب وضع أي دهون أو زيوت رديئة في العلف، واضبط الإظلام لـ 4 ساعات ليلاً لتحسين إفراز هرمون النمو.',
        actionTitle: 'تسجيل منشط الهضم في السجل',
        actionPayload: {
          productName: 'أحماض عضوية وإنزيمات هاضمة',
          category: 'supplement' as const,
          activeIngredient: 'Enzymes & Organic Acids',
          dosage: '1 مل / لتر ماء',
          reason: `تحسين الهضم وسحب العلف لعمر ${currentAge} يوماً بناءً على محادثة الخبير`,
        },
      };
    }

    // If User mentioned lethargy / depression / sick birds
    if (chatSignals.lethargyOrDepression) {
      return {
        hasActiveTopic: true,
        issueKey: 'lethargy' as const,
        badgeText: 'متزامن مع الدردشة: خمول وتراجع نشاط',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        headline: `تنشيط القطيع وفحص مسببات الخمول والانكماش لعمر ${currentAge} يوماً`,
        chatSummary: lastUserMsg ? `شكوى بالدردشة: "${lastUserMsg.slice(0, 75)}..."` : 'تم رصد شكوى بخمول الطيور أو قلة حركتها في القاعة.',
        flockStateDeduction: `الخمول مؤشر مبكر قد يسبق الأعراض التنفسية أو المعوية؛ يتطلب فحص حرارة الفرشة وضغط خطوط المياه فوراً.`,
        recommendedProduct: 'Vitamin B-Complex + محاليل إلكترولايت وسكر عنب (Dextrose)',
        activeIngredient: 'B-Complex + Electrolytes + Dextrose',
        dosageGuide: '1 مل فيتامين B + 2 جم سكر عنب لكل لتر ماء شرب لمدة 12 ساعة لتنشيط طاقة الطيور',
        durationText: '24 إلى 48 ساعة',
        whyThisMatchesAgeAndChat: `يوفر طاقة فورية سريعة الامتصاص تنشط الدورة الدموية وتعيد حيوية الطيور للمشي نحو المساقي والمعالف.`,
        fieldWarning: '⚠️ افحص مستوى غاز الأمونيا في القاعة؛ فارتفاعه فوق 20 ppm هو السبب الأول لخمول الطيور وحرقة عيونها.',
        actionTitle: 'تسجيل محاليل التنشيط في السجل',
        actionPayload: {
          productName: 'فيتامين B-Complex + إلكترولايت',
          category: 'vitamin' as const,
          activeIngredient: 'B-Complex + Electrolytes',
          dosage: '1 مل / لتر ماء',
          reason: `تنشيط القطيع ضد الخمول بناءً على محادثة الخبير البيطري`,
        },
      };
    }

    // Default: Stable / Preventive alignment
    return {
      hasActiveTopic: false,
      issueKey: 'stable' as const,
      badgeText: 'مستنتج من المحادثة: قطيع مستقر',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      headline: `برنامج الرعاية الوقائية المخصص لعمر ${currentAge} يوماً`,
      chatSummary: recentChat.length > 0 ? 'المحادثات السابقة تشير إلى استقرار سريري عام دون أي شكوى مرضية طارئة.' : 'لم تُسجل شكوى طارئة بالدردشة؛ البرنامج الوقائي يسير وفق الدليل العلمي.',
      flockStateDeduction: `القطيع يسير بشكل متوازن وفق معايير سلالة ${batch.breed} لعمر ${currentAge} يوماً.`,
      recommendedProduct: currentAge <= 4 ? 'Vitamin AD3E + ترطيب استقبال' : currentAge <= 12 ? 'Vitamin B-Complex' : currentAge <= 20 ? 'منشط كبد وغسيل كلى' : currentAge <= 28 ? 'Vitamin E + Selenium' : 'ماء نقي 100% (أمان حيوي)',
      activeIngredient: currentAge <= 4 ? 'AD3E' : currentAge <= 12 ? 'B-Complex' : currentAge <= 20 ? 'Carnitine/Sorbitol' : currentAge <= 28 ? 'Vit E + Se' : 'Clean Water',
      dosageGuide: currentAge > 28 ? 'ماء شرب نقي ومعقم بدون إضافات' : '0.5 إلى 1 مل / لتر ماء لمدة يومين',
      durationText: 'جرعة داعمة دورية',
      whyThisMatchesAgeAndChat: `في عمر ${currentAge} يوماً، التركيز الأساسي هو متابعة التحصينات والتهوية الجيدة والتغذية السليمة دون هدر الأدوية.`,
      fieldWarning: 'تجنب وضع أي مضادات حيوية بالماء دون وجود تشخيص بيطري مؤكد بمرض بكتيري.',
      actionTitle: 'تسجيل في السجل الصحي',
      actionPayload: {
        productName: currentAge <= 4 ? 'فيتامين AD3E' : currentAge <= 18 ? 'منشط كبد وغسيل كلى' : 'فيتامين E + سيلينيوم',
        category: 'vitamin' as const,
        activeIngredient: 'Multivitamin',
        dosage: '0.5 مل / لتر ماء',
        reason: `برنامج وقائي داعم لعمر ${currentAge} يوماً`,
      },
    };
  };

  const chatDeduction = deduceChatAndFlockState();

  // 1. Intelligent calculation: Nearest Age & Condition Recommendation
  const calculateAgeIntervention = () => {
    const recentRecords = records.slice(-5);
    const latest = records.length > 0 ? records[records.length - 1] : undefined;

    const heatStressed = recentRecords.some((r) => r.temperatureMax >= 31) || chatSignals.heatStress;
    const wetLitter = recentRecords.some((r) => r.litterCondition === 'caked' || r.litterCondition === 'wet');
    const highAmmonia = recentRecords.some((r) => (r.ammoniaPpm || 0) >= 20);
    const hasRespiratory =
      recentRecords.some(
        (r) =>
          r.symptoms?.includes('تنفس') ||
          r.symptoms?.includes('خخشة') ||
          r.symptoms?.includes('عطاس') ||
          r.notes?.includes('تنفس')
      ) || chatSignals.respiratory;
    const highMortality =
      recentRecords.some((r) => r.mortalityCount >= 5 || (r.calculated?.dailyMortalityRate || 0) >= 0.15) ||
      chatSignals.mortality;

    // Check for due or upcoming vaccines around current age (+/- 2 days or overdue)
    const dueOrUpcomingVac = vaccines.find((v) => {
      if (v.status === 'completed' || v.actualDate || v.isHatcheryGiven) return false;
      const diff = v.recommendedAgeDays - currentAge;
      return diff <= 2;
    });

    // PRIORITY 1: If Chat deduction has an active clinical issue discussed with expert
    if (chatDeduction.hasActiveTopic) {
      return {
        type: chatDeduction.actionPayload.category,
        badgeText: chatDeduction.badgeText,
        badgeColor: chatDeduction.badgeColor,
        title: `الأنسب فوراً لعمر ${currentAge} يوماً: ${chatDeduction.recommendedProduct}`,
        targetName: chatDeduction.headline,
        productName: chatDeduction.recommendedProduct,
        doseGuide: chatDeduction.dosageGuide,
        whyNow: chatDeduction.whyThisMatchesAgeAndChat,
        conditionContext: `${chatDeduction.chatSummary} — ${chatDeduction.fieldWarning}`,
        chatSyncNotice: `🔗 مستنتج ومتطابق مباشرة مع محادثتك الأخيرة مع الخبير: ${chatDeduction.headline}`,
        alreadyGivenNote: undefined,
        justifiedStatus: 'مبرر بيطرياً ومتطابق مع الدردشة',
        justifiedClass: 'text-emerald-400',
        actionLabel: chatDeduction.actionTitle,
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: chatDeduction.actionPayload.productName,
            category: chatDeduction.actionPayload.category,
            activeIngredient: chatDeduction.actionPayload.activeIngredient,
            dosage: chatDeduction.actionPayload.dosage,
            reason: chatDeduction.actionPayload.reason,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    // PRIORITY 2: Recently completed vaccine awareness
    if (recentCompletedVac) {
      return {
        type: 'vaccine' as const,
        badgeText: 'متابعة ما تم إعطاؤه: تحصين حديث',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        title: `الأنسب الآن لعمر ${currentAge} يوماً: فيتامين E + سيلينيوم لدعم المناعة`,
        targetName: 'رفع كفاءة تكوين الأجسام المضادة للقاح المعطى',
        productName: 'Vitamin E + Selenium (E-Selenium)',
        doseGuide: '0.5 إلى 1 مل / لتر ماء شرب لمدة 48 ساعة بعد التحصين',
        whyNow: `تم رصد تحصين القطيع مؤخراً ضد (${recentCompletedVac.vaccineName})؛ مزيج E-Selenium يرفع نشاط الخلايا الليمفاوية لإنتاج الأجسام المضادة دون تكسير اللقاح.`,
        conditionContext: '✅ تم استنتاج إعطاء اللقاح بنجاح؛ يُمنع وضع الكلور أو المضادات الحيوية في الماء خلال 48 ساعة بعد اللقاح.',
        chatSyncNotice: undefined,
        alreadyGivenNote: `تم إعطاء لقاح ${recentCompletedVac.vaccineName} مؤخراً.`,
        justifiedStatus: 'مبرر ومطلوب بعد التحصين',
        justifiedClass: 'text-emerald-400',
        actionLabel: 'تسجيل فيتامين E في السجل',
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: 'فيتامين E + سيلينيوم',
            category: 'vitamin',
            activeIngredient: 'Vitamin E + Selenium',
            dosage: '0.5 مل / لتر ماء',
            reason: `دعم الاستجابة المناعية بعد لقاح ${recentCompletedVac.vaccineName}`,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    // PRIORITY 3: Due or upcoming vaccine
    if (dueOrUpcomingVac) {
      const diff = dueOrUpcomingVac.recommendedAgeDays - currentAge;
      return {
        type: 'vaccine' as const,
        badgeText: diff < 0 ? 'لقاح متأخر يستوجب الإعطاء' : diff === 0 ? 'لقاح مستحق اليوم' : 'لقاح قريب (خلال يومين)',
        badgeColor: diff < 0 ? 'bg-orange-500/20 text-orange-400 border-orange-500/40' : diff === 0 ? 'bg-red-500/20 text-red-400 border-red-500/40' : 'bg-amber-500/20 text-amber-400 border-amber-500/40',
        title: `التحصين الأقرب لقطيعك: ${dueOrUpcomingVac.vaccineName}`,
        targetName: dueOrUpcomingVac.diseaseTargetArabic || dueOrUpcomingVac.diseaseTarget,
        productName: dueOrUpcomingVac.vaccineName,
        doseGuide: `جرعة واحدة لكل طير بطريقة (${dueOrUpcomingVac.route})`,
        whyNow: `عمر القطيع ${currentAge} يوماً يتطابق مع الموعد المناعي لتحصين (${dueOrUpcomingVac.vaccineName}) ضد مرض ${dueOrUpcomingVac.diseaseTargetArabic || dueOrUpcomingVac.diseaseTarget} قبل انخفاض المناعة الأمية.`,
        conditionContext: heatStressed
          ? '⚠️ تنبيه الظروف: سُجلت درجات حرارة مرتفعة بالقاعة؛ يُمنع إعطاء اللقاح وقت الظهيرة والحر الشديد تجنباً للصدمة وفشل اللقاح، بل يُعطى في الصباح الباكر أو المساء.'
          : 'الظروف البيئية ملائمة للتحصين. تأكد من قطع الكلور والمطهرات عن الماء قبل 24 ساعة.',
        chatSyncNotice: undefined,
        alreadyGivenNote: undefined,
        justifiedStatus: 'مبرر ومطلوب بيطرياً',
        justifiedClass: 'text-emerald-400',
        actionLabel: '✅ تسجيل إعطاء اللقاح الآن',
        onAction: () => handleOpenGiveVaccine(dueOrUpcomingVac),
      };
    }

    if (wetLitter && currentAge >= 12 && currentAge <= 30) {
      return {
        type: 'coccidiosis' as const,
        badgeText: 'وقاية مشددة ضد الكوكسيديا',
        badgeColor: 'bg-red-500/20 text-red-400 border-red-500/40',
        title: `الأنسب الآن لعمر ${currentAge} يوماً: تجفيف الفرشة ومراقبة الكوكسيديا`,
        targetName: 'منع انفجار حويصلات الكوكسيديا ونزف الأمعاء',
        productName: 'تقليب وتجفيف النشارة + فيتامين K3 إذا وجد دم',
        doseGuide: 'تهوية أرضية وتغيير النشارة الرطبة تحت المساقي، وفيتامين K3 (1 جم/لتر) لمنع النزف',
        whyNow: `عمر ${currentAge} يوماً يمثل قمة دورة حياة الإيميريا في الدواجن (بين 14 و28 يوماً)؛ ورطوبة الفرشة توفر الدفء والأكسجين لتبوغ الحويصلات.`,
        conditionContext: '⚠️ تم رصد رطوبة متكتلة بالفرشة؛ يُمنع التسرع بإعطاء مضادات كوكسيديا كيميائية بالماء إذا كان العلف يحتوي بالفعل على مضاد كوكسيديا منعاً للتسمم.',
        chatSyncNotice: undefined,
        alreadyGivenNote: undefined,
        justifiedStatus: 'حذر ومشروط بيطرياً (فحص العلف والفرشة أولاً)',
        justifiedClass: 'text-amber-400',
        actionLabel: 'تسجيل تدبير وقائي في السجل',
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: 'فيتامين K3 + تجفيف فرشة',
            category: 'supplement',
            activeIngredient: 'Menadione (Vit K3)',
            dosage: '1 جم / لتر ماء',
            reason: `وقاية وحماية معوية لعمر ${currentAge} يوماً مع رطوبة الفرشة`,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    if (currentAge <= 4) {
      return {
        type: 'vitamin' as const,
        badgeText: 'تحضين مبكر واستقبال',
        badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
        title: `الأنسب لعمر ${currentAge} أيام: فيتامين AD3E ومحلول ترطيب الاستقبال`,
        targetName: 'تعويض جفاف النقل وتحفيز امتصاص كيس المح وبناء الأغشية',
        productName: 'Vitamin AD3E + Electrolytes',
        doseGuide: '0.5 إلى 1 مل / لتر ماء شرب لمدة 8 ساعات يومياً في أول 3 أيام فقط',
        whyNow: `الصيصان في أيامها الأولى تحتاج لدعم نمو الغشاء المخاطي المعوي والتنفسي والمساعدة في امتصاص كيس المح دون إجهاد الكلى.`,
        conditionContext: 'حافظ على حرارة تحضين مناسبة (32-33°م) مع ماء نقي فاتر، ثم الانتقال للماء الصافي.',
        chatSyncNotice: undefined,
        alreadyGivenNote: undefined,
        justifiedStatus: 'مبرر لأول 72 ساعة فقط',
        justifiedClass: 'text-emerald-400',
        actionLabel: 'تسجيل في السجل',
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: 'فيتامين AD3E',
            category: 'vitamin',
            activeIngredient: 'Vitamin A, D3, E',
            dosage: '0.5 مل / لتر ماء',
            reason: `دعم استقبال وتحضين لعمر ${currentAge} أيام`,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    if (currentAge >= 5 && currentAge <= 11) {
      return {
        type: 'vitamin' as const,
        badgeText: 'طفرة نمو الريش والعظام',
        badgeColor: 'bg-blue-500/20 text-blue-400 border-blue-500/40',
        title: `الأنسب لعمر ${currentAge} يوماً: فيتامين B-Complex لدعم الأعصاب ونمو الريش`,
        targetName: 'تمثيل البروتين وتحفيز الترييش وبناء الهيكل العظمي',
        productName: 'Vitamin B-Complex (B1, B2, B6, B12)',
        doseGuide: '1 مل / لتر ماء لمدة يومين فقط، وماء نقي باقي الأيام',
        whyNow: `يبدأ الطائر بإنتاج الريش الحقيقي وتجهيز جهازه المناعي للتحصينات المبكرة؛ فيتامينات B تدعم الجهاز العصبي والتمثيل الغذائي.`,
        conditionContext: 'إذا كان العلف البادئ 23% متكاملاً وعالي الجودة، فالماء النقي يكفي تماماً دون أي هدر مالي.',
        chatSyncNotice: undefined,
        alreadyGivenNote: undefined,
        justifiedStatus: 'غير مبرر روتينياً إلا بعد التحصين أو تراجع الشهية',
        justifiedClass: 'text-slate-400',
        actionLabel: 'تسجيل في السجل',
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: 'فيتامين B-Complex',
            category: 'vitamin',
            activeIngredient: 'B-Complex vitamins',
            dosage: '1 مل / لتر ماء',
            reason: `دعم نمو وتمثيل غذائي لعمر ${currentAge} يوماً`,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    if (currentAge >= 12 && currentAge <= 18) {
      return {
        type: 'supplement' as const,
        badgeText: 'حماية الأمعاء وتغيير العلف',
        badgeColor: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
        title: `الأنسب لعمر ${currentAge} يوماً: منشط كبد وغسيل كلى + مضاد سموم فطرية`,
        targetName: 'حماية الكبد وتسهيل هضم العلف النامي ومنع التسمم الفطري',
        productName: 'Liver Tonic + Kidney Flusher & Toxin Binder',
        doseGuide: '1 مل / لتر ماء شرب لمدة يومين إلى ثلاثة أثناء التدرج في تغيير العلف',
        whyNow: `الانتقال من العلف البادي إلى النامي يغير قوام الحبيبات ونسبة البروتين والدهون، مما يضع عبئاً على الكبد وإفرازات الصفراء.`,
        conditionContext: 'تدرج بخلط العلف بنسبة (70% بادي : 30% نامي في اليوم الأول، ثم 50:50، ثم 30:70) لتفادي صدمة الأمعاء.',
        chatSyncNotice: undefined,
        alreadyGivenNote: undefined,
        justifiedStatus: 'مبرر ومطلوب أثناء تغيير العلف',
        justifiedClass: 'text-emerald-400',
        actionLabel: 'تسجيل في السجل',
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: 'منشط كبد وغسيل كلى',
            category: 'supplement',
            activeIngredient: 'Carnitine, Sorbitol, Choline',
            dosage: '1 مل / لتر ماء',
            reason: `دعم الكبد والكلى أثناء تغيير العلف لعمر ${currentAge} يوماً`,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    if (currentAge >= 19 && currentAge <= 28) {
      return {
        type: 'vitamin' as const,
        badgeText: 'تحفيز المناعة والتحويل الغذائي',
        badgeColor: 'bg-teal-500/20 text-teal-400 border-teal-500/40',
        title: `الأنسب لعمر ${currentAge} يوماً: فيتامين E + سيلينيوم (E-Selenium)`,
        targetName: 'رفع كفاءة الأجسام المضادة للتحصينات وحماية عضلة القلب والأوتار',
        productName: 'Vitamin E + Sodium Selenite',
        doseGuide: '0.5 إلى 1 مل / لتر ماء لمدة 48 ساعة بعد التحصين أو أسبوعياً',
        whyNow: `زيادة الوزن اليومية تكون في ذروتها (أكثر من 70-80 غرام/يوم)، وفيتامين E مع السيلينيوم مضاد أكسدة يحمي الأغشية الخلوية وأوتار الأرجل.`,
        conditionContext: 'حافظ على تهوية كافية لتزويد الطيور بالأكسجين النقي لمنع الاستسقاء القلبي (Ascites).',
        chatSyncNotice: undefined,
        alreadyGivenNote: undefined,
        justifiedStatus: 'مبرر بيطرياً بعد اللقاحات الحية ولأوتار الأرجل',
        justifiedClass: 'text-emerald-400',
        actionLabel: 'تسجيل في السجل',
        onAction: () => {
          setLogForm({
            ...logForm,
            productName: 'فيتامين E + سيلينيوم',
            category: 'vitamin',
            activeIngredient: 'Vitamin E 10% + Selenium',
            dosage: '0.5 مل / لتر ماء',
            reason: `دعم مناعي وعضلي لعمر ${currentAge} يوماً`,
          });
          setIsAddLogOpen(true);
        },
      };
    }

    // 29+ days
    return {
      type: 'management' as const,
      badgeText: 'أمان حيوي وقرب التسويق',
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
      title: `الأنسب لعمر ${currentAge} يوماً: ماء نقي 100% وحظر تام للمضادات الحيوية (فترة الأمان)`,
      targetName: 'سلامة المستهلك وخلو لحم الدجاج من المتبقيات الدوائية',
      productName: 'ماء شرب نقي ومعقم + أقصى تهوية',
      doseGuide: 'ماء نقي بدون أي إضافات كيميائية أو دوائية، مع مراقبة حرارة الهواء وسرعته',
      whyNow: `القطيع يقترب من أوزان التسويق والذبح؛ وأي دواء له فترة سحب (Withdrawal) يعرض المستهلك للخطر ويخالف المعايير الصحية.`,
      conditionContext: 'الطيور الثقيلة (>2 كغم) تنتج كميات هائلة من الحرارة والرطوبة؛ التهوية الجيدة هي العلاج الأول لمنع الموت المفاجئ.',
      chatSyncNotice: undefined,
      alreadyGivenNote: undefined,
      justifiedStatus: 'إلزامي وصارم (حظر الأدوية ذات فترات السحب)',
      justifiedClass: 'text-red-400',
      actionLabel: 'مراجعة فترات السحب في السجل',
      onAction: () => setActiveSubTab('log'),
    };
  };

  // 2. Intelligent calculation: Flock Health Diagnosis & Suspected Condition
  const calculateFlockDiagnosis = () => {
    const recentRecords = records.slice(-5);
    const latest = records.length > 0 ? records[records.length - 1] : undefined;

    let scoreCoccidiosis = 0;
    let scoreRespiratory = 0;
    let scoreHeatStress = 0;
    let scoreEnteritis = 0;
    let scoreGumboro = 0;
    let scoreNewcastle = 0;
    let scoreMycotoxins = 0;
    let scoreLocomotor = 0;
    let scoreOmphalitis = 0;

    const evidences: string[] = [];

    // CHAT INFERRED SIGNALS HEAVY WEIGHT
    if (chatSignals.respiratory) {
      scoreRespiratory += 16;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد شكوى بأصوات خنفرة تنفسية، حشرجة أو عطاس وشخير');
    }
    if (chatSignals.coccidiosis) {
      scoreCoccidiosis += 16;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد شكوى بإسهال مدمم أو مخاط برتقالي (اشتباه كوكسيديا)');
    }
    if (chatSignals.heatStress) {
      scoreHeatStress += 16;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد نقاش حول صهد، ارتفاع الحرارة، ولهاث الطيور');
    }
    if (chatSignals.gumboro) {
      scoreGumboro += 16;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد اشتباه بمرض الجمبورو (ريش منتفش، نقر مجمع، زرق أبيض جيري)');
    }
    if (chatSignals.newcastle) {
      scoreNewcastle += 16;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد علامات عصبية أو اشتباه نيوكاسل (التواء رقبة، شلل، زرق أخضر)');
    }
    if (chatSignals.enteritis) {
      scoreEnteritis += 15;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد شكوى بالتهاب أمعاء أو إسهال بني رغوي وسوء هضم');
    }
    if (chatSignals.mycotoxins) {
      scoreMycotoxins += 14;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد نقاش حول سموم الأعلاف وإجهاد الكبد وغسيل الكلى');
    }
    if (chatSignals.locomotor) {
      scoreLocomotor += 14;
      evidences.push('🚨 مستنتج مباشرة من محادثتك الأخيرة مع الخبير: تم رصد شكوى بكساح أو عرج وصعوبة وقوف الطيور');
    }
    if (chatSignals.mortality) {
      scoreCoccidiosis += 2;
      scoreRespiratory += 2;
      scoreHeatStress += 2;
      scoreGumboro += 3;
      evidences.push('🚨 تم رصد أو تسجيل هلاكات إضافية في محادثة الخبير البيطري');
    }

    // Recently Administered substances evidence
    if (recentlyGivenLogs.length > 0) {
      evidences.push(`📋 استنتاج ما تم إعطاؤه مؤخراً للقطيع: ${recentlyGivenLogs.map((l) => `${l.productName} (عمر ${l.ageDays} يوماً)`).join('، ')}`);
    }

    if (latest) {
      if (latest.mortalityCount >= 5 || (latest.calculated?.dailyMortalityRate || 0) >= 0.15) {
        evidences.push(`ارتفاع الهلاكات اليومية إلى ${latest.mortalityCount} طير (${latest.calculated?.dailyMortalityRate?.toFixed(2)}%)`);
        scoreCoccidiosis += 2;
        scoreRespiratory += 2;
        scoreHeatStress += 2;
        scoreGumboro += 4;
      }
      if (currentAge <= 5 && latest.mortalityCount >= 4) {
        scoreOmphalitis += 6;
        evidences.push(`هلاكات مبكرة في أول 5 أيام من عمر الوجبة (اشتباه التهاب سرة المفرخ)`);
      }
    }

    const wetLitterRecord = recentRecords.find((r) => r.litterCondition === 'caked' || r.litterCondition === 'wet');
    if (wetLitterRecord) {
      evidences.push(`تسجيل رطوبة متكتلة بالفرشة في عمر ${wetLitterRecord.ageDays} يوماً (بيئة دافئة محفزة للإيميريا)`);
      scoreCoccidiosis += 4;
      scoreEnteritis += 3;
    }

    const symptomsJoined = recentRecords.map((r) => (r.symptoms || '') + ' ' + (r.notes || '')).join(' ');
    if (/دم|مدمم|برتقالي|كوكسيديا|زرق أحمر/i.test(symptomsJoined)) {
      evidences.push('تسجيل ملاحظات تفيد بظهور مخاط برتقالي أو زرق مدمم في القاعة');
      scoreCoccidiosis += 6;
    }
    if (/تنفس|خخشة|صوت|عطاس|عطس|لهث شديد|حشرجة/i.test(symptomsJoined)) {
      evidences.push('تسجيل أصوات تنفسية أو حشرجة وعطاس في القاعة ليلاً أو نهاراً');
      scoreRespiratory += 5;
    }
    if (/خمول|نكوش|انكماش/i.test(symptomsJoined)) {
      evidences.push('ملاحظة خمول وريش منكوش وانكماش في نشاط الطيور');
      scoreCoccidiosis += 2;
      scoreEnteritis += 2;
      scoreGumboro += 3;
    }
    if (/إسهال مائي|زرق مائي|سيولة/i.test(symptomsJoined)) {
      evidences.push('تسجيل زرق مائي سائل أو سيولة ملحوظة في الإخراج');
      scoreEnteritis += 4;
      scoreHeatStress += 2;
    }

    if (latest && latest.calculated) {
      const ratio = latest.calculated.waterToFeedRatio;
      if (ratio > 2.4) {
        evidences.push(`نسبة استهلاك الماء إلى العلف مرتفعة جداً (${ratio.toFixed(2)} مقابل المعدل الطبيعي 1.8-2.0)`);
        scoreHeatStress += 4;
        scoreEnteritis += 3;
      } else if (ratio < 1.4 && currentAge > 7) {
        evidences.push(`انخفاض حاد في شرب الماء مقارنة بالعلف (${ratio.toFixed(2)}) دلالة على انسداد خطوط أو نفور طيور`);
      }
    }

    if (latest && latest.temperatureMax >= 31) {
      evidences.push(`تسجيل درجات حرارة مرتفعة بالقاعة وصلت إلى ${latest.temperatureMax}°م`);
      scoreHeatStress += 6;
    }

    if (latest && (latest.ammoniaPpm || 0) >= 20) {
      evidences.push(`ارتفاع تركيز غاز الأمونيا في القاعة إلى ${latest.ammoniaPpm} جزء بالمليون`);
      scoreRespiratory += 4;
    }

    const diagnoses = [
      { type: 'respiratory', score: scoreRespiratory },
      { type: 'coccidiosis', score: scoreCoccidiosis },
      { type: 'heat_stress', score: scoreHeatStress },
      { type: 'gumboro', score: scoreGumboro },
      { type: 'enteritis', score: scoreEnteritis },
      { type: 'mycotoxins', score: scoreMycotoxins },
      { type: 'newcastle', score: scoreNewcastle },
      { type: 'locomotor', score: scoreLocomotor },
      { type: 'omphalitis', score: scoreOmphalitis },
    ].sort((a, b) => b.score - a.score);

    const top = diagnoses[0];

    if (!top || top.score < 3) {
      return {
        status: 'healthy' as const,
        badgeText: 'قطيع سليم ومستقر ✅',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        suspectedCondition: 'لا توجد إصابة مرضية مشتبه بها حالياً (حالة صحية ممتازة ومستقرة)',
        confidencePercent: 95,
        severityText: 'طبيعي وممتاز',
        summary: `السجلات المكتملة لقطيعك حتى عمر ${currentAge} يوماً تظهر توازناً في استهلاك الماء والعلف، ونشاطاً طبيعياً مع بقاء الهلاكات ضمن الحدود المسموحة.`,
        evidences: evidences.length > 0 ? evidences : ['الهلاكات اليومية منخفضة وطبيعية', 'معدل استهلاك الماء والعلف متزن', 'الفرشة جافة ولا توجد أعراض تنفسية أو معوية'],
        immediateAction: 'الاستمرار الصارم على برنامج التحصين المجدول وبروتوكول الأمن الحيوي، وتفادي وضع أي أدوية عشوائية في الماء دون مبرر.',
        vetAdvice: 'حافظ على نظافة خزانات ومساقي الماء وافحص حركة الطيور ليلاً للاستماع لأي أصوات تنفسية مبكرة.',
      };
    }

    if (top.type === 'respiratory') {
      return {
        status: 'alert' as const,
        badgeText: chatSignals.respiratory ? '🌬️ إجهاد تنفسي (متطابق مع محادثة الخبير)' : '🌬️ متلازمة إجهاد تنفسي والتهاب شعب هوائية',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/50',
        suspectedCondition: 'إصابة تنفسية (CRD / IB / مضاعفات غاز الأمونيا وسوء التهوية)',
        confidencePercent: Math.min(95, 70 + top.score * 2),
        severityText: 'متابعة بيطرية عاجلة',
        summary: `وجود أصوات حشرجة أو عطاس تم نقاشها بالدردشة أو تسجيلها بالقاعة يشير لتهيج الأغشية التنفسية وضعف المناعة الموضعية للأكياس الهوائية لعمر ${currentAge} يوماً.`,
        evidences,
        immediateAction: '1. رفع معدل التهوية الانتقالية دون إحداث تيار بارد مباشر على الطيور. 2. رش مستخلصات الزيوت الطيارة والمنثول في الهواء لتلطيف الشعب. 3. استدعاء الطبيب البيطري لتشريح عينات واستبعاد الإصابات الفيروسية الحادة.',
        vetAdvice: 'يُحظر اللقاح بالرش في حال وجود أصوات تنفسية حادة بالقاعة حتى استقرار الحالة وتشخيص المسبب بدقة.',
      };
    }

    if (top.type === 'coccidiosis') {
      return {
        status: 'alert' as const,
        badgeText: chatSignals.coccidiosis ? '⚠️ اشتباه كوكسيديا (متطابق مع محادثة الخبير)' : '⚠️ اشتباه بإصابة بالكوكسيديا المعوية / الأعورية',
        badgeColor: 'bg-red-500/20 text-red-300 border-red-500/50',
        suspectedCondition: 'الكوكسيديا المعوية (Coccidiosis - طفيليات الإيميريا في الأمعاء والأعورين)',
        confidencePercent: Math.min(95, 68 + top.score * 2),
        severityText: 'خطر يتطلب تدخل وقائي / علاجي فوري',
        summary: `تشير السجلات الحالية ومحادثة المربي مع الخبير (عمر ${currentAge} يوماً) إلى توفر العوامل المحفزة للكوكسيديا (رطوبة فرشة، زرق برتقالي مدمم، أو تراجع استهلاك العلف).`,
        evidences,
        immediateAction: '1. أخذ عينات طازجة من الزرق ومراجعة الطبيب البيطري لإجراء كشط مجهري والتأكد من نوع الإيميريا. 2. تجفيف وتقليب النشارة المبتلة فوراً. 3. فحص بطاقة العلف: هل يحتوي على مضاد كوكسيديا علفي لتجنب التسمم.',
        vetAdvice: 'إذا تأكد التشخيص مجهرياً أو بالتشريح، يُعطى العلاج المائي الموصى به (تولترازوريل أو ديكلازوريل أو مركبات السلفا) مع فيتامين K3 لوقف النزف، مع حساب فترة السحب قبل التسويق.',
      };
    }

    if (top.type === 'heat_stress') {
      return {
        status: 'warning' as const,
        badgeText: chatSignals.heatStress ? '🌡️ إجهاد حراري (متطابق مع محادثة الخبير)' : '🌡️ حالة إجهاد حراري مرتفع وقلاء تنفسي',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
        suspectedCondition: 'الإجهاد الحراري (Heat Stress & Electrolyte Imbalance)',
        confidencePercent: Math.min(96, 70 + top.score * 3),
        severityText: 'انتباه وضبط بيئي فوري',
        summary: `الحرارة المسجلة بالقاعة وما طرحته بالدردشة لعمر ${currentAge} يوماً يتجاوز الحدود المريحة لطيور التسمين، مما يسبب اللهاث واختلال توازن الأملاح.`,
        evidences,
        immediateAction: '1. تشغيل مراوح السحب وخلايا التبريد وضبط سرعة الرياح على مستوى الطيور. 2. تقديم فيتامين C وأملاح إلكترولايت صباحاً قبل ذروة الظهيرة. 3. تفريغ ورفع خطوط العلف وقت الذروة (12 ظ - 4 م) لتخفيف العبء الاستقلابي.',
        vetAdvice: 'يُحظر اللقاح بالماء أو تحريك الطيور وقت الحر الشديد منعاً لحالات النفوق الصاعق بالاختناق.',
      };
    }

    if (top.type === 'gumboro') {
      return {
        status: 'alert' as const,
        badgeText: '🚨 اشتباه جمبورو (متطابق مع محادثة الخبير)',
        badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
        suspectedCondition: 'مرض الجمبورو الفيروسي (Infectious Bursal Disease - IBD)',
        confidencePercent: 92,
        severityText: 'طوارئ وبائية حادة',
        summary: `الأعراض السريرية المطروحة بالدردشة ونمط الهلاكات يرجحان إصابة فيروسية بجراب فابريشيا مع احتقان كلوي لعمر ${currentAge} يوماً.`,
        evidences,
        immediateAction: '1. عزل القاعة تماماً. 2. إعطاء غسيل كلى وفيتامين C وأملاح ترطيب في ماء الشرب. 3. حظر أي مضاد حيوي أو لقاح حي فوراً.',
        vetAdvice: 'إجراء تشريح فوري لمعاينة غدة فابريشيا ونزوف عضلات الفخذ والصدر.',
      };
    }

    if (top.type === 'enteritis') {
      return {
        status: 'warning' as const,
        badgeText: '🧫 التهاب أمعاء وكلوستريديا (متطابق مع الدردشة)',
        badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
        suspectedCondition: 'التهاب الأمعاء وسوء امتصاص العناصر (Enteritis / Dysbacteriosis)',
        confidencePercent: Math.min(88, 60 + top.score * 3),
        severityText: 'متوسط الأولوية',
        summary: `ملاحظة زرق مائي أو بني رغوي وسوء تحويل غذائي يشير لاضطراب الفلورا المعوية بسبب الانتقال بين تركيبات العلف أو تذبذب جودة المياه.`,
        evidences,
        immediateAction: '1. قياس حموضة الماء (pH) وتقديم أحماض عضوية خفيفة. 2. إضافة منشط كبد في ماء الشرب. 3. فحص الفرشة وجودة العلف والتأكد من خلوه من التعفن.',
        vetAdvice: 'تجنب الإفراط في المضادات الحيوية العشوائية التي تقضي على بكتيريا الأمعاء النافعة وتفاقم الحالة.',
      };
    }

    if (top.type === 'mycotoxins') {
      return {
        status: 'warning' as const,
        badgeText: '🌾 إجهاد كبدي وسموم فطرية (متطابق مع الدردشة)',
        badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/50',
        suspectedCondition: 'التسمم الفطري الكبدي وإجهاد تغيير العلف (Mycotoxicosis)',
        confidencePercent: 88,
        severityText: 'تدخل داعم للأعضاء الحيوية',
        summary: `الأعراض المطروحة بالدردشة لعمر ${currentAge} يوماً تشير لحاجة الكبد والكلى للدعم الاستقلابي لطرد السموم بعد تغيير قوام ونوعية العلف.`,
        evidences,
        immediateAction: '1. تقديم منشط كبد وغسيل كلى بالماء لمدة 48 ساعة. 2. إضافة مضاد سموم فطرية بيولوجي بالعلف أو الماء. 3. فحص تخزين العلف.',
        vetAdvice: 'تفريغ وتجفيف المعالف يومياً لمدة نصف ساعة لحث الطيور على أكل المسحوق الناعم الغني بالفيتامينات.',
      };
    }

    if (top.type === 'locomotor') {
      return {
        status: 'warning' as const,
        badgeText: '🦴 مشاكل أرجل وكساح (متطابق مع الدردشة)',
        badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/50',
        suspectedCondition: 'الكساح ونقص تمعدن الهيكل العظمي (Rickets & Locomotor Disorder)',
        confidencePercent: 86,
        severityText: 'دعم عظمي ومفصلي',
        summary: `صعوبة حركة الطيور أو العرج لعمر ${currentAge} يوماً يرتبط بخلل في تمعدن العظام ونقص فيتامين D3 النشط والكالسيوم.`,
        evidences,
        immediateAction: '1. تقديم فيتامين AD3E وكالسيوم سائل بالماء. 2. ضبط ساعات الإظلام (4-6 ساعات) لراحة المفاصل وتكلس العظام.',
        vetAdvice: 'فحص ملوحة مياه الشرب والتأكد من توازن الكالسيوم والفوسفور بالعلف.',
      };
    }

    return {
      status: 'alert' as const,
      badgeText: '🐣 عدوى مفرخ مبكرة والتهاب سرة (Omphalitis)',
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
      suspectedCondition: 'التهاب السرة وكيس المح (Omphalitis & Early Bacterial Infection)',
      confidencePercent: 82,
      severityText: 'مرحلة حرجة للأيام الأولى',
      summary: 'ارتفاع الهلاكات في الأيام الأولى يشير لعدم التئام السرة أو تلوث بكتيري صادر من المفرخ أو أثناء النقل.',
      evidences,
      immediateAction: '1. فرز واستبعاد الصيصان الملتهبة أو المنتفخة. 2. رفع درجة حرارة أرضية التحضين إلى 33°م وتوفير تدفئة متوازنة. 3. إبلاغ المفرخ المورد ومراجعة الطبيب البيطري.',
      vetAdvice: 'تقديم محاليل ترطيب وفيتامين AD3E للصيصان السليمة لتعزيز المناعة.',
    };
  };

  const ageIntervention = calculateAgeIntervention();
  const flockDiagnosis = calculateFlockDiagnosis();

  return (
    <div className="space-y-6 pb-20">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 border border-emerald-600/30 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xl">🩺</span>
              <h1 className="text-xl sm:text-2xl font-black text-white">البرنامج الصحي والوقائي المتكامل</h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
                عمر القطيع: {currentAge} يوماً
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              نظام وقائي وإرشادي متخصص مبني على علم إدارة الدواجن، يربط اللقاحات، الفيتامينات، مخاطر الكوكسيديا على الفرشة، وفترة السحب بذاكرة الوجبة دون تعميم أو أدوية عشوائية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveSubTab('audit')}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md transition active:scale-95"
            >
              <Search className="w-4 h-4" />
              <span>🔍 شنو ناقص بالوجبة؟</span>
            </button>
            <button
              onClick={() => setIsAddLogOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span>تسجيل ما تم إعطاؤه</span>
            </button>
          </div>
        </div>

        {/* Withdrawal Alert Banner if active */}
        {activeWithdrawals.length > 0 && (
          <div className="mt-4 p-3 bg-red-950/80 border border-red-500/70 rounded-2xl flex items-center justify-between gap-3 text-red-200 text-xs animate-pulse">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <span>
                <strong>⚠️ تحذير فترة سحب دوائي نشطة:</strong> يوجد {activeWithdrawals.length} مستحضر تحت فترة السحب. يُحظر بيع أو تسويق الطيور حتى انقضاء المدة المقررة لسلامة المستهلك.
              </span>
            </div>
            <button
              onClick={() => setActiveSubTab('log')}
              className="px-2.5 py-1 rounded-lg bg-red-900 text-white font-bold hover:bg-red-800 text-[11px] shrink-0"
            >
              عرض السجل
            </button>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* 🌟 1. NEAREST AGE & CONDITION INTERVENTION + 2. SUSPECTED FLOCK HEALTH DIAGNOSIS */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in">
        {/* CARD 1: Nearest Age & Conditions Recommendation */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border-2 border-emerald-500/50 rounded-3xl p-5 shadow-xl relative overflow-hidden flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-lg border border-emerald-500/30 shrink-0">
                  🎯
                </div>
                <div>
                  <h3 className="font-black text-white text-sm sm:text-base flex items-center gap-1.5">
                    <span>الحالة والتدخل الأنسب لعمر القطيع اليوم</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-mono">
                      عمر {currentAge} يوم
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">بناءً على العمر الفسيولوجي والظروف المسجلة التي مر بها الطير</p>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${ageIntervention.badgeColor}`}>
                {ageIntervention.badgeText}
              </span>
            </div>

            {/* Main Recommendation Highlight Box */}
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">المادة / اللقاح الموصى به:</span>
                <span className="text-emerald-300 font-black font-mono text-xs">{ageIntervention.productName}</span>
              </div>
              <div className="text-white font-black text-sm sm:text-base leading-snug">
                {ageIntervention.title}
              </div>
              <div className="text-xs text-slate-300 bg-slate-900 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between gap-2">
                <span className="text-slate-400">الجرعة وطريقة الإعطاء:</span>
                <strong className="text-white text-[11px] font-mono">{ageIntervention.doseGuide}</strong>
              </div>
            </div>

            {/* Scientific Justification & Conditions Context */}
            <div className="space-y-2 text-xs">
              {ageIntervention.chatSyncNotice && (
                <div className="p-3 rounded-2xl bg-purple-950/60 border border-purple-500/50 space-y-1 shadow-sm">
                  <strong className="text-purple-300 block text-[11px] flex items-center gap-1.5 font-bold">
                    <span>🧠 متزامن مع محادثة الخبير البيطري:</span>
                  </strong>
                  <p className="text-purple-200 text-[11px] leading-relaxed font-medium">
                    {ageIntervention.chatSyncNotice}
                  </p>
                </div>
              )}

              <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800/60 space-y-1">
                <strong className="text-slate-300 block text-[11px] flex items-center gap-1">
                  <span>💡 لماذا في هذا العمر بالذات؟</span>
                </strong>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  {ageIntervention.whyNow}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-slate-950/40 border border-slate-800/60 space-y-1">
                <strong className="text-amber-300 block text-[11px] flex items-center gap-1">
                  <span>🌡️ حسب الظروف المسجلة التي مر بها القطيع:</span>
                </strong>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  {ageIntervention.conditionContext}
                </p>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">حالة التبرير:</span>
              <strong className={`text-[11px] ${ageIntervention.justifiedClass}`}>
                {ageIntervention.justifiedStatus}
              </strong>
            </div>
            <button
              onClick={ageIntervention.onAction}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950 transition active:scale-95 shrink-0"
            >
              <span>{ageIntervention.actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* CARD 2: Suspected Flock Health Diagnosis Based on Records */}
        <div className={`bg-gradient-to-br from-slate-900 via-slate-900 ${
          flockDiagnosis.status === 'healthy' ? 'to-emerald-950/30 border-emerald-500/40' :
          flockDiagnosis.status === 'warning' ? 'to-amber-950/40 border-amber-500/50' :
          'to-red-950/40 border-red-500/60'
        } border-2 rounded-3xl p-5 shadow-xl relative overflow-hidden flex flex-col justify-between space-y-4`}>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-lg border shrink-0 ${
                  flockDiagnosis.status === 'healthy' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                  flockDiagnosis.status === 'warning' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                  'bg-red-500/20 text-red-300 border-red-500/30'
                }`}>
                  🧠
                </div>
                <div>
                  <h3 className="font-black text-white text-sm sm:text-base flex items-center gap-1.5">
                    <span>التشخيص التقديري لحالة القطيع والمرض المتوقع</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">مبني تلقائياً على السجلات، درجات الحرارة، رطوبة الفرشة، والهلاكات</p>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${flockDiagnosis.badgeColor}`}>
                {flockDiagnosis.badgeText}
              </span>
            </div>

            {/* Suspected Condition Highlight */}
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">الحالة التقديرية الحالية:</span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
                  دقة التقدير: {flockDiagnosis.confidencePercent}%
                </span>
              </div>
              <div className="text-white font-black text-sm sm:text-base flex items-center gap-2">
                <span>{flockDiagnosis.suspectedCondition}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {flockDiagnosis.summary}
              </p>
            </div>

            {/* Evidence from Records */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-400 block">
                🔍 الأدلة المسجلة التي استند إليها هذا التقدير:
              </span>
              <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                {flockDiagnosis.evidences.map((ev, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-xs text-slate-300 bg-slate-950/60 p-1.5 px-2.5 rounded-xl border border-slate-800/80">
                    <span className="text-emerald-400 shrink-0 mt-0.5">●</span>
                    <span className="text-[11px]">{ev}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Immediate Action & Vet Guidance */}
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-[11px]">
                <Stethoscope className="w-3.5 h-3.5" />
                <span>الإجراء الفوري المطلوب:</span>
              </div>
              <p className="text-slate-200 text-[11px] leading-relaxed">
                {flockDiagnosis.immediateAction}
              </p>
            </div>
          </div>

          {/* Footer note */}
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
            <span className="text-[11px] text-slate-400 truncate max-w-[280px]">
              🩺 {flockDiagnosis.vetAdvice}
            </span>
            <button
              onClick={() => setActiveSubTab('history')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold shrink-0 transition"
            >
              عرض سجل الأمراض والذاكرة
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-slate-800 text-xs font-bold">
        {[
          { id: 'vaccines', label: '💉 جدول اللقاحات', badge: dueOrDelayedCount > 0 ? `${dueOrDelayedCount} مستحق/متأخر` : undefined, badgeColor: 'bg-red-500/20 text-red-300' },
          { id: 'vitamins', label: '💊 الفيتامينات والدعم', badge: undefined },
          { id: 'diseases', label: '🦠 الأمراض والوقاية', badge: undefined },
          { id: 'log', label: '📋 سجل ما تم إعطاؤه', badge: `${healthLogs.length}` },
          { id: 'upcoming', label: '⏰ الاستحقاقات وفحص اليوم', badge: 'فحص اليوم' },
          { id: 'coccidiosis', label: '⚠️ الكوكسيديا والفرشة', badge: batch.coccidiosisControlMethod ? 'مسجل' : 'تنبيه' },
          { id: 'history', label: '🧠 التحليل والذاكرة', badge: `${diseaseMemory.length} سابقة` },
          { id: 'audit', label: '🔍 شنو ناقص؟', badge: undefined },
          { id: 'pharmacy', label: '📦 المنتجات والمخزون', badge: `${healthProducts.length}` },
          { id: 'reports', label: '📊 التقارير الصحية', badge: undefined },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`px-3 py-2 rounded-xl whitespace-nowrap transition flex items-center gap-1.5 ${
              activeSubTab === tab.id
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${tab.badgeColor || 'bg-slate-800 text-slate-300'}`}>
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB CONTENT: 1. Vaccines Schedule & Timeline */}
      {activeSubTab === 'vaccines' && (
        <div className="space-y-5">
          {/* Vaccine Program Notice & Actions */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <h3 className="font-bold text-sm text-white">برنامج التحصينات واللقاحات للوجبة</h3>
              </div>
              <p className="text-slate-400">
                برنامج التحصين القياسي المعتمد لمزارع التسمين ({currentAge} يوم). يتضمن لقاحات اليوم الأول (رش خشن) والأيام 10 و14 و19 و21.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-[11px] text-slate-400">
                المكتمل: <strong className="text-emerald-400 font-mono">{completedVaccinesCount}</strong> من {vaccines.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  const updated = applyOfficialVaccinesToBatch(batch.id, true);
                  updated.forEach((v) => onSaveVaccine(v));
                }}
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition active:scale-95"
                title="تطبيق وإعادة ضبط جدول اللقاحات المعتمد (6 لقاحات)"
              >
                <Syringe className="w-3.5 h-3.5" />
                <span>تطبيق جدول اللقاحات المعتمد (6 لقاحات)</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAddCustomVacOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition active:scale-95"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>إضافة لقاح مخصص</span>
              </button>
            </div>
          </div>

          {/* Official Schedule Quick Guide Banner (جدول اللقاحات المطلوب) */}
          <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900/90 to-slate-950 border border-emerald-500/30 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">💉</span>
                <h4 className="font-black text-sm text-white">جدول اللقاحات المعتمد في الحقل:</h4>
              </div>
              <span className="text-[11px] text-emerald-400 font-bold bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-800/60">
                برنامج التسمين القياسي
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-400">اليوم الأول: نيوكاسل ND</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">رش خشن</span>
                </div>
                <p className="text-slate-300 text-[11px]">رش خشن، إذا كان اللقاح مناسباً لهذه الطريقة</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-400">اليوم الأول: التهاب القصبات IB</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">رش خشن</span>
                </div>
                <p className="text-slate-300 text-[11px]">رش خشن، إذا كان مطلوباً ومناسباً</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-400">اليوم 10: نيوكاسل + التهاب القصبات</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">ماء شرب / رش</span>
                </div>
                <p className="text-slate-300 text-[11px]">ماء الشرب أو الرش، وفق نشرة اللقاح</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-400">اليوم 14: كمبورو IBD</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">ماء الشرب</span>
                </div>
                <p className="text-slate-300 text-[11px]">الجرعة الأولى ماء الشرب (مع حليب منزوع الدسم)</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-400">اليوم 19: كمبورو IBD</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">ماء الشرب</span>
                </div>
                <p className="text-slate-300 text-[11px]">الجرعة الثانية عند الحاجة ماء الشرب</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-400">اليوم 21: نيوكاسل ND</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">ماء الشرب</span>
                </div>
                <p className="text-slate-300 text-[11px]">جرعة متابعة ماء الشرب</p>
              </div>
            </div>
          </div>

          {/* Hatchery Vaccines Check Info */}
          {batch.hasHatcheryVaccines === 'yes' && batch.hatcheryVaccinesGiven && batch.hatcheryVaccinesGiven.length > 0 && (
            <div className="p-3 bg-blue-950/40 border border-blue-800/60 rounded-2xl text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-blue-300 font-bold">
                <span>🐣 لقاحات المفرخ المسجلة عند الاستقبال:</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {batch.hatcheryVaccinesGiven.map((hv, idx) => (
                  <span key={idx} className="px-2 py-1 rounded-lg bg-blue-900/60 text-blue-200 border border-blue-700/50">
                    {hv.name} (عمر {hv.ageDays} يوم) - طريقة: {hv.route || 'مفرخ'} {hv.company ? `(${hv.company})` : ''}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-blue-300/80 mt-1">
                🛡️ النظام يمنع اقتراح جرعة مكررة لنفس اللقاحات المعطاة في المفقس دون استشارة بيطرية.
              </p>
            </div>
          )}

          {/* Timeline of Vaccines */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">الجدول الزمني للقاحات حسب العمر (Timeline)</h4>
            <div className="grid grid-cols-1 gap-3">
              {vaccines.map((vac) => {
                const status = getVaccineStatus(vac);
                const isCompleted = status === 'completed';
                const isDelayed = status === 'delayed';
                const isDueToday = status === 'due_unrecorded';
                const isUpcoming = status === 'upcoming';

                return (
                  <div
                    key={vac.id}
                    className={`p-4 rounded-2xl border transition flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isCompleted
                        ? 'bg-slate-900/80 border-emerald-500/40'
                        : isDueToday
                        ? 'bg-red-950/30 border-red-500/60 shadow-lg shadow-red-950/20'
                        : isDelayed
                        ? 'bg-amber-950/30 border-amber-500/50'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold shrink-0 ${
                          isCompleted
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : isDueToday
                            ? 'bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse'
                            : isDelayed
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {isCompleted ? '🟢' : isDueToday ? '🔴' : isDelayed ? '🟠' : isUpcoming ? '🟡' : '⚪'}
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h5 className="font-bold text-sm text-white">{vac.vaccineName}</h5>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                            عمر: {vac.recommendedAgeDays} يوماً
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            طريقة: {vac.route}
                          </span>
                          {/* Status Badge */}
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                              isCompleted
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : isDueToday
                                ? 'bg-red-950 text-red-400 border border-red-800'
                                : isDelayed
                                ? 'bg-amber-950 text-amber-400 border border-amber-800'
                                : isUpcoming
                                ? 'bg-yellow-950 text-yellow-400 border border-yellow-800'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {isCompleted
                              ? `تم الإعطاء (${vac.actualDate || 'مسجل'})`
                              : isDueToday
                              ? '🔔 مستحق اليوم ولم يسجل'
                              : isDelayed
                              ? `⚠️ متأخر بـ ${currentAge - vac.recommendedAgeDays} يوماً`
                              : isUpcoming
                              ? `⏰ موعد قريب (خلال ${vac.recommendedAgeDays - currentAge} أيام)`
                              : 'لاحقاً حسب البرنامج'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400">
                          <strong>المرض المستهدف:</strong> {vac.diseaseTarget} {vac.diseaseTargetArabic ? `(${vac.diseaseTargetArabic})` : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          <strong>لماذا هذا اللقاح؟</strong> {vac.whyExplanation || 'لحماية القطيع من الوبائيات المستوطنة في هذه المرحلة العمرية.'}
                        </p>

                        {isCompleted && (
                          <div className="text-[11px] text-emerald-400/90 pt-1 flex flex-wrap gap-2">
                            <span>بواسطة: {vac.administeredBy || 'المشرف'}</span>
                            {vac.batchNumber && <span>تشغيلة: {vac.batchNumber}</span>}
                            {vac.company && <span>شركة: {vac.company}</span>}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                      {!isCompleted ? (
                        <>
                          <button
                            onClick={() => handleOpenGiveVaccine(vac)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>✅ تم إعطاء اللقاح</span>
                          </button>
                          {onDeleteVaccine && (
                            <button
                              onClick={() => setDeleteConfirm({
                                isOpen: true,
                                type: 'vaccine',
                                id: vac.id,
                                title: `اللقاح: ${vac.vaccineName} (${vac.diseaseTarget})`
                              })}
                              className="p-1.5 px-2 rounded-xl bg-slate-800 hover:bg-red-950/80 text-slate-400 hover:text-red-300 border border-slate-700/60 hover:border-red-600 transition flex items-center gap-1 text-[11px]"
                              title="حذف هذا اللقاح من البرنامج في حال أضيف بالخطأ"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-400" />
                              <span className="hidden sm:inline">مسح</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              const updated = { ...vac, status: 'scheduled' as any, actualDate: undefined };
                              onSaveVaccine(updated);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] flex items-center gap-1 border border-slate-700"
                            title="تراجع عن التسجيل وإعادته إلى مجدول"
                          >
                            <RotateCcw className="w-3 h-3 text-amber-400" />
                            <span>تراجع عن الإعطاء</span>
                          </button>
                          {onDeleteVaccine && (
                            <button
                              onClick={() => setDeleteConfirm({
                                isOpen: true,
                                type: 'vaccine',
                                id: vac.id,
                                title: `اللقاح: ${vac.vaccineName} (${vac.diseaseTarget})`
                              })}
                              className="p-1.5 px-2 rounded-lg bg-slate-800 hover:bg-red-950/80 text-slate-400 hover:text-red-300 border border-slate-700/60 hover:border-red-600 transition flex items-center gap-1 text-[11px]"
                              title="حذف هذا اللقاح نهائياً"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-400" />
                              <span className="hidden sm:inline">مسح</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: 2. Vitamins & Dietary Support */}
      {activeSubTab === 'vitamins' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs space-y-1">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <span>💊 قاعدة معرفة الفيتامينات والدعم الغذائي</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                قاعدة ذهبية: لا تفترض أن الفيتامينات مطلوبة دائماً
              </span>
            </h3>
            <p className="text-slate-300">
              إذا كان العلف التجاري متكاملاً ومصنعاً وفق المعايير العالمية، فالإضافات الروتينية اليومية هدر مالي وإرهاق لكبد وكلية الطائر. يفرق النظام بين <strong>تغطية الاحتياج الغذائي</strong> و <strong>الدعم في ظروف الإجهاد</strong> و <strong>علاج نقص مثبت</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {NUTRIENTS_DATABASE.map((nut) => (
              <div
                key={nut.id}
                onClick={() => setSelectedNutrient(nut)}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-4 cursor-pointer transition space-y-2.5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold block mb-1">
                      {nut.category}
                    </span>
                    <h4 className="font-bold text-sm text-white">{nut.arabicName}</h4>
                    <span className="text-[11px] text-slate-400 font-mono">{nut.name}</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    nut.doesCommercialFeedProvide
                      ? 'bg-blue-950 text-blue-300 border border-blue-800'
                      : 'bg-amber-950 text-amber-300 border border-amber-800'
                  }`}>
                    {nut.doesCommercialFeedProvide ? 'متوفر بالعلف' : 'إضافة ماء'}
                  </span>
                </div>

                <div className="text-xs text-slate-400 space-y-1">
                  <p className="line-clamp-2"><strong>الوظيفة:</strong> {nut.primaryFunctions[0]}</p>
                  <p className="line-clamp-2 text-amber-300/80"><strong>متى يبرر؟</strong> {nut.whenJustified[0]}</p>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-emerald-400">
                  <span>عرض التفاصيل العلمية والمخاطر</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT: 3. Diseases & Prevention Knowledge Base */}
      {activeSubTab === 'diseases' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs space-y-1">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <span>🦠 موسوعة الأمراض الشائعة والوقاية في دجاج اللحم</span>
            </h3>
            <p className="text-slate-300">
              دليل شامل للأمراض الفيروسية والبكتيرية والطفيلية، أسبابها، علاماتها التشريحية، التشخيص التفريقي، ومتى يُطلب الفحص المختبري واستدعاء الطبيب البيطري.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {DISEASES_DATABASE.map((dis) => (
              <div
                key={dis.id}
                onClick={() => setSelectedDisease(dis)}
                className={`bg-slate-900 hover:bg-slate-850 border rounded-2xl p-4 cursor-pointer transition space-y-2.5 ${
                  dis.id === 'coccidiosis' ? 'border-amber-500/50 bg-amber-950/10' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold block mb-1">
                      {dis.pathogenType}
                    </span>
                    <h4 className="font-bold text-sm text-white">{dis.arabicName}</h4>
                    <span className="text-[11px] text-slate-400 font-mono">{dis.name}</span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                    {dis.commonAge}
                  </span>
                </div>

                <div className="text-xs text-slate-400 space-y-1">
                  <p className="line-clamp-2"><strong>العلامات:</strong> {dis.clinicalSigns[0]}</p>
                  <p className="line-clamp-1 text-slate-500"><strong>المسبب:</strong> {dis.pathogenName}</p>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-emerald-400">
                  <span>التشريح، التشخيص والوقاية</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT: 4. Health Administration Log */}
      {activeSubTab === 'log' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-white">📋 سجل ما تم إعطاؤه للقطيع (Health Administration Log)</h3>
              <p className="text-xs text-slate-400">كل مادة أُعطيت للطيور موثقة بالتاريخ، العمر، التركيز، السبب، وفترة السحب.</p>
            </div>
            <button
              onClick={() => setIsAddLogOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>إضافة مادة / علاج جديد</span>
            </button>
          </div>

          {healthLogs.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs">
              لم يتم تسجيل أي إضافات أو أدوية لهذه الوجبة بعد. اضغط على الزر أعلاه لتسجيل ما تم إعطاؤه.
            </div>
          ) : (
            <div className="space-y-2.5">
              {healthLogs.map((log) => (
                <div key={log.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/20 text-emerald-400">
                        عمر {log.ageDays} يوم
                      </span>
                      <h4 className="font-bold text-sm text-white">{log.productName}</h4>
                      <span className="text-[11px] text-slate-400">({log.activeIngredient || log.category})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{log.date} {log.time}</span>
                      {log.withdrawalDays && log.withdrawalDays > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-800 font-bold">
                          فترة سحب: {log.withdrawalDays} أيام (حتى {log.withdrawalEndDate})
                        </span>
                      ) : null}
                      <button
                        onClick={() => {
                          setSelectedLogToEdit(log);
                          setSelectedDayRecordToEdit({
                            ageDays: log.ageDays,
                            date: log.date,
                            currentMedications: log.productName,
                          });
                          setIsEditTreatmentOpen(true);
                        }}
                        className="p-1 px-2.5 rounded-lg bg-slate-800 hover:bg-amber-950/70 text-slate-300 hover:text-amber-300 border border-slate-700/60 hover:border-amber-500/60 transition flex items-center gap-1 text-[11px]"
                        title="تعديل هذا العلاج أو تغيير الجرعة أو الاسم أو مسحه"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                        <span>تعديل العلاج</span>
                      </button>
                      {onDeleteHealthLog && (
                        <button
                          onClick={() => setDeleteConfirm({
                            isOpen: true,
                            type: 'log',
                            id: log.id,
                            title: `المادة: ${log.productName} (عمر ${log.ageDays} يوماً)`
                          })}
                          className="p-1 px-2 rounded-lg bg-slate-800 hover:bg-red-950/80 text-slate-400 hover:text-red-300 border border-slate-700/60 hover:border-red-600 transition flex items-center gap-1 text-[11px]"
                          title="مسح / حذف هذا السجل في حال أضيف بالخطأ"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          <span>مسح السجل</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300 text-[11px]">
                    <div><strong>طريقة الإعطاء:</strong> {log.route}</div>
                    <div><strong>الجرعة:</strong> {log.dosage || 'حسب النشرة'}</div>
                    <div><strong>الكمية:</strong> {log.quantityAmount || 'غير محدد'}</div>
                    <div><strong>القائم بالإعطاء:</strong> {log.administeredBy}</div>
                  </div>

                  <div className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 flex flex-wrap items-center justify-between gap-2">
                    <div><strong>السبب / الحالة:</strong> {log.reason || 'وقائي / دعم روتيني'}</div>
                    {log.cost ? <div><strong>التكلفة المالية:</strong> <span className="font-mono text-emerald-400">{log.cost.toLocaleString()} د.ع</span></div> : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: 5. Upcoming & Daily Inspection */}
      {activeSubTab === 'upcoming' && (
        <div className="space-y-6">
          {/* Daily Flock Inspection */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">👀 شنو أراقب اليوم؟ (فحص القطيع لعمر {currentAge} يوماً)</h3>
              </div>
              <span className="text-xs text-slate-400">9 معايير يومية إلزامية</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DAILY_INSPECTION_CHECKLIST.map((item) => (
                <div key={item.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1 text-xs">
                  <strong className="text-emerald-300 block">{item.name}</strong>
                  <p className="text-slate-400 text-[11px] leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Health Risk Calendar */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Calendar className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-base text-white">📅 تقويم المخاطر الصحية حسب العمر (Health Risk Calendar)</h3>
            </div>

            <div className="space-y-3">
              {AGE_RISK_CALENDAR.map((stage, idx) => {
                const isCurrentStage = currentAge >= stage.minAge && currentAge <= stage.maxAge;
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border transition space-y-3 ${
                      isCurrentStage ? 'bg-emerald-950/20 border-emerald-500/60 shadow-lg' : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded font-bold text-xs ${isCurrentStage ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                          {stage.ageRange}
                        </span>
                        <h4 className="font-bold text-sm text-white">{stage.stageName}</h4>
                        {isCurrentStage && <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">المرحلة الحالية للقطيع</span>}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {stage.keyRisks.map((risk, rIdx) => (
                        <div key={rIdx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between">
                            <strong className="text-amber-300">{risk.title}</strong>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">{risk.category}</span>
                          </div>
                          <p className="text-[11px] text-slate-400"><strong>لماذا الآن؟</strong> {risk.whyNow}</p>
                          <div className="text-[11px] text-slate-300">
                            <strong>ماذا أراقب؟</strong> {risk.whatToWatch.join(' • ')}
                          </div>
                          <p className="text-[11px] text-emerald-400"><strong>الإجراء السريع:</strong> {risk.actionIfSeen}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: 6. Coccidiosis & Floor Rearing Section */}
      {activeSubTab === 'coccidiosis' && (
        <div className="space-y-5">
          <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/20 border border-amber-500/40 rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🦠</span>
              <h3 className="font-black text-lg text-white">إدارة الكوكسيديا وخصوصية التربية على الفرشة</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              بما أن التربية بنظام أرضي على الفرشة، فإن حويصلات الكوكسيديا (Eimeria) تتواجد حتماً في بيئة الحقل. التطبيق لا يقترح جرعات علاجية عشوائية؛ بل يحلل رطوبة الفرشة، برنامج العلف، ونتائج الفحص للتدخل العلمي الآمن.
            </p>

            {/* Current Coccidiosis Configuration for Batch */}
            <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <strong>برنامج السيطرة على الكوكسيديا المسجل لهذه الوجبة:</strong>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                  {batch.coccidiosisControlMethod === 'feed_medicated'
                    ? 'برنامج دوائي في العلف (Coccidiostat)'
                    : batch.coccidiosisControlMethod === 'vaccine'
                    ? 'برنامج لقاح حي'
                    : 'برنامج وقائي بالماء / غير محدد'}
                </span>
              </div>

              {batch.coccidiostatProduct && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-slate-300 text-[11px]">
                  <div><strong>اسم المادة في العلف:</strong> {batch.coccidiostatProduct.productName}</div>
                  <div><strong>المادة الفعالة:</strong> {batch.coccidiostatProduct.activeIngredient}</div>
                  <div><strong>التركيز:</strong> {batch.coccidiostatProduct.concentration}</div>
                  <div><strong>الشركة:</strong> {batch.coccidiostatProduct.company || 'غير محدد'}</div>
                </div>
              )}

              {/* Duplicate Prevention Alert */}
              {batch.coccidiosisControlMethod === 'feed_medicated' && (
                <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-600/50 text-amber-200 text-[11px] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    ⚠️ <strong>تنبيه منع التكرار:</strong> العلف يحتوي بالفعل على مضاد كوكسيديا مسجل. تجنب إعطاء جرعات وقائية إضافية في ماء الشرب دون تشخيص سريري مثبت لتفادي السمية ونشوء سلالات مقاومة.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Quick Prevention Checklist for Litter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <h4 className="font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>إجراءات حماية الفرشة لمنع انفجار الكوكسيديا</span>
              </h4>
              <ul className="list-disc list-inside text-slate-400 space-y-1 text-[11px]">
                <li>الحفاظ على رطوبة الفرشة تحت 25% (عدم تكتلها عند الضغط باليد).</li>
                <li>فحص وصيانة كؤوس وحلمات النبل يومياً لمنع التسريب.</li>
                <li>إزالة البقع الرطبة فوراً ووضع نشارة جافة مكانها.</li>
                <li>توفير تهوية كافية لطرد بخار الماء وبقاء هواء الحقل نقياً.</li>
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
              <h4 className="font-bold text-white flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <span>متى يستدعى الطبيب وتُفحص الأمعاء؟</span>
              </h4>
              <ul className="list-disc list-inside text-slate-400 space-y-1 text-[11px]">
                <li>ظهور زرق برتقالي مخاطي أو خطوط دم حمراء في أكثر من 3 أماكن.</li>
                <li>تراجع استهلاك العلف بالتزامن مع قفزة في استهلاك الماء.</li>
                <li>شحوب أرجل الطيور وريش منكوش وانكماش عام.</li>
                <li>ارتفاع الهلاكات اليومية المفاجئ بين عمر 16 و 26 يوماً.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: 7. History & 5-Stage Assessment Protocol */}
      {activeSubTab === 'history' && (
        <div className="space-y-6">
          {/* 5-Stage Assessment Diagnostic Protocol */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white">🩺 بروتوكول التشخيص التقييمي المتدرج (5 مراحل)</h3>
                <p className="text-xs text-slate-400">عند ظهور أي عرض، لا تقفز مباشرة إلى الدواء؛ اتبع مسار التقييم المنهجي.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
              {[
                { stage: '1', title: 'التقييم الشامل', desc: 'العمر، الأعراض، نسبة الهلاكات، البيئة، العلف والماء، وسجل الأيام السابقة.' },
                { stage: '2', title: 'الاحتمالات', desc: 'تحديد أكثر الأسباب المحتملة منطقياً بناءً على عمر القطيع وظروف الفرشة.' },
                { stage: '3', title: 'الأدلة الداعمة', desc: 'ما الذي يثبت أو ينفي كل احتمال؟ فحص الزرق، الأصوات، وتشريح العينات النافقة.' },
                { stage: '4', title: 'التأكيد والمختبر', desc: 'هل يحتاج كشط مجهري، مسحة PCR، فحص حساسية بكتيرية، أو زيارة طبيب؟' },
                { stage: '5', title: 'إجراءات الإدارة الآمنة', desc: 'تعديل البيئة، تدابير الأمان، ووصف الدواء النوعي فقط بالمقادير المعتمدة.' },
              ].map((st) => (
                <div key={st.stage} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-1">
                    {st.stage}
                  </div>
                  <strong className="text-white block">{st.title}</strong>
                  <p className="text-[11px] text-slate-400">{st.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 7 & 14 Days Temporal Problem Correlator */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-blue-400" />
              <h3 className="font-bold text-sm text-white">🔎 التحليل الزمني للأحداث السابقة (آخر 7 و 14 يوماً)</h3>
            </div>
            <p className="text-xs text-slate-400">
              يربط النظام بين التغييرات المسجلة (علف، لقاح، حرارة، أدوية) وبين أي أعراض أو هلاكات لاحقة لكشف الارتباط الزمني.
            </p>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
              <div className="flex items-center justify-between text-slate-300">
                <span>سجل الأيام السابقة للوجبة:</span>
                <span className="font-mono text-emerald-400">{records.length} يوم مسجل</span>
              </div>
              <p className="text-[11px] text-slate-400">
                💡 في حال ملاحظة ارتفاع في الهلاكات اليوم: يقوم النظام بالرجوع تلقائياً لمراجعة اللقاحات والأدوية في آخر 7 أيام وتغيرات استهلاك الماء والعلف في آخر 14 يوماً لإبراز أي صدمة حرارية أو رد فعل تحصيني أو تغيير علفي.
              </p>
            </div>
          </div>

          {/* Disease Memory Records */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-white">🧠 ذاكرة الحالات السابقة المسجلة للوجبة</h4>
              <button
                onClick={() => setIsAddDiseaseOpen(true)}
                className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>تسجيل حالة سابقة</span>
              </button>
            </div>

            {diseaseMemory.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد حالات مرضية مسجلة سابقاً في ذاكرة هذه الوجبة (سجل نظيف بفضل الله).</p>
            ) : (
              <div className="space-y-2">
                {diseaseMemory.map((mem) => (
                  <div key={mem.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <strong className="text-white">{mem.arabicName} ({mem.diseaseName})</strong>
                      <span className="text-slate-400 font-mono">بعمر {mem.ageDays} يوماً ({mem.date})</span>
                    </div>
                    <p className="text-[11px] text-slate-400"><strong>العلاج المستخدم:</strong> {mem.treatmentGiven} — <strong>النتيجة:</strong> {mem.responseOutcome}</p>
                    <p className="text-[11px] text-emerald-400">🔁 إذا تكررت الأعراض مستقبلاً، سيعرض النظام هذه الواقعة للمقارنة دون افتراض التطابق التلقائي.</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: 8. What is Missing? (🔍 شنو ناقص بالوجبة؟) */}
      {activeSubTab === 'audit' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Search className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-base text-white">تدقيق واكتمال البيانات الصحية (شنو ناقص؟)</h3>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
              يفرق بين: غير مطلوب / غير مسجل / غير معروف / مستحق
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* 1. Vaccines Check */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="font-bold text-white flex items-center justify-between">
                <span>💉 التحصينات واللقاحات</span>
                <span className={`text-[11px] font-bold ${dueOrDelayedCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {dueOrDelayedCount > 0 ? 'تحتاج مراجعة' : 'مكتملة حسب الجدول'}
                </span>
              </h4>
              <p className="text-[11px] text-slate-400">
                {dueOrDelayedCount > 0
                  ? `يوجد ${dueOrDelayedCount} لقاح مستحق أو متأخر عن الموعد المقترح لم يتم تسجيل إعطائه بعد.`
                  : 'كافة اللقاحات المقررة حتى عمر اليوم مسجلة ومنفذة.'}
              </p>
            </div>

            {/* 2. Hatchery Info */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="font-bold text-white flex items-center justify-between">
                <span>🐣 لقاحات المفرخ</span>
                <span className="text-[11px] font-bold text-emerald-400">
                  {batch.hasHatcheryVaccines ? 'معرّفة' : 'غير معروفة'}
                </span>
              </h4>
              <p className="text-[11px] text-slate-400">
                {batch.hasHatcheryVaccines === 'yes'
                  ? `تم تسجيل لقاحات المفرخ بنجاح (${batch.hatcheryVaccinesGiven?.length || 0} لقاح).`
                  : 'لم يتم تحديد ما إذا كان المفرخ قد أعطى لقاحات عند الفقس (ينصح بتأكيدها مع المجهز).'}
              </p>
            </div>

            {/* 3. Coccidiosis Program */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="font-bold text-white flex items-center justify-between">
                <span>🦠 برنامج الكوكسيديا</span>
                <span className={`text-[11px] font-bold ${batch.coccidiosisControlMethod ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {batch.coccidiosisControlMethod ? 'مسجل ومعتمد' : 'غير مسجل'}
                </span>
              </h4>
              <p className="text-[11px] text-slate-400">
                {batch.coccidiosisControlMethod
                  ? `طريقة السيطرة: ${batch.coccidiosisControlMethod === 'feed_medicated' ? 'دوائي بالعلف' : 'أخرى'}.`
                  : 'لم يتم تسجيل طريقة السيطرة على الكوكسيديا في إعدادات الوجبة؛ مهم جداً للتربية الأرضية.'}
              </p>
            </div>

            {/* 4. Daily Environmental Records */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <h4 className="font-bold text-white flex items-center justify-between">
                <span>🌡️ قياسات البيئة والفرشة</span>
                <span className="text-[11px] font-bold text-emerald-400">
                  {records.length > 0 ? 'محدثة' : 'ناقصة'}
                </span>
              </h4>
              <p className="text-[11px] text-slate-400">
                {records.length > 0
                  ? `آخر تسجيل بيئي بتاريخ ${lastRecord?.date} (الحرارة ${lastRecord?.temperatureMax}°م، الرطوبة ${lastRecord?.humidityPercent}%).`
                  : 'لا توجد سجلات بيئية يومية؛ مطلوب تسجيل الحرارة والرطوبة اليومية لتقييم المخاطر.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: 9. Pharmacy & Health Products */}
      {activeSubTab === 'pharmacy' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-white">📦 مخزون المنتجات الصحية والأدوية</h3>
              <p className="text-xs text-slate-400">الأدوية واللقاحات والمكملات المتوفرة في صيدلية الحقل مع المادة الفعالة وفترة السحب.</p>
            </div>
            <button
              onClick={() => setIsAddProductOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>إضافة منتج للمخزون</span>
            </button>
          </div>

          {healthProducts.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs">
              لم يتم تعريف أي منتجات في صيدلية الحقل بعد. أضف منتجاتك لتتبع المخزون والربط التلقائي بالمصروفات.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {healthProducts.map((p) => (
                <div key={p.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold block mb-1">
                        {p.category}
                      </span>
                      <h4 className="font-bold text-sm text-white">{p.tradeName}</h4>
                      <span className="text-[11px] text-slate-400">{p.activeIngredient}</span>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold text-sm">
                      {p.remainingStock} {p.unit}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-400 space-y-0.5">
                    <div><strong>الشركة:</strong> {p.company}</div>
                    <div><strong>الاستخدام:</strong> {p.usePurpose}</div>
                    {p.withdrawalDays ? (
                      <div className="text-red-400 font-bold">فترة السحب: {p.withdrawalDays} أيام</div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: 10. Reports */}
      {activeSubTab === 'reports' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-base text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-400" />
              <span>التقرير الصحي للوجبة (ملخص الوقاية والتحصينات)</span>
            </h3>
            <span className="font-mono text-slate-400">الوجبة: {batch.id}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[11px]">اللقاحات المنفذة</span>
              <strong className="text-lg text-emerald-400 font-mono">{completedVaccinesCount}</strong>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[11px]">المواد والعلاجات المسجلة</span>
              <strong className="text-lg text-white font-mono">{healthLogs.length}</strong>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[11px]">المخزون الصيدلاني</span>
              <strong className="text-lg text-white font-mono">{healthProducts.length}</strong>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[11px]">الحالات المسجلة بذاكرة المرض</span>
              <strong className="text-lg text-amber-400 font-mono">{diseaseMemory.length}</strong>
            </div>
          </div>

          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
            <strong className="text-white block">توصيات ختامية وإرشادات أمان دوائي:</strong>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              • التأكد من سلامة فترات السحب لكافة المواد قبل توجيه القطيع إلى التسويق أو المجزرة.<br />
              • توثيق درجات الحرارة والرطوبة في الأسبوع الأخير لمنع النزف الرئوي والإجهاد الحراري.<br />
              • نقل الدروس المستفادة وسجل اللقاحات للوجبة القادمة لتطوير برنامج التحصين الوقائي مع الطبيب البيطري.
            </p>
          </div>
        </div>
      )}

      {/* MODAL: Give Vaccine Form */}
      {isGiveVaccineOpen && selectedVacToGive && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-emerald-500/60 rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">تسجيل إعطاء اللقاح (Vaccination History)</h3>
              </div>
              <button onClick={() => setIsGiveVaccineOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleConfirmGiveVaccine} className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                <strong>اللقاح:</strong> {vacForm.name} — <strong>المرض المستهدف:</strong> {vacForm.target} — <strong>العمر الحالي:</strong> {currentAge} يوماً
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">الشركة المصنعة</label>
                  <input
                    type="text"
                    value={vacForm.company}
                    onChange={(e) => setVacForm({ ...vacForm, company: e.target.value })}
                    placeholder="مثال: Boehringer, MSD, Zoetis"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">السلالة / المادة</label>
                  <input
                    type="text"
                    value={vacForm.strain}
                    onChange={(e) => setVacForm({ ...vacForm, strain: e.target.value })}
                    placeholder="مثال: Clone 30 / LaSota"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">رقم التشغيلة (Batch / Lot No)</label>
                  <input
                    type="text"
                    value={vacForm.batchNum}
                    onChange={(e) => setVacForm({ ...vacForm, batchNum: e.target.value })}
                    placeholder="LOT-12345"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">طريقة الإعطاء</label>
                  <select
                    value={vacForm.route}
                    onChange={(e) => setVacForm({ ...vacForm, route: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="ماء الشرب">ماء الشرب</option>
                    <option value="رش (سبراي)">رش (سبراي)</option>
                    <option value="تقطير عين">تقطير عين</option>
                    <option value="حقن عضلي / تحت الجلد">حقن عضلي / تحت الجلد</option>
                    <option value="وخز الجناح">وخز الجناح</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">من قام بالإعطاء</label>
                  <input
                    type="text"
                    value={vacForm.administeredBy}
                    onChange={(e) => setVacForm({ ...vacForm, administeredBy: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">التكلفة المالية إن وجدت (د.ع)</label>
                  <NumberInput
                    value={vacForm.cost}
                    onChange={(e) => setVacForm({ ...vacForm, cost: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">ملاحظات التحصين وظروف الماء / التعطيش</label>
                <textarea
                  rows={2}
                  value={vacForm.notes}
                  onChange={(e) => setVacForm({ ...vacForm, notes: e.target.value })}
                  placeholder="تم التعطيش ساعتين، استخدام حليب منزوع الدسم لحماية الفيروس، ماء خالي من الكلور..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsGiveVaccineOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg"
                >
                  تأكيد وحفظ في السجل الصحي
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Health Administration Log */}
      {isAddLogOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-emerald-500/60 rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">تسجيل مادة / علاج جديد (Health Log)</h3>
              </div>
              <button onClick={() => setIsAddLogOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveHealthLogSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">الفئة</label>
                  <select
                    value={logForm.category}
                    onChange={(e) => setLogForm({ ...logForm, category: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="vitamin">فيتامين ومكمل</option>
                    <option value="anticoccidial">مضاد كوكسيديا</option>
                    <option value="antibiotic">مضاد بكتيري</option>
                    <option value="electrolyte">أملاح وإلكترولايت</option>
                    <option value="vaccine">لقاح</option>
                    <option value="other">أخرى / مطهر</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">اسم المنتج التجاري</label>
                  <input
                    type="text"
                    required
                    value={logForm.productName}
                    onChange={(e) => setLogForm({ ...logForm, productName: e.target.value })}
                    placeholder="مثال: كولستين 20%، فيتامين AD3E"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">المادة الفعالة والتركيز</label>
                  <input
                    type="text"
                    value={logForm.activeIngredient}
                    onChange={(e) => setLogForm({ ...logForm, activeIngredient: e.target.value })}
                    placeholder="Colistin Sulfate 20%"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">فترة السحب (أيام) - مهم جداً</label>
                  <NumberInput
                    min="0"
                    value={logForm.withdrawalDays}
                    onChange={(e) => setLogForm({ ...logForm, withdrawalDays: parseInt(e.target.value) || 0 })}
                    placeholder="0 إذا لم يوجد"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-red-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">الجرعة وطريقة الإعطاء</label>
                  <input
                    type="text"
                    value={logForm.dosage}
                    onChange={(e) => setLogForm({ ...logForm, dosage: e.target.value })}
                    placeholder="1 جم / لتر ماء لمدة 3 أيام"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">التكلفة المالية (د.ع) - ترحيل للمصروفات</label>
                  <NumberInput
                    min="0"
                    value={logForm.cost}
                    onChange={(e) => setLogForm({ ...logForm, cost: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">سبب الاستخدام والحالة المرتبطة</label>
                <input
                  type="text"
                  value={logForm.reason}
                  onChange={(e) => setLogForm({ ...logForm, reason: e.target.value })}
                  placeholder="وقائي / علاج إسهال برتقالي / دعم بعد التحصين"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={logForm.notes}
                  onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddLogOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg"
                >
                  حفظ في السجل الصحي والمالي
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL: Disease Information */}
      {selectedDisease && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-emerald-500/60 rounded-3xl w-full max-w-2xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold">
                  {selectedDisease.pathogenType}
                </span>
                <h3 className="font-bold text-lg text-white mt-1">{selectedDisease.arabicName} ({selectedDisease.name})</h3>
                <span className="text-xs text-slate-400 font-mono">المسبب: {selectedDisease.pathogenName}</span>
              </div>
              <button onClick={() => setSelectedDisease(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <strong className="text-emerald-400 block mb-1">خصوصية التربية على الفرشة والعمر الشائع:</strong>
                <p className="text-[11px] text-slate-300">{selectedDisease.floorRearingRelevance}</p>
                <p className="text-[11px] text-slate-400 mt-1"><strong>العمر الشائع:</strong> {selectedDisease.commonAge}</p>
              </div>

              <div>
                <strong className="text-white block mb-1">العلامات السريرية:</strong>
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {selectedDisease.clinicalSigns.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>

              <div>
                <strong className="text-amber-300 block mb-1">العلامات التشريحية المرضية:</strong>
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {selectedDisease.necropsyFindings.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              </div>

              <div>
                <strong className="text-white block mb-1">التشخيص التفريقي وطرق التأكيد:</strong>
                <p className="text-slate-400">يشتبه مع: {selectedDisease.differentialDiagnosis.join(', ')}</p>
                <p className="text-slate-400 mt-1">تأكيد التشخيص عبر: {selectedDisease.confirmationMethods.join(' • ')}</p>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <strong className="text-blue-300 block mb-1">الإجراءات الوقائية والتحصينات المرتبطة:</strong>
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {selectedDisease.prevention.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
                <div className="mt-2 text-[11px] text-emerald-400">
                  <strong>اللقاحات:</strong> {selectedDisease.associatedVaccines.join(', ')}
                </div>
              </div>

              <div className="p-3 bg-red-950/30 border border-red-800/40 rounded-xl text-[11px]">
                <strong className="text-red-300 block">هل العلاج بالمضاد الحيوي مناسب؟</strong>
                <p className="text-slate-300 mt-0.5">{selectedDisease.antibioticNotes}</p>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                onClick={() => setSelectedDisease(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 text-white font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL MODAL: Vitamin / Nutrient Information */}
      {selectedNutrient && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-emerald-500/60 rounded-3xl w-full max-w-xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold">
                  {selectedNutrient.category}
                </span>
                <h3 className="font-bold text-lg text-white mt-1">{selectedNutrient.arabicName}</h3>
                <span className="text-xs text-slate-400 font-mono">{selectedNutrient.name}</span>
              </div>
              <button onClick={() => setSelectedNutrient(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="p-3 bg-blue-950/30 border border-blue-800/50 rounded-xl text-[11px]">
                <strong className="text-blue-300 block mb-1">هل العلف التجاري الكامل يوفره أصلًا؟</strong>
                <p className="text-slate-300">{selectedNutrient.feedProvisionExplanation}</p>
              </div>

              <div>
                <strong className="text-white block mb-1">الوظائف الأساسية:</strong>
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {selectedNutrient.primaryFunctions.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              </div>

              <div>
                <strong className="text-amber-300 block mb-1">علامات النقص المحتملة:</strong>
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {selectedNutrient.deficiencySymptoms.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <strong className="text-emerald-400 block mb-1">متى تكون الإضافة مبررة فعلاً؟</strong>
                <ul className="list-disc list-inside text-slate-400 space-y-0.5">
                  {selectedNutrient.whenJustified.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>

              <div className="p-3 bg-red-950/30 border border-red-800/40 rounded-xl text-[11px]">
                <strong className="text-red-300 block mb-1">مخاطر الاستخدام العشوائي والإفراط:</strong>
                <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                  {selectedNutrient.randomUsageRisks.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>

              <p className="text-[11px] text-emerald-300 italic bg-emerald-950/20 p-2.5 rounded-xl border border-emerald-800/30">
                💡 <strong>النصيحة البيطرية:</strong> {selectedNutrient.veterinaryAdvisory}
              </p>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                onClick={() => setSelectedNutrient(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 text-white font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add Custom Vaccine to Schedule */}
      {isAddCustomVacOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-emerald-500/60 rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-base text-white">إضافة لقاح مخصص لبرنامج الوجبة</h3>
              </div>
              <button onClick={() => setIsAddCustomVacOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateCustomVaccineSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">اسم اللقاح التجاري</label>
                  <input
                    type="text"
                    required
                    value={customVacForm.name}
                    onChange={(e) => setCustomVacForm({ ...customVacForm, name: e.target.value })}
                    placeholder="مثال: LaSota, Nobilis ND, Cevac"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">العمر الموصى به (أيام)</label>
                  <NumberInput
                    min="1"
                    required
                    value={customVacForm.age}
                    onChange={(e) => setCustomVacForm({ ...customVacForm, age: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">رمز المرض المستهدف (ND / IB / IBD...)</label>
                  <input
                    type="text"
                    required
                    value={customVacForm.target}
                    onChange={(e) => setCustomVacForm({ ...customVacForm, target: e.target.value })}
                    placeholder="ND, IB, IBD, AI, Fowl Pox"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">اسم المرض بالعربي</label>
                  <input
                    type="text"
                    value={customVacForm.targetArabic}
                    onChange={(e) => setCustomVacForm({ ...customVacForm, targetArabic: e.target.value })}
                    placeholder="النيوكاسل، الجمبورو، الجدري..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">طريقة الإعطاء</label>
                  <select
                    value={customVacForm.route}
                    onChange={(e) => setCustomVacForm({ ...customVacForm, route: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="ماء الشرب">ماء الشرب</option>
                    <option value="رش (سبراي)">رش (سبراي)</option>
                    <option value="تقطير عين">تقطير عين</option>
                    <option value="حقن عضلي / تحت الجلد">حقن عضلي / تحت الجلد</option>
                    <option value="وخز الجناح">وخز الجناح</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">الشركة المصنعة (اختياري)</label>
                  <input
                    type="text"
                    value={customVacForm.company}
                    onChange={(e) => setCustomVacForm({ ...customVacForm, company: e.target.value })}
                    placeholder="MSD, Zoetis, Boehringer..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">سبب اللقاح / الملاحظات (لماذا هذا اللقاح؟)</label>
                <textarea
                  rows={2}
                  value={customVacForm.whyExplanation}
                  onChange={(e) => setCustomVacForm({ ...customVacForm, whyExplanation: e.target.value })}
                  placeholder="جرعة منشطة، توصية طبيب الحقل، وباء مستوطن في المنطقة..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddCustomVacOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-900/40"
                >
                  حفظ وإضافة للجدول الزمني
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Deletion Confirmation */}
      {deleteConfirm.isOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-500/60 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-scale-up">
            <div className="flex items-center gap-3 text-red-400">
              <div className="w-10 h-10 rounded-2xl bg-red-500/20 flex items-center justify-center text-red-400 border border-red-500/30">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-white">تأكيد المسح / الحذف</h3>
                <p className="text-[11px] text-slate-400">إذا أضفت هذا العنصر بالخطأ وتريد إزالته</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
              <p>هل أنت متأكد من مسح وحذف:</p>
              <strong className="block text-red-300 font-bold mt-1 text-sm">{deleteConfirm.title}</strong>
              <span className="text-[11px] text-slate-400 block mt-1">
                سيتم حذفه نهائياً من الوجبة دون التأثير على باقي السجلات والإحصائيات.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm({ isOpen: false, type: 'vaccine', id: '', title: '' })}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs shadow-lg shadow-red-950/50"
              >
                نعم، مسح الآن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Treatment Modal */}
      <EditTreatmentModal
        isOpen={isEditTreatmentOpen}
        onClose={() => {
          setIsEditTreatmentOpen(false);
          setSelectedLogToEdit(null);
          setSelectedDayRecordToEdit(null);
        }}
        log={selectedLogToEdit}
        dayRecordInfo={selectedDayRecordToEdit}
        onSaveLog={(updatedLog) => {
          onSaveHealthLog(updatedLog);
          if (onUpdateDayMedication) {
            onUpdateDayMedication(updatedLog.ageDays, updatedLog.productName);
          }
        }}
        onDeleteLog={(id) => {
          if (onDeleteHealthLog) {
            onDeleteHealthLog(id);
          }
        }}
        onUpdateDayMedication={onUpdateDayMedication}
      />
    </div>
  );
};
