import React, { useState, useEffect } from 'react';
import { Batch, DailyRecord } from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import { NumberInput } from './NumberInput';

import {
  Compass,
  Thermometer,
  Droplets,
  Wheat,
  Activity,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  Save,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Info,
  Wind,
  Sun,
  Moon,
  Syringe,
  Eye,
  Loader2
} from 'lucide-react';

interface TodayCompanionViewProps {
  batch: Batch;
  records: DailyRecord[];
  onSaveRecord: (record: DailyRecord) => void;
  onNavigateTab: (tab: string) => void;
  onShowWhyModal: (title: string, reason: string) => void;
}

export const TodayCompanionView: React.FC<TodayCompanionViewProps> = ({
  batch,
  records,
  onSaveRecord,
  onNavigateTab,
  onShowWhyModal,
}) => {
  // Determine current day from batch start date
  const now = new Date();
  const startDate = new Date(batch.startDate);
  const diffTime = Math.abs(now.getTime() - startDate.getTime());
  const calculatedDayFromDate = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  
  // Last recorded day
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const initialAge = lastRecord ? lastRecord.ageDays : calculatedDayFromDate;

  // Selected age to review
  const [selectedAge, setSelectedAge] = useState<number>(initialAge);

  // Standard for selected age
  const standard = getStandardForAge(selectedAge);

  // Existing record for this age if already entered
  const existingRecordForDay = records.find((r) => r.ageDays === selectedAge);

  // Farmer's actual inputs
  const [measuredTemp, setMeasuredTemp] = useState<number>(existingRecordForDay ? existingRecordForDay.temperatureMax : standard.targetTempMaxC);
  const [measuredHumidity, setMeasuredHumidity] = useState<number>(existingRecordForDay ? existingRecordForDay.humidityPercent : standard.targetHumidityPercent);
  const [actualFeedKg, setActualFeedKg] = useState<number>(
    existingRecordForDay
      ? existingRecordForDay.feedIntakeKg
      : Math.round((standard.dailyFeedGrams * (lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount)) / 1000)
  );
  const [actualWaterLiters, setActualWaterLiters] = useState<number>(
    existingRecordForDay
      ? existingRecordForDay.waterIntakeLiters
      : Math.round((standard.dailyWaterMl * (lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount)) / 1000)
  );
  const [actualMortality, setActualMortality] = useState<number>(existingRecordForDay ? existingRecordForDay.mortalityCount : 0);
  const [actualWeightGrams, setActualWeightGrams] = useState<number>(existingRecordForDay ? existingRecordForDay.averageWeightGrams : standard.targetWeightGrams);

  // Symptoms and Field Observations
  const [droppingsType, setDroppingsType] = useState<string>('normal');
  const [respiratorySound, setRespiratorySound] = useState<string>('clear');
  const [birdBehavior, setBirdBehavior] = useState<string>('active');
  const [litterState, setLitterState] = useState<'dry' | 'moderate' | 'caked' | 'wet'>(
    existingRecordForDay ? existingRecordForDay.litterCondition : 'dry'
  );
  const [userObservations, setUserObservations] = useState<string>(existingRecordForDay ? existingRecordForDay.notes : '');

  // AI Diagnostic State
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  // Update form inputs when selectedAge changes or existingRecord changes
  useEffect(() => {
    const rec = records.find((r) => r.ageDays === selectedAge);
    const std = getStandardForAge(selectedAge);
    const currentFlockCount = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;

    if (rec) {
      setMeasuredTemp(rec.temperatureMax);
      setMeasuredHumidity(rec.humidityPercent);
      setActualFeedKg(rec.feedIntakeKg);
      setActualWaterLiters(rec.waterIntakeLiters);
      setActualMortality(rec.mortalityCount);
      setActualWeightGrams(rec.averageWeightGrams);
      setLitterState(rec.litterCondition);
      setUserObservations(rec.notes || '');
    } else {
      setMeasuredTemp(std.targetTempMaxC);
      setMeasuredHumidity(std.targetHumidityPercent);
      setActualFeedKg(Math.round((std.dailyFeedGrams * currentFlockCount) / 1000));
      setActualWaterLiters(Math.round((std.dailyWaterMl * currentFlockCount) / 1000));
      setActualMortality(0);
      setActualWeightGrams(std.targetWeightGrams);
      setUserObservations('');
    }
    setAiAnalysis(null);
  }, [selectedAge]);

  const currentBirdsCount = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const targetFlockFeedKg = Math.round((standard.dailyFeedGrams * currentBirdsCount) / 1000);
  const targetFlockWaterLiters = Math.round((standard.dailyWaterMl * currentBirdsCount) / 1000);
  const maxNormalMortalityCount = Math.max(1, Math.round(standard.maxExpectedDailyMortalityRate * (batch.initialChicksCount / 100)));

  // Calculated Ratios
  const calculatedFeedPerBirdGrams = currentBirdsCount > 0 ? (actualFeedKg * 1000) / currentBirdsCount : 0;
  const calculatedWaterPerBirdMl = currentBirdsCount > 0 ? (actualWaterLiters * 1000) / currentBirdsCount : 0;
  const waterToFeedRatio = actualFeedKg > 0 ? actualWaterLiters / actualFeedKg : 1.9;

  // Automated Discrepancy & Root Cause Analysis
  interface IssueDiagnosis {
    severity: 'danger' | 'warning' | 'info';
    parameter: string;
    title: string;
    observedVsTarget: string;
    possibleCauses: string[];
    potentialImpacts: string[];
    immediateAction: string;
    scientificReason: string;
  }

  const detectedIssues: IssueDiagnosis[] = [];

  // 1. Temperature Analysis
  if (measuredTemp > standard.targetTempMaxC + 1.5) {
    detectedIssues.push({
      severity: 'danger',
      parameter: 'درجة الحرارة',
      title: 'ارتفاع في درجة حرارة الحظيرة (إجهاد حراري Heat Stress)',
      observedVsTarget: `الحرارة المقاسة ${measuredTemp}°م أعلى من الحد الأقصى المطلوب (${standard.targetTempMaxC}°م)`,
      possibleCauses: [
        'عدم كفاية سحب مراوح الشفط الرئيسية أو انسداد الفلاتر',
        'تأخر تشغيل خلايا التبريد التبخيري (Cooling Pads)',
        'استمرار عمل الدفايات بدون توقف نتيجة عطل الثرموستات الحساس',
        'كثافة طيور عالية في المتر المربع تحبس الحرارة في القاعة',
      ],
      potentialImpacts: [
        'لهاث الطيور (Panting) لتبديد الحرارة يسبب فقدان غاز CO2 وقلاء تنفسي (Alkalosis)',
        'انخفاض استهلاك العلف اليومي بنسبة 15% إلى 30%',
        'شرب كميات مفرطة من الماء تؤدي إلى فرشة رطبة وإسهال مائي',
      ],
      immediateAction: 'زيادة عدد مراوح الشفط فوراً، تشغيل مضخات التبريد على فترات نبضية، رفع المعالف في ساعات الذروة، وإضافة فيتامين C وأملاح كهرلية (Electrolytes) إلى ماء الشرب.',
      scientificReason: 'الدجاج لا يمتلك غدداً عرقية؛ لذلك يلجأ إلى اللهاث لتبخير الماء من الرئتين، ومع استمرار الحرارة يتراجع استهلاك العلف ويتعرض الطائر لهبوط قلبي.',
    });
  } else if (measuredTemp < standard.targetTempMinC - 1.5) {
    detectedIssues.push({
      severity: 'danger',
      parameter: 'درجة الحرارة',
      title: 'انخفاض في درجة حرارة الحظيرة (صدمة برد Cold Stress)',
      observedVsTarget: `الحرارة المقاسة ${measuredTemp}°م أقل من الحد الأدنى المطلوب (${standard.targetTempMinC}°م)`,
      possibleCauses: [
        'تسريب تيارات هوائية باردة من فتحات التهوية أو الأبواب',
        'ضعف أداء الدفايات أو انخفاض ضغط الغاز/الوقود',
        'تهوية زائدة عن حاجة الطيور لعمر هذا اليوم',
      ],
      potentialImpacts: [
        'تكدس وتجمع الصيصان فوق بعضها مما يؤدي للاختناق والموت المفاجئ',
        'تأخر امتصاص كيس المح (Yolk Sac) والإصابة بالتهاب السرة المزمن',
        'استهلاك طاقة العلف في تدفئة الجسم بدلاً من النمو وزيادة الوزن',
      ],
      immediateAction: 'رفع مستوى التدفئة فوراً، فحص عوازل القاعة وسد أي تسريب هواء مباشر، التأكد من عدم وصول هواء بارد إلى مستوى ظهور الطيور، وتقديم ماء دافئ (20-22°م).',
      scientificReason: 'في الأيام الأولى، انخفاض حرارة الصوص دون 40°م الداخلية يعطل إنزيمات الهضم والمناعة ويزيد هلاكات الأسبوع الأول.',
    });
  }

  // 2. Humidity Analysis
  if (selectedAge <= 7 && measuredHumidity < 50) {
    detectedIssues.push({
      severity: 'warning',
      parameter: 'الرطوبة النسبية',
      title: 'انخفاض حاد في الرطوبة خلال فترة التحضين (جفاف الصوص)',
      observedVsTarget: `الرطوبة المقاسة ${measuredHumidity}% أقل بكثير من الهدف المطلوب (60-70%)`,
      possibleCauses: [
        'عمل الهيترات ومصادر التدفئة لساعات طويلة دون تعويض الرطوبة',
        'تهوية جافة تسحب رطوبة العنبر بسرعة',
      ],
      potentialImpacts: [
        'جفاف الأغشية المخاطية في القصبات الهوائية وسهولة دخول ذرات الغبار والبكتيريا',
        'جفاف أقدام وجسم الصوص وفقدان وزن سريع في أول أسبوع',
      ],
      immediateAction: 'رش رذاذ ماء خفيف أو ماء دافئ على الممرات والجدران لرفع الرطوبة إلى 65% فوراً مع تقليل التيارات الجافة.',
      scientificReason: 'رطوبة 60-70% في أول أسبوع تمنع التبخر المفرط للماء من جسم الصوص بعد خروجه من رطوبة المفقس العالية.',
    });
  } else if (measuredHumidity > 72) {
    detectedIssues.push({
      severity: 'warning',
      parameter: 'الرطوبة النسبية',
      title: 'ارتفاع رطوبة الحظيرة وخطر بلل وتكتل الفرشة',
      observedVsTarget: `الرطوبة المقاسة ${measuredHumidity}% أعلى من الموصى بها (55-65%)`,
      possibleCauses: [
        'نقص التهوية الدنيا (Minimum Ventilation) وعدم سحب الهواء الرطب',
        'تسريب من حلمات خطوط المياه (Nipples) أو أطباق الشرب',
        'إفرازات برازية مائية ناتجة عن مشكلة معوية',
      ],
      potentialImpacts: [
        'تخمر النشارة وتصاعد غاز الأمونيا الخانق',
        'تقرحات وسائد القدمين وحروق الصدر (Footpad & Breast Blisters)',
        'تكاثر بويضات طفيل الكوكسيديا في النشارة الرطبة الدافئة',
      ],
      immediateAction: 'رفع دورات التهوية الدنيا لسحب الرطوبة من سقف القاعة، تقليب الأجزاء الرطبة من الفرشة وإضافة نشارة جافة معقمة، وفحص ضغط خطوط النبل.',
      scientificReason: 'الفرشة الرطبة تفقد قدرتها على امتصاص فضلات الطيور وتبدأ البكتيريا اللاهوائية بإنتاج غاز النشادر (الأمونيا) الحارق للقصبات.',
    });
  }

  // 3. Water-to-Feed Ratio Analysis
  if (waterToFeedRatio > 2.25) {
    detectedIssues.push({
      severity: 'warning',
      parameter: 'نسبة الماء إلى العلف',
      title: 'استهلاك ماء مرتفع جداً مقارنة بالعلف (نسبة ' + waterToFeedRatio.toFixed(2) + ' : 1)',
      observedVsTarget: `نسبة شرب الماء (${waterToFeedRatio.toFixed(2)}) أعلى من المعيار الطبيعي (1.80 - 2.00)`,
      possibleCauses: [
        'ارتفاع درجات الحرارة داخل القاعة ولجوء الطيور للشرب لتبريد أمعائها',
        'بداية نشاط طفيل الكوكسيديا المعوية أو التهاب الأمعاء النخري (Enteritis)',
        'ملوحة زائدة في مياه البئر أو زيادة نسبة الأملاح في خلطة العلف',
      ],
      potentialImpacts: [
        'إسهالات مائية تبلل الفرشة بسرعة وتخرب جودة النشارة',
        'غسيل المغذيات والأملاح من أمعاء الطائر وتراجع معدل التحويل الغذائي FCR',
      ],
      immediateAction: 'فحص ملوحة الماء (TDS)، فحص عينات البراز بحثاً عن مخاط برتقالي أو دماء، والتأكد من برودة الحظيرة وخفض الحرارة إن كانت مرتفعة.',
      scientificReason: 'التهاب بطانة الأمعاء يمنع امتصاص الماء مما يسبب عطشاً دائماً للطائر وإسهالاً مستمراً.',
    });
  } else if (waterToFeedRatio < 1.55 && actualFeedKg > 0) {
    detectedIssues.push({
      severity: 'warning',
      parameter: 'نسبة الماء إلى العلف',
      title: 'تراجع ملحوظ في استهلاك الماء (نسبة ' + waterToFeedRatio.toFixed(2) + ' : 1)',
      observedVsTarget: `نسبة شرب الماء (${waterToFeedRatio.toFixed(2)}) أقل من الحد الأدنى المقبول (1.70)`,
      possibleCauses: [
        'انسداد في حلمات النبل أو وجود هواء حبيس في أنابيب الشرب',
        'ضغط ماء منخفض جداً في نهايات الخطوط',
        'طعم غير مستساغ أو مر بسبب دواء أو مكمل مضاف حديثاً للماء',
        'برودة ماء الشرب الشديدة أو حرارة الماء الزائدة في الخزانات المعرضة للشمس',
      ],
      potentialImpacts: [
        'توقف الطائر عن تناول العلف فوراً (امتناع الطيور عن الأكل)',
        'جفاف عام وتدهور وزن القطيع وارتفاع الهلاكات',
      ],
      immediateAction: 'فتح نهايات خطوط الماء لتصريف الهواء، فحص تدفق الحلمات (يجب أن تتدفق بمعدل 60-80 مل/دقيقة)، وفحص طعم ورائحة الماء في الخزانات.',
      scientificReason: 'الطائر لا يأكل حبة علف واحدة إذا لم يشرب ما يكفي لترطيبها في الحوصلة لتسهيل هضمها.',
    });
  }

  // 4. Mortality Spike Analysis
  if (actualMortality > maxNormalMortalityCount) {
    detectedIssues.push({
      severity: 'danger',
      parameter: 'الهلاكات اليومية',
      title: `ارتفاع ملحوظ في عدد الهلاكات لليوم (${actualMortality} طيور)`,
      observedVsTarget: `العدد المسجل اليوم (${actualMortality}) يتجاوز الحد الطبيعي المتوقع لعمر ${selectedAge} يوماً وهو ${maxNormalMortalityCount} طيور`,
      possibleCauses: [
        selectedAge <= 5
          ? 'مشاكل في مفرخ الاستلام (التهاب سرة ومح، اختناق في صناديق النقل، تباين حراري)'
          : selectedAge <= 15
          ? 'تفاعل لقاحي حاد، عدوى تنفسية مبكرة، أو بداية إصابة بالجمبورو/الكوكسيديا'
          : 'سموم فطرية في العلف، استسقاء وهبوط قلبي، أو وباء فيروسي (نيوكاسل / إنفلونزا)',
      ],
      potentialImpacts: [
        'خسارة مباشرة في رأس المال وزيادة تكلفة الصوص الواحد',
        'انتشار محتمل للعدوى بين باقي طيور القاعة إذا كانت بكتيرية أو فيروسية',
      ],
      immediateAction: 'عزل وتشريح الهلاكات فوراً لفحص كيس المح، الأكياس الهوائية، القصبة الهوائية، الكبد، والأمعاء، والتواصل مع الطبيب البيطري.',
      scientificReason: 'الهلاك المفاجئ الذي يتجاوز ضعف المعدل الطبيعي لا يكون عشوائياً، بل ينذر ببدء منحنى وبائي يحتاج تدخلاً خلال 12 ساعة.',
    });
  }

  // 5. Clinical Symptoms Analysis
  if (droppingsType === 'bloody') {
    detectedIssues.push({
      severity: 'danger',
      parameter: 'الأعراض والفضلات',
      title: '🚨 اشتباه شديد بإصابة الكوكسيديا الأعورية (Caecal Coccidiosis)',
      observedVsTarget: 'ملاحظة دماء صريحة أو كتل مدممة في براز الطيور',
      possibleCauses: ['انفجار أكياس طفيل إيميريا تينيلا (Eimeria tenella) في الأعورين نتيجة رطوبة ودفء الفرشة'],
      potentialImpacts: ['نزيف داخلي حاد وفقر دم ونفوق سريع خلال 24-48 ساعة'],
      immediateAction: 'إعطاء مضاد كوكسيديا فوري في ماء الشرب (مثل تولترازوريل Toltrazuril أو أمبروليوم Amprolium مع فيتامين K3 لوقف النزيف) بعد تأكيد الطبيب البيطري.',
      scientificReason: 'الكوكسيديا تدمر الخلايا المبطنة للأعورين مسببة تمزق الأوعية الدموية الدقيقة وفقدان الدم.',
    });
  } else if (droppingsType === 'foamy_brown') {
    detectedIssues.push({
      severity: 'warning',
      parameter: 'الأعراض والفضلات',
      title: 'اشتباه بالتهاب الأمعاء النخري (Clostridial Enteritis)',
      observedVsTarget: 'براز بني رغوي أو فضلات رخوة مع رائحة كريهة مميزة',
      possibleCauses: ['تكاثر بكتيريا كلوستريديا بيرفرنجنز (Clostridium perfringens) نتيجة تلف بطانة الأمعاء'],
      potentialImpacts: ['تآكل بطانة الأمعاء، مرور سريع للعلف دون امتصاص، وتدهور معامل التحويل FCR'],
      immediateAction: 'استخدام منظمات ومطهرات معوية، أحماض عضوية في الماء لخفض درجة حموضة الأمعاء، وتقليل لزوجة العلف.',
      scientificReason: 'تغير حموضة الأمعاء يسمح للبكتيريا اللاهوائية بإنتاج سموم معوية تذيب الغشاء المخاطي الواقي.',
    });
  }

  if (respiratorySound === 'gurgling' || respiratorySound === 'gasping') {
    detectedIssues.push({
      severity: 'danger',
      parameter: 'الجهاز التنفسي',
      title: 'أعراض تنفسية حادة (خرخرة / شخير أو لهاث ومد رقبة)',
      observedVsTarget: 'سماع أصوات شخير رطبة أو مد الطيور لأعناقها بحثاً عن الأكسجين',
      possibleCauses: ['التهاب القصبات الهوائية (IB)، المايكوبلازما (CRD)، أو انسداد القصبة بإفرازات صديدية بعد لقاح نيوكاسل'],
      potentialImpacts: ['انسداد مجرى التنفس، التواء الأكياس الهوائية، وهلاكات بالاختناق ليلاً'],
      immediateAction: 'فحص عيون الطيور، تشغيل التهوية ببطء دون تبريد الصوص، استخدام موسعات شعب هوائية ومذيبات بلغم في الماء.',
      scientificReason: 'تراكم المخاط والصديد في تفرع القصبة الهوائية (Syrynx) يمنع تبادل الغازات ويؤدي إلى الاختناق.',
    });
  }

  // Handle Save Record
  const handleSaveToDailyLog = () => {
    const isEditingExistingDay = Boolean(existingRecordForDay);
    const startCount = existingRecordForDay
      ? existingRecordForDay.startBirdsCount
      : (lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount);
    const endCount = Math.max(0, startCount - actualMortality);
    const dailyMortRate = startCount > 0 ? (actualMortality / startCount) * 100 : 0;

    const prevCumulative = isEditingExistingDay
      ? ((existingRecordForDay?.calculated.cumulativeMortality || 0) - (existingRecordForDay?.mortalityCount || 0))
      : (lastRecord ? lastRecord.calculated.cumulativeMortality : 0);
    const cumulativeMortality = prevCumulative + actualMortality;
    const cumulativeMortRate = batch.initialChicksCount > 0 ? (cumulativeMortality / batch.initialChicksCount) * 100 : 0;

    const recordDate = new Date(startDate);
    recordDate.setDate(startDate.getDate() + (selectedAge - 1));
    const dateStr = recordDate.toISOString().split('T')[0];

    let combinedNotes = userObservations;
    if (droppingsType !== 'normal') combinedNotes += ` | فضلات: ${droppingsType}`;
    if (respiratorySound !== 'clear') combinedNotes += ` | تنفس: ${respiratorySound}`;
    if (birdBehavior !== 'active') combinedNotes += ` | سلوك: ${birdBehavior}`;

    const newRecord: DailyRecord = {
      id: existingRecordForDay ? existingRecordForDay.id : `REC-${batch.id}-${selectedAge}`,
      batchId: batch.id,
      date: dateStr,
      ageDays: selectedAge,
      startBirdsCount: startCount,
      mortalityCount: actualMortality,
      cullsCount: existingRecordForDay ? existingRecordForDay.cullsCount : 0,
      endBirdsCount: endCount,
      feedIntakeKg: actualFeedKg,
      waterIntakeLiters: actualWaterLiters,
      averageWeightGrams: actualWeightGrams,
      temperatureMin: Math.floor(measuredTemp - 1),
      temperatureMax: Math.ceil(measuredTemp),
      humidityPercent: measuredHumidity,
      ventilationLevel: standard.minVentilationCfmPerBird > 1 ? 'نفقية' : 'انتقالية',
      lightingHours: standard.lightingHours,
      litterCondition: litterState,
      symptoms: detectedIssues.length > 0 ? detectedIssues.map((i) => i.title).join(' | ') : '',
      medicationsGiven: existingRecordForDay?.medicationsGiven || '',
      vaccinesGiven: standard.scheduledIntervention || '',
      supplementsGiven: existingRecordForDay?.supplementsGiven || '',
      notes: combinedNotes,
      hasIssue: detectedIssues.length > 0,
      calculated: {
        dailyMortalityRate: dailyMortRate,
        cumulativeMortality,
        cumulativeMortalityRate: cumulativeMortRate,
        feedPerBirdGrams: calculatedFeedPerBirdGrams,
        waterPerBirdMl: calculatedWaterPerBirdMl,
        waterToFeedRatio: waterToFeedRatio,
        adgGrams: lastRecord ? actualWeightGrams - lastRecord.averageWeightGrams : 42,
        fcrEstimated: actualWeightGrams > 0 ? (standard.cumulativeFeedGrams / actualWeightGrams) : 1.25,
      },
    };

    onSaveRecord(newRecord);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 4000);
  };

  // Run AI Diagnostic
  const handleRequestAiDiagnosis = async () => {
    setAiLoading(true);
    try {
      const payload = {
        batchContext: {
          batchId: batch.id,
          batchName: batch.name,
          breed: batch.breed,
          ageDays: selectedAge,
          currentBirds: currentBirdsCount,
          totalMortalitySoFar: lastRecord ? lastRecord.calculated.cumulativeMortality : 0,
          houseAreaM2: batch.houseAreaM2,
          recentRecords: records.slice(-30),
        },
        diagnosticData: {
          ageDays: selectedAge,
          targetStandard: {
            targetTemp: `${standard.targetTempMinC} - ${standard.targetTempMaxC}°C`,
            targetHumidity: `${standard.targetHumidityPercent}%`,
            targetFeedPerBird: `${standard.dailyFeedGrams}g`,
            targetWaterPerBird: `${standard.dailyWaterMl}ml`,
          },
          actualReadings: {
            temperature: `${measuredTemp}°C`,
            humidity: `${measuredHumidity}%`,
            feedKg: `${actualFeedKg} kg (${Math.round(calculatedFeedPerBirdGrams)}g/bird)`,
            waterLiters: `${actualWaterLiters} L (${Math.round(calculatedWaterPerBirdMl)}ml/bird)`,
            waterToFeedRatio: waterToFeedRatio.toFixed(2),
            mortalityToday: actualMortality,
            weightGrams: actualWeightGrams,
            droppings: droppingsType,
            respiration: respiratorySound,
            behavior: birdBehavior,
            litter: litterState,
            farmerNotes: userObservations,
          },
          detectedIssues: detectedIssues.map((d) => ({
            title: d.title,
            severity: d.severity,
            action: d.immediateAction,
          })),
        },
      };

      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error('فشل استدعاء المساعد الذكي');
      const data = await response.json();
      setAiAnalysis(data.analysis);
    } catch (err: any) {
      setAiAnalysis(`تعذر الاتصال بالمساعد الذكي: ${err.message || 'خطأ في الشبكة'}`);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header and Age Selector */}
      <div className="bg-gradient-to-r from-emerald-950/80 via-slate-900 to-slate-900 border border-emerald-800/60 rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>دليل وموجه اليوم الذكي (Daily Target & Field Companion)</span>
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {batch.name} ({batch.id})
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              شنو الواجب يصير بالوجبة اليوم؟ ومقارنة قراءاتك الحقلية
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl leading-relaxed">
              هذا النظام يحدد بدقة المعايير الواجب توفرها (حرارة، رطوبة، علف، ماء، إضاءة، لقاحات) لعمر اليوم، ويقارنها مع قراءاتك الفعلية لاكتشاف أي خلل فوراً وتحديد السبب وطريقة العلاج.
            </p>
          </div>

          {/* Age Selector Controls */}
          <div className="flex items-center gap-3 bg-slate-950/90 border border-slate-800 rounded-2xl p-2.5 shrink-0">
            <button
              onClick={() => setSelectedAge(Math.max(1, selectedAge - 1))}
              disabled={selectedAge <= 1}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-bold transition text-xs"
              title="اليوم السابق"
            >
              اليوم السابق
            </button>

            <div className="text-center px-3">
              <span className="text-[10px] text-slate-400 block font-bold">عمر القطيع المطلوب</span>
              <div className="flex items-center gap-1 justify-center">
                <span className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">{selectedAge}</span>
                <span className="text-xs text-slate-300">يوم</span>
              </div>
            </div>

            <button
              onClick={() => setSelectedAge(Math.min(45, selectedAge + 1))}
              disabled={selectedAge >= 45}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-bold transition text-xs"
              title="اليوم التالي"
            >
              اليوم التالي
            </button>
          </div>
        </div>

        {/* Quick Day Chips */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          <span className="text-[11px] text-slate-400 shrink-0 font-bold">انتقال سريع:</span>
          {[1, 3, 7, 10, 14, 18, 21, 28, 32, 35].map((day) => (
            <button
              key={day}
              onClick={() => setSelectedAge(day)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 transition ${
                selectedAge === day
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700'
              }`}
            >
              يوم {day}
            </button>
          ))}
          {initialAge !== selectedAge && (
            <button
              onClick={() => setSelectedAge(initialAge)}
              className="px-3 py-1 rounded-lg text-xs font-bold text-amber-300 bg-amber-950/60 border border-amber-800/80 shrink-0"
            >
              العودة ليوم الوجبة الفعلي (يوم {initialAge})
            </button>
          )}
        </div>
      </div>



      {/* SECTION 1: WHAT SHOULD BE HAPPENING TODAY? (الواجب والمفروض) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-lg">
              🎯
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white flex items-center gap-2">
                <span>المعايير والواجب والمفروض في القاعة اليوم</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono">
                  اليوم {selectedAge} — {batch.breed}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                المعايير المعتمدة لكتالوج السلالة وفق أفضل ممارسات التربية الحديثة
              </p>
            </div>
          </div>

          <button
            onClick={() => onShowWhyModal(`التفسير العلمي لعمر ${selectedAge} يوماً`, standard.whyExplanation)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>ليش هذه الأرقام؟ (التفسير العلمي)</span>
          </button>
        </div>

        {/* Standard Targets Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Target Environment: Temp & Humidity Unified */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
              <Thermometer className="w-4 h-4 text-amber-400" />
              <span>🌡️💧 بيئة العنبر الواجبة (حرارة ورطوبة)</span>
            </span>
            <div className="my-2 grid grid-cols-2 gap-2 text-center bg-slate-900/80 p-2 rounded-xl border border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400 block">الحرارة المطلوبة</span>
                <span className="text-base sm:text-lg font-black text-amber-400 font-mono">
                  {standard.targetTempMinC}° - {standard.targetTempMaxC}°م
                </span>
              </div>
              <div className="border-r border-slate-800 pr-2">
                <span className="text-[10px] text-slate-400 block">الرطوبة المستهدفة</span>
                <span className="text-base sm:text-lg font-black text-cyan-400 font-mono">
                  {standard.targetHumidityPercent}%
                </span>
              </div>
            </div>
            <span className="text-[10px] text-slate-400">
              {selectedAge <= 3 ? 'عند مستوى ظهر الصوص للتحضين' : 'المثالي لعمر الطير الحالي'}
            </span>
          </div>

          {/* Target Feed & Water Unified Card */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-emerald-900/40 flex flex-col justify-between">
            <span className="text-xs text-emerald-300 flex items-center justify-between font-semibold">
              <span className="flex items-center gap-1.5">
                <Wheat className="w-4 h-4 text-emerald-400" />
                <span>🌾💧 علف وماء اليوم الواجب</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
                نسبة 1.8 : 1
              </span>
            </span>
            <div className="my-2 grid grid-cols-2 gap-2 text-center bg-slate-900/80 p-2 rounded-xl border border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400 block">علف/طير</span>
                <span className="text-base sm:text-lg font-black text-emerald-400 font-mono">
                  {standard.dailyFeedGrams}غ
                </span>
                <span className="text-[10px] text-slate-400 block font-mono">القاعة: {targetFlockFeedKg} كغم</span>
              </div>
              <div className="border-r border-slate-800 pr-2">
                <span className="text-[10px] text-slate-400 block">ماء/طير</span>
                <span className="text-base sm:text-lg font-black text-blue-400 font-mono">
                  {standard.dailyWaterMl}مل
                </span>
                <span className="text-[10px] text-slate-400 block font-mono">القاعة: {targetFlockWaterLiters} لتر</span>
              </div>
            </div>
            <span className="text-[10px] text-slate-400">
              المعدل القياسي لسلالة {batch.breed} لعمر {selectedAge} يوماً
            </span>
          </div>

          {/* Target Weight */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
              <Activity className="w-4 h-4 text-indigo-400" />
              <span>⚖️ الوزن ومعامل التحويل</span>
            </span>
            <div className="my-2">
              <span className="text-lg sm:text-xl font-black text-indigo-400 font-mono">
                {standard.targetWeightGrams} <span className="text-xs font-normal">غرام</span>
              </span>
            </div>
            <span className="text-[10px] text-slate-400">
              معامل التحويل FCR المستهدف: ~1.25
            </span>
          </div>

          {/* Lighting & Darkness */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5 font-semibold">
              <Sun className="w-4 h-4 text-amber-300" />
              <span>💡 الإضاءة والإظلام</span>
            </span>
            <div className="my-2">
              <span className="text-base sm:text-lg font-black text-white font-mono">
                {standard.lightingHours}س نور / {standard.darknessHours}س عتمة
              </span>
            </div>
            <span className="text-[10px] text-slate-400">
              {standard.darknessHours > 0 ? 'لراحة القلب وتقوية العظام' : 'إضاءة مستمرة'}
            </span>
          </div>
        </div>

        {/* Nutritional & Medical Protocol for the day */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
            <Wheat className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <span className="text-slate-400 font-bold block">مرحلة ونوع العلف الواجب:</span>
              <p className="text-slate-200 font-semibold">{standard.feedPhase}</p>
              <p className="text-[11px] text-slate-400">{standard.feedTexture}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
            <Syringe className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <span className="text-slate-400 font-bold block">اللقاح أو المعاملة الصحية لليوم:</span>
              <p className="text-slate-200 font-semibold">{standard.scheduledIntervention}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex items-start gap-3">
            <Eye className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <span className="text-slate-400 font-bold block">السلوك الطبيعي المتوقع في العنبر:</span>
              <p className="text-slate-200 font-semibold">{standard.expectedBehavior}</p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: INPUT FARMER'S ACTUAL FIELD READINGS (إدخال معلوماتي وقراءاتي) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold text-lg">
              📝
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white">
                إدخال قراءاتك الفعلية والمقاسة اليوم في الحقل
              </h3>
              <p className="text-xs text-slate-400">
                أدخل ما تم قياسه في قاعتك اليوم ليقوم النظام بمقارنته مع الواجب فوراً
              </p>
            </div>
          </div>

          {savedSuccess && (
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold animate-pulse">
              <CheckCircle2 className="w-4 h-4" />
              <span>تم حفظ القراءات وتحديث سجل الوجبة!</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Unified Feed & Water Consumption Measurement */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border-2 border-emerald-500/40 space-y-3 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <label className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <Wheat className="w-4 h-4 text-emerald-400" />
                <span>🌾💧 قياس واستهلاك العلف والماء اليومي (Feed & Water)</span>
              </label>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full font-mono border ${
                waterToFeedRatio > 2.25 ? 'bg-amber-950/60 text-amber-300 border-amber-800' :
                waterToFeedRatio < 1.55 && actualFeedKg > 0 ? 'bg-rose-950/60 text-rose-300 border-rose-800' :
                'bg-emerald-950/60 text-emerald-300 border-emerald-800'
              }`}>
                نسبة الماء:العلف ({waterToFeedRatio.toFixed(2)} : 1)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Actual Feed */}
              <div className="space-y-1.5 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold flex items-center gap-1">
                    <span>🌾 العلف الفعلي (كغم)</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">المتوقع: {targetFlockFeedKg} كغم</span>
                </div>
                <div className="relative">
                  <NumberInput
                    min="0"
                    value={actualFeedKg}
                    onChange={(e) => setActualFeedKg(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">كغم</span>
                </div>
                <div className="text-[11px] text-slate-400 flex justify-between pt-1">
                  <span>معدل الطير: <strong className="text-emerald-400 font-mono">{Math.round(calculatedFeedPerBirdGrams)}غ</strong></span>
                  <span>الواجب: {standard.dailyFeedGrams}غ</span>
                </div>
              </div>

              {/* Actual Water */}
              <div className="space-y-1.5 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold flex items-center gap-1">
                    <span>💧 الماء الفعلي (لتر)</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">المتوقع: {targetFlockWaterLiters} لتر</span>
                </div>
                <div className="relative">
                  <NumberInput
                    min="0"
                    value={actualWaterLiters}
                    onChange={(e) => setActualWaterLiters(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">لتر</span>
                </div>
                <div className="text-[11px] text-slate-400 flex justify-between pt-1">
                  <span>معدل الطير: <strong className="text-blue-400 font-mono">{Math.round(calculatedWaterPerBirdMl)}مل</strong></span>
                  <span>الواجب: {standard.dailyWaterMl}مل</span>
                </div>
              </div>
            </div>

            <div className="text-[11px] bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
              <span className="text-slate-300">
                {waterToFeedRatio > 2.25 ? '⚠️ شرب الماء مرتفع جداً مقارنة بالعلف (احتمال حرارة أو إسهال/كوكسيديا)' :
                 waterToFeedRatio < 1.55 && actualFeedKg > 0 ? '⚠️ استهلاك الماء منخفض (افحص ضغط الحلمات أو برودة الماء)' :
                 '✅ النسبة متوازنة وطبيعية ومطابقة لدليل السلالة (1.8 - 2.0 : 1)'}
              </span>
            </div>
          </div>

          {/* 2. Unified Environment Measurement: Temp & Humidity */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Thermometer className="w-4 h-4 text-amber-400" />
                <span>🌡️💧 قياس حرارة ورطوبة القاعة الفعلية</span>
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                الواجب: {standard.targetTempMinC}°- {standard.targetTempMaxC}°م | {standard.targetHumidityPercent}%
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Actual Temp */}
              <div className="space-y-1.5 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold">الحرارة الفعلية (°م)</span>
                  <span className="text-[11px] text-slate-400 font-mono">{standard.targetTempMinC}°-{standard.targetTempMaxC}°م</span>
                </div>
                <div className="relative">
                  <NumberInput
                    step="0.5"
                    value={measuredTemp}
                    onChange={(e) => setMeasuredTemp(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">°C</span>
                </div>
                <div className="text-[11px] pt-1">
                  {measuredTemp > standard.targetTempMaxC + 1.5 ? (
                    <span className="text-amber-400 font-bold">⚠️ حرارة مرتفعة عن المطلوب</span>
                  ) : measuredTemp < standard.targetTempMinC - 1.5 ? (
                    <span className="text-blue-400 font-bold">⚠️ برودة تحت المطلوب</span>
                  ) : (
                    <span className="text-emerald-400">ضمن النطاق المريح للقطيع</span>
                  )}
                </div>
              </div>

              {/* Actual Humidity */}
              <div className="space-y-1.5 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold">الرطوبة الفعلية (%)</span>
                  <span className="text-[11px] text-slate-400 font-mono">الواجب: {standard.targetHumidityPercent}%</span>
                </div>
                <div className="relative">
                  <NumberInput
                    min="10"
                    max="100"
                    value={measuredHumidity}
                    onChange={(e) => setMeasuredHumidity(parseInt(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">%</span>
                </div>
                <div className="text-[11px] pt-1">
                  {measuredHumidity > 70 ? (
                    <span className="text-amber-400 font-bold">⚠️ رطوبة عالية تهدد الفرشة</span>
                  ) : measuredHumidity < 45 ? (
                    <span className="text-amber-400 font-bold">⚠️ جفاف وغبار في العنبر</span>
                  ) : (
                    <span className="text-emerald-400">رطوبة ممتازة ومعتدلة</span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-[11px] bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-slate-300">
              💡 قياس الحرارة والرطوبة عند مستوى ظهر الطير يحدد كفاءة التهوية ومقاومة الأمراض التنفسية.
            </div>
          </div>

          {/* Actual Mortality */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-red-400 flex items-center gap-1.5">
                <span>☠️ هلاكات اليوم الفعلية (طيور)</span>
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                الحد الأقصى الطبيعي: {maxNormalMortalityCount}
              </span>
            </div>
            <NumberInput
              min="0"
              value={actualMortality}
              onChange={(e) => setActualMortality(parseInt(e.target.value) || 0)}
              className="w-full bg-slate-900 border border-red-900/60 rounded-xl px-3 py-2 text-sm text-red-300 font-mono font-bold focus:border-red-500 focus:outline-none"
            />
            <div className="text-[11px] text-slate-400">
              {actualMortality > maxNormalMortalityCount ? (
                <span className="text-red-400 font-bold">⚠️ أعلى من المعدل اليومي المسموح</span>
              ) : (
                <span className="text-emerald-400">ضمن المعدل الطبيعي الآمن</span>
              )}
            </div>
          </div>

          {/* Average Weight */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-indigo-400" />
                <span>متوسط وزن العينة (غرام)</span>
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                الهدف: {standard.targetWeightGrams}غ
              </span>
            </div>
            <div className="relative">
              <NumberInput
                min="30"
                value={actualWeightGrams}
                onChange={(e) => setActualWeightGrams(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">غرام</span>
            </div>
            <div className="text-[11px] text-slate-400 flex justify-between">
              <span>الفارق عن الكتالوج:</span>
              <span className={actualWeightGrams >= standard.targetWeightGrams ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                {actualWeightGrams - standard.targetWeightGrams >= 0 ? '+' : ''}
                {actualWeightGrams - standard.targetWeightGrams} غرام
              </span>
            </div>
          </div>
        </div>

        {/* Clinical Field Observations Selectors */}
        <div className="pt-2 border-t border-slate-800 space-y-3">
          <span className="text-xs font-bold text-slate-300 block">
            👁️ ملاحظات الفحص السريري والميداني اليوم في الحقل:
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Droppings / Diarrhea */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">شكل فضلات الطيور / الإسهال</label>
              <select
                value={droppingsType}
                onChange={(e) => setDroppingsType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="normal">طبيعية متماسكة بقمة بيضاء</option>
                <option value="foamy_brown">إسهال بني رغوي (أعور - كلوستريديا)</option>
                <option value="bloody">فضلات مدممة / دم صريح (كوكسيديا)</option>
                <option value="watery">إسهال مائي شفاف أو أبيض (كلوي / حرارة)</option>
                <option value="green">فضلات خضراء لزجة (امتناع عن الأكل)</option>
                <option value="undigested">علف غير مهضوم بالبراز (سوء امتصاص)</option>
              </select>
            </div>

            {/* Respiratory Sounds */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">صوت التنفس في القاعة</label>
              <select
                value={respiratorySound}
                onChange={(e) => setRespiratorySound(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="clear">هادئ وطبيعي دون أصوات</option>
                <option value="sneezing">عطاس وكحة خفيفة (Sneezing)</option>
                <option value="gurgling">شخير وخرخرة رطبة (Gurgling)</option>
                <option value="gasping">صعوبة تنفس ومد رقبة (Gasping)</option>
              </select>
            </div>

            {/* Bird Distribution */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">توزيع ونشاط الطيور</label>
              <select
                value={birdBehavior}
                onChange={(e) => setBirdBehavior(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="active">منتظمة بحيوية في كامل القاعة</option>
                <option value="huddling">متجمعة ومتكدسة تحت الدفايات (برد)</option>
                <option value="panting">هاربة للجدران ولاهثة (حر شديد)</option>
                <option value="lethargic">خاملة ونعسانة بريش منفوش (مرض)</option>
              </select>
            </div>

            {/* Litter State */}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">حالة الفرشة (النشارة)</label>
              <select
                value={litterState}
                onChange={(e) => setLitterState(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="dry">جافة وهشة ممتازة</option>
                <option value="moderate">رطوبة مقبولة</option>
                <option value="caked">متكتلة كتل صلبة (Caking)</option>
                <option value="wet">رطبة ولزجة مع انبعاث رائحة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] text-slate-400 block mb-1">ملاحظات حقلية أو أدوية أعطيت اليوم:</label>
            <input
              type="text"
              value={userObservations}
              onChange={(e) => setUserObservations(e.target.value)}
              placeholder="مثال: تم إعطاء فيتامين C بالماء، أو تم تشغيل مروحتين إضافيتين ظهراً..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        {/* Action Buttons: Save & AI Analysis */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={handleSaveToDailyLog}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-900/30 transition active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>حفظ قراءات اليوم في سجل الوجبة وتحديث المؤشرات</span>
          </button>

          <button
            type="button"
            onClick={handleRequestAiDiagnosis}
            disabled={aiLoading}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-indigo-900/30 transition active:scale-95 disabled:opacity-50"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
            <span>تحليل بيطري ذكي متقدم بالذكاء الاصطناعي مع تاريخ الوجبة</span>
          </button>
        </div>
      </div>

      {/* SECTION 3: AUTOMATED DISCREPANCY & ROOT CAUSE ANALYSIS (اكتشاف الخلل والسبب والحل) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center font-bold text-lg">
              🔍
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white flex items-center gap-2">
                <span>المحلل الذكي الفوري: اكتشاف المشاكل والسبب والحل العملي</span>
                {detectedIssues.length > 0 ? (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40 font-bold">
                    تم اكتشاف {detectedIssues.length} تنبيهات
                  </span>
                ) : (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                    الوضع الحسابي ممتاز ومطابق للواجب ✅
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400">
                مقارنة حية لحظية بين ما أدخلته وما هو واجب لبيان الانحرافات والأسباب المحتملة والإجراء الفوري
              </p>
            </div>
          </div>
        </div>

        {detectedIssues.length === 0 ? (
          <div className="p-6 rounded-2xl bg-emerald-950/20 border border-emerald-800/40 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <h4 className="font-bold text-sm text-emerald-300">
              ما شاء الله! قراءاتك الحقلية لليوم {selectedAge} متطابقة وممتازة مع الكتالوج القياسي
            </h4>
            <p className="text-xs text-slate-300 max-w-xl mx-auto">
              الحرارة والرطوبة واستهلاك الماء والعلف ومعدل الهلاكات جميعها تقع ضمن الحدود الطبيعية المستهدفة للسلالة. استمر على نفس برنامج التهوية والرعاية.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {detectedIssues.map((issue, idx) => (
              <div
                key={idx}
                className={`p-5 rounded-2xl border space-y-3 ${
                  issue.severity === 'danger'
                    ? 'bg-red-950/30 border-red-800/80 text-red-200'
                    : 'bg-amber-950/30 border-amber-800/80 text-amber-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-current/20 pb-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <h4 className="font-black text-sm sm:text-base">{issue.title}</h4>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-black/40 border border-current/30">
                    {issue.observedVsTarget}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Causes */}
                  <div className="p-3 rounded-xl bg-black/30 border border-current/20 space-y-1.5">
                    <span className="font-bold block text-white flex items-center gap-1">
                      <span>❓ الأسباب المحتملة (شنو السبب؟):</span>
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-slate-200">
                      {issue.possibleCauses.map((cause, cIdx) => (
                        <li key={cIdx}>{cause}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Impact */}
                  <div className="p-3 rounded-xl bg-black/30 border border-current/20 space-y-1.5">
                    <span className="font-bold block text-white flex items-center gap-1">
                      <span>⚠️ ماذا سيحدث إن لم تتدخل؟:</span>
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-slate-200">
                      {issue.potentialImpacts.map((impact, iIdx) => (
                        <li key={iIdx}>{impact}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Immediate Practical Solution */}
                <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-white space-y-1">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>الإجراء الفوري والحل العملي الموصى به:</span>
                  </span>
                  <p className="text-slate-100 leading-relaxed font-medium">{issue.immediateAction}</p>
                </div>

                {/* Scientific Why */}
                <div className="text-[11px] text-slate-300 flex items-start gap-1.5 pt-1">
                  <Info className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span><strong>التفسير الفسيولوجي (ليش؟):</strong> {issue.scientificReason}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 4: AI EXTENSIVE DIAGNOSTIC RESULT (إذا تم طلبه) */}
      {aiAnalysis && (
        <div className="bg-slate-900 border border-indigo-700/80 rounded-3xl p-6 shadow-2xl space-y-4 animate-fade-in">
          <div className="flex items-center justify-between border-b border-indigo-800/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold">
                <Sparkles className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white">
                  التقرير التحليلي الشامل للمساعد البيطري الذكي
                </h3>
                <p className="text-xs text-slate-400">
                  تحليل استشاري يربط قراءات اليوم بتاريخ الوجبة بالكامل ({batch.name})
                </p>
              </div>
            </div>

            <button
              onClick={() => onNavigateTab('chat')}
              className="text-xs text-indigo-300 hover:text-white flex items-center gap-1 font-bold"
            >
              <span>متابعة النقاش في الشات الذكي</span>
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </button>
          </div>

          <div className="prose prose-invert max-w-none text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap bg-slate-950 p-5 rounded-2xl border border-slate-800 font-sans">
            {aiAnalysis}
          </div>
        </div>
      )}
    </div>
  );
};
