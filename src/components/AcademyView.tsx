import React, { useState } from 'react';
import { ACADEMY_LESSONS, AcademyLesson } from '../lib/academy';
import {
  GraduationCap,
  Search,
  BookOpen,
  HelpCircle,
  CheckCircle,
  Lightbulb,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface AcademyViewProps {
  onShowWhyModal: (title: string, reason: string) => void;
}

export const AcademyView: React.FC<AcademyViewProps> = ({ onShowWhyModal }) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [expandedLessonId, setExpandedLessonId] = useState<number | null>(1);
  const [quizRevealed, setQuizRevealed] = useState<{ [id: number]: boolean }>({});

  const categories = ['الكل', 'الأساسيات', 'البيئة والتهوية', 'التغذية والمياه', 'الصحة والأدوية', 'الأداء والاقتصاد'];

  const filteredLessons = ACADEMY_LESSONS.filter((l) => {
    const matchesCat = selectedCategory === 'الكل' || l.category === selectedCategory;
    const matchesSearch =
      l.title.includes(searchTerm) ||
      l.summary.includes(searchTerm) ||
      l.simpleExplanation.includes(searchTerm);
    return matchesCat && matchesSearch;
  });

  const toggleExpand = (id: number) => {
    setExpandedLessonId(expandedLessonId === id ? null : id);
  };

  const toggleQuiz = (id: number) => {
    setQuizRevealed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>📚 أكاديمية المربي المحترف (Poultry Academy)</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              27 درساً تخصصياً
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            دليل عملي شامل وتطبيقي من استقبال الصوص حتى البيع، مع فلسفة "ليش؟" وأسئلة اختبار واقعية.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="بحث في الدروس والمواضيع..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition ${
              selectedCategory === cat
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Lessons Accordion List */}
      <div className="space-y-3">
        {filteredLessons.map((lesson) => {
          const isExpanded = expandedLessonId === lesson.id;
          const isAnswerShown = quizRevealed[lesson.id];

          return (
            <div
              key={lesson.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm transition hover:border-slate-700"
            >
              {/* Accordion Header */}
              <div
                onClick={() => toggleExpand(lesson.id)}
                className="p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl shrink-0">{lesson.icon}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-2 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                        درس {lesson.id}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-medium">
                        {lesson.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm sm:text-base text-white mt-0.5">
                      {lesson.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onShowWhyModal(`لماذا: ${lesson.title}`, lesson.whyItMatters);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold border border-slate-700 flex items-center gap-1 transition"
                    title="ليش هذا الموضوع مهم؟"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">ليش؟</span>
                  </button>

                  <div className="p-1 text-slate-400">
                    {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </div>
                </div>
              </div>

              {/* Accordion Content */}
              {isExpanded && (
                <div className="px-5 pb-6 pt-2 border-t border-slate-800/80 space-y-4 text-xs sm:text-sm">
                  {/* Summary & Why */}
                  <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-amber-200 leading-relaxed text-xs">
                    <strong className="block mb-1 text-amber-300">💡 لماذا هذا الدرس حاسم لنجاح الوجبة؟</strong>
                    {lesson.whyItMatters}
                  </div>

                  {/* Simple Explanation */}
                  <div className="space-y-1">
                    <h4 className="font-bold text-white text-xs flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-emerald-400" />
                      <span>الشرح المبسط للمربي:</span>
                    </h4>
                    <p className="text-slate-300 leading-relaxed bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                      {lesson.simpleExplanation}
                    </p>
                  </div>

                  {/* Advanced Guidelines */}
                  <div className="space-y-1.5">
                    <h4 className="font-bold text-white text-xs flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-400" />
                      <span>إرشادات فنية متقدمة (Expert Guidelines):</span>
                    </h4>
                    <ul className="space-y-1 text-slate-300 list-disc list-inside bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                      {lesson.advancedGuidelines.map((g, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {g}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Practical Farm Tips */}
                  <div className="space-y-1.5">
                    <h4 className="font-bold text-white text-xs flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      <span>تطبيقات ونصائح عملية داخل العنبر:</span>
                    </h4>
                    <ul className="space-y-1 text-slate-300 list-disc list-inside bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                      {lesson.practicalFarmTips.map((tip, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Interactive Quiz Box */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-emerald-900/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-emerald-400">❓ اختبار سريع لمعلوماتك:</span>
                      <button
                        onClick={() => toggleQuiz(lesson.id)}
                        className="text-xs text-emerald-300 hover:underline font-bold"
                      >
                        {isAnswerShown ? 'إخفاء الإجابة' : 'كشف الإجابة الصحيحة'}
                      </button>
                    </div>

                    <p className="text-xs text-white font-medium">{lesson.quizQuestion}</p>

                    {isAnswerShown && (
                      <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200 mt-2 animate-fade-in">
                        <strong>الإجابة: </strong> {lesson.quizAnswer}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
