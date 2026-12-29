import { BreedType } from '../types/poultry';
import { BROILER_STANDARDS, getStandardForAge } from './standards';

export interface BreedProfile {
  id: BreedType;
  nameArabic: string;
  nameEnglish: string;
  origin: string;
  badgeColor: string;
  description: string;
  traits: string[];
  targetFCR: number;
  target35DayWeight: number; // in grams
  target42DayWeight: number; // in grams
  managementTips: string[];
}

export const BREED_PROFILES: Record<BreedType, BreedProfile> = {
  'Ross 308': {
    id: 'Ross 308',
    nameArabic: 'سلالة روس 308 (Ross 308)',
    nameEnglish: 'Aviagen Ross 308',
    origin: 'المملكة المتحدة (Aviagen)',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: 'السلالة الأكثر انتشاراً عالمياً؛ تمتاز بسرعة نمو استثنائية، تحويل غذائي فائق (FCR)، وتطور مبكر لعضلات الصدر.',
    traits: [
      'أعلى تصافي لحم في عضلات الصدر (Breast Meat Yield)',
      'معدل نمو يومي سريع (ADG يتجاوز 75-85 غ/يوم في مرحلة التسمين)',
      'استجابة ممتازة للعلف عالي الكثافة الغذائية',
      'حساسية لتوازن التهوية الدنيا وسرعة الهواء'
    ],
    targetFCR: 1.48,
    target35DayWeight: 2960,
    target42DayWeight: 3730,
    managementTips: [
      'تطبيق 4 ساعات إظلام ليلي بدءاً من اليوم الرابع لمنح الهيكل العظمي فرصة للتكلس ومواكبة سرعة نمو العضلات.',
      'التحكم الدقيق في التهوية ومستويات الأمونيا لتفادي الاستسقاء (Ascites) ومتلازمة الموت المفاجئ (SDS).',
      'الانتقال التدريجي بين البادي والنامي والناهي لمنع الصدمة المعوية.'
    ]
  },
  'Cobb 500': {
    id: 'Cobb 500',
    nameArabic: 'سلالة كب 500 (Cobb 500)',
    nameEnglish: 'Cobb-Vantress Cobb 500',
    origin: 'الولايات المتحدة الأمريكية (Cobb-Vantress)',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description: 'تمتاز بشهية ممتازة في الأيام الأولى، هيكل عظمي وأرجل قوية، وكفاءة تحويل عالية حتى مع الأعلاف الاقتصادية منخفضة الكثافة.',
    traits: [
      'أرجل متينة ومقاومة عالية لمشاكل الكساح وانزلاق الأوتار',
      'كفاءة تحويل غذائي ممتازة على علائق منخفضة التكلفة',
      'أداء متفوق واستقرار عالي في البيئات الحارة والمعتدلة',
      'تجانس ممتاز في أوزان الذبيحة عند التسويق'
    ],
    targetFCR: 1.50,
    target35DayWeight: 2990,
    target42DayWeight: 3760,
    managementTips: [
      'مراقبة استهلاك العلف في الأسبوع الأول لتفادي التخمة المعوية المبكرة.',
      'توفير مساحات معالف كافية لاستغلال شهية السلالة العالية وتحقيق التجانس.',
      'الحفاظ على برودة مياه الشرب (18-20°م) خاصة في الأيام الحارة.'
    ]
  },
  'Hubbard': {
    id: 'Hubbard',
    nameArabic: 'سلالة هبرد (Hubbard)',
    nameEnglish: 'Hubbard Classic / Efficiency Plus',
    origin: 'فرنسا / هولندا (Hubbard - Groupe Grimaud)',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    description: 'سلالة قوية تجمع بين المقاومة المناعية العالية، انخفاض معدل الهلاكات، وتطور متوازن للهيكل العظمي والأعضاء الحيوية.',
    traits: [
      'حيوية فائقة ونسبة بقاء ممتازة (Livability عالية جداً)',
      'مناعة قوية ومقاومة ممتازة للتحديات التنفسية والمعوية',
      'نمو متزن يقلل إجهاد القلب والأوعية الدموية في الأعمار المتقدمة',
      'تكيف ممتاز مع أنظمة التربية المفتوحة ونصف المغلقة'
    ],
    targetFCR: 1.54,
    target35DayWeight: 2780,
    target42DayWeight: 3510,
    managementTips: [
      'مثالية للحقول ذات التجهيزات المتوسطة أو المناطق المعرضة لتقلبات بيئية.',
      'التركيز على التأسيس الهضمي في أول أسبوعين للحصول على أقصى وزن نهائي.',
      'توفير تهوية جيدة مع الحفاظ على دفء الفرشة في مرحلة التحضين.'
    ]
  },
  'Arbor Acres': {
    id: 'Arbor Acres',
    nameArabic: 'سلالة أربور إيكرز (Arbor Acres)',
    nameEnglish: 'Aviagen Arbor Acres Plus',
    origin: 'الولايات المتحدة (Aviagen Group)',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    description: 'تمتاز بالتوازن المثالي بين سرعة النمو، كفاءة التحويل، وجودة اللحم، مع قدرة عالية على التأقلم مع درجات الحرارة المرتفعة.',
    traits: [
      'توازن رائع بين إنتاج اللحم ومقاومة الإجهاد البيئي',
      'أداء تحويل متصاعد وثابت حتى أوزان التسويق الثقيلة',
      'تحمل جيد للمناخات الحارة بالمقارنة مع باقي السلالات السريعة',
      'ريش أبيض نظيف وسهولة التجهيز في المجازر'
    ],
    targetFCR: 1.51,
    target35DayWeight: 2900,
    target42DayWeight: 3660,
    managementTips: [
      'الاهتمام بسرعة الهواء والتهوية النفقية في الصيف.',
      'ضبط برنامج الإضاءة لتقليل النشاط وقت ذروة الحرارة.',
      'مراقبة جفاف الفرشة لمنع تقرحات وسادات الأرجل (Footpad Dermatitis).'
    ]
  },
  'سلالة محلية / أخرى': {
    id: 'سلالة محلية / أخرى',
    nameArabic: 'سلالة محلية / حرة / أخرى (Local / Rustic)',
    nameEnglish: 'Local / Dual-Purpose / Slow-Growing',
    origin: 'محلي / سلالات ثنائية الغرض',
    badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    description: 'سلالات ريفية أو ثنائية الغرض أو محلية؛ تمتاز بالصلابة ومقاومة الأمراض مع منحنى نمو أبطأ ومذاق لحم مميز.',
    traits: [
      'مقاومة استثنائية للظروف المناخية القاسية والأمراض المستوطنة',
      'حركة ورعي ونشاط عالي بالقاعة أو الحوش الخارجي',
      'لحم متماسك وقليل الدهون ونكهة تقليدية مرغوبة',
      'دورة تربية أطول (45 إلى 60 يوماً للوصول للأوزان التسويقية)'
    ],
    targetFCR: 2.10,
    target35DayWeight: 1480,
    target42DayWeight: 1850,
    managementTips: [
      'تعديل كميات العلف بما يناسب النمو الطبيعي البطيء دون إفراط لتجنب ترسب الدهون.',
      'توفير مساحات حركة أوسع وفرشة طبيعية جيدة التهوية.',
      'مراعاة إطالة فترة التحصينات والتغذية المناسبة للأعمار الطويلة.'
    ]
  }
};

// Breed growth curve ratio multipliers relative to the base Ross 308 standard in BROILER_STANDARDS
const BREED_RATIO_MULTIPLIERS: Record<BreedType, (ageDays: number) => number> = {
  'Ross 308': () => 1.0,
  'Cobb 500': (age) => {
    // Cobb 500 has slightly higher early and mid intake, very close overall
    if (age <= 7) return 1.04;
    if (age <= 14) return 1.03;
    if (age <= 21) return 1.02;
    if (age <= 28) return 1.015;
    return 1.01;
  },
  'Hubbard': (age) => {
    // Hubbard starts slightly more conservatively for skeleton/heart strength, steady finish
    if (age <= 7) return 0.94;
    if (age <= 14) return 0.94;
    if (age <= 21) return 0.945;
    if (age <= 28) return 0.94;
    return 0.94;
  },
  'Arbor Acres': (age) => {
    // Arbor Acres is balanced, approx 0.98x of Ross 308
    if (age <= 7) return 0.99;
    if (age <= 14) return 0.98;
    if (age <= 21) return 0.98;
    return 0.98;
  },
  'سلالة محلية / أخرى': (age) => {
    // Local / Slow growing is typically ~50% of fast broiler curve
    if (age <= 7) return 0.64;
    if (age <= 14) return 0.52;
    if (age <= 21) return 0.50;
    if (age <= 28) return 0.50;
    return 0.50;
  }
};

/**
 * Returns the exact recommended target weight in grams for a given breed and age.
 */
export function getBreedTargetWeight(breed: BreedType, ageDays: number): number {
  const safeAge = Math.max(1, ageDays);
  const baseStandard = getStandardForAge(safeAge);
  const multiplierFn = BREED_RATIO_MULTIPLIERS[breed] || BREED_RATIO_MULTIPLIERS['Ross 308'];
  const multiplier = multiplierFn(safeAge);
  return Math.round(baseStandard.targetWeightGrams * multiplier);
}

/**
 * Returns expected daily weight gain (ADG in grams/day) for a given breed and age.
 */
export function getBreedExpectedADG(breed: BreedType, ageDays: number): number {
  const current = getBreedTargetWeight(breed, ageDays);
  const prev = ageDays > 1 ? getBreedTargetWeight(breed, ageDays - 1) : 42;
  return Math.max(1, current - prev);
}

/**
 * Generates the full 1 to 42 day target curve array for a given breed.
 */
export interface DailyTargetPoint {
  ageDays: number;
  targetWeightGrams: number;
  expectedADG: number;
  minAcceptableWeight: number; // -5% or lower tolerance band
  maxAcceptableWeight: number; // +5% or upper tolerance band
  feedPhase: string;
}

export function getBreedTargetCurve(breed: BreedType, maxDays: number = 42): DailyTargetPoint[] {
  const points: DailyTargetPoint[] = [];
  for (let day = 1; day <= maxDays; day++) {
    const target = getBreedTargetWeight(breed, day);
    const adg = getBreedExpectedADG(breed, day);
    const baseStd = getStandardForAge(day);
    points.push({
      ageDays: day,
      targetWeightGrams: target,
      expectedADG: adg,
      minAcceptableWeight: Math.round(target * 0.95), // 5% lower threshold
      maxAcceptableWeight: Math.round(target * 1.05), // 5% upper threshold
      feedPhase: baseStd.feedPhase,
    });
  }
  return points;
}

/**
 * Returns weekly milestone targets (Days 7, 14, 21, 28, 35, 42) for comparison.
 */
export interface WeeklyMilestone {
  weekNumber: number;
  ageDays: number;
  title: string;
  targetWeightGrams: number;
  description: string;
}

export function getBreedWeeklyMilestones(breed: BreedType): WeeklyMilestone[] {
  return [
    {
      weekNumber: 1,
      ageDays: 7,
      title: 'الأسبوع الأول (الحصاد المبكر)',
      targetWeightGrams: getBreedTargetWeight(breed, 7),
      description: 'الهدف: 4.5 إلى 5 أضعاف وزن الاستلام؛ كل 1 غ زيادة ينعكس 8-10 غ عند التسويق.',
    },
    {
      weekNumber: 2,
      ageDays: 14,
      title: 'الأسبوع الثاني (التحول العلفي)',
      targetWeightGrams: getBreedTargetWeight(breed, 14),
      description: 'الانتقال إلى علف النامي وتطور الهيكل العظمي والمناعة الليمفاوية.',
    },
    {
      weekNumber: 3,
      ageDays: 21,
      title: 'الأسبوع الثالث (منتصف الدورة)',
      targetWeightGrams: getBreedTargetWeight(breed, 21),
      description: 'بداية طفرة بناء الكتلة العضلية وتضاعف معدل الزيادة اليومية (ADG).',
    },
    {
      weekNumber: 4,
      ageDays: 28,
      title: 'الأسبوع الرابع (التسمين المركز)',
      targetWeightGrams: getBreedTargetWeight(breed, 28),
      description: 'مرحلة التحويل الغذائي الحاسم وبداية تجهيز أوزان التسويق الخفيفة.',
    },
    {
      weekNumber: 5,
      ageDays: 35,
      title: 'الأسبوع الخامس (عمر البيع القياسي)',
      targetWeightGrams: getBreedTargetWeight(breed, 35),
      description: 'عمر التسويق الشائع؛ أوزان ممتازة وتصافي لحم عالي بأقل تكلفة FCR.',
    },
    {
      weekNumber: 6,
      ageDays: 42,
      title: 'الأسبوع السادس (الأوزان الثقيلة)',
      targetWeightGrams: getBreedTargetWeight(breed, 42),
      description: 'أوزان المجازر وشركات تقطيع اللحم ومصنعات الدواجن الكبرى.',
    },
  ];
}
